import { BadRequestException, Injectable, NotFoundException } from "@nestjs/common";
import { Prisma, type DocumentScope, type PaymentMethod, type SaleDocumentType } from "@prisma/client";

const SALE_DOC_TYPES: SaleDocumentType[] = [
  "POS_TICKET",
  "INVOICE",
  "CUSTOMER_ORDER",
  "DELIVERY_NOTE",
];
import Decimal from "decimal.js";
import { DocumentSequenceService } from "../common/document-sequence.service";
import { PrismaService } from "../prisma/prisma.service";
import { StockService } from "../stock/stock.service";

function scopeForSale(doc: SaleDocumentType): DocumentScope {
  switch (doc) {
    case "POS_TICKET":
      return "SALE_TICKET";
    case "INVOICE":
      return "SALE_INVOICE";
    case "CUSTOMER_ORDER":
      return "SALE_ORDER";
    case "DELIVERY_NOTE":
      return "SALE_DELIVERY";
    default:
      return "SALE_INVOICE";
  }
}

@Injectable()
export class SalesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly stock: StockService,
    private readonly sequences: DocumentSequenceService,
  ) {}

  list(
    companyId: string,
    params?: { status?: string; documentType?: string; search?: string },
  ) {
    const status = params?.status?.trim();
    const documentType = params?.documentType?.trim();
    const search = params?.search?.trim();
    const docFilter =
      documentType && SALE_DOC_TYPES.includes(documentType as SaleDocumentType)
        ? { documentType: documentType as SaleDocumentType }
        : {};
    return this.prisma.sale.findMany({
      where: {
        companyId,
        ...(status ? { status: status as "DRAFT" | "VALIDATED" | "CANCELLED" } : {}),
        ...docFilter,
        ...(search
          ? {
              OR: [
                { documentNumber: { contains: search } },
                { client: { name: { contains: search } } },
                { client: { code: { contains: search } } },
              ],
            }
          : {}),
      },
      orderBy: { issuedAt: "desc" },
      take: 100,
      include: { client: true, warehouse: true, _count: { select: { items: true } } },
    });
  }

  async findOne(id: string) {
    const sale = await this.prisma.sale.findUnique({
      where: { id },
      include: {
        client: true,
        warehouse: true,
        items: { include: { product: true } },
        payments: true,
      },
    });
    if (!sale) {
      throw new NotFoundException("Sale not found");
    }
    return sale;
  }

  async createDraft(input: {
    companyId: string;
    warehouseId: string;
    clientId?: string | null;
    createdById?: string | null;
    documentType: SaleDocumentType;
    notes?: string | null;
    items: { productId: string; quantity: string; unitPrice: string; discount?: string; taxRate?: string }[];
    payments: { method: PaymentMethod; amount: string; reference?: string | null }[];
  }) {
    return this.prisma.$transaction(async (tx) => {
      const sale = await tx.sale.create({
        data: {
          companyId: input.companyId,
          warehouseId: input.warehouseId,
          clientId: input.clientId ?? null,
          createdById: input.createdById ?? null,
          documentType: input.documentType,
          status: "DRAFT",
          notes: input.notes ?? null,
        },
      });
      for (const line of input.items) {
        await tx.saleItem.create({
          data: {
            saleId: sale.id,
            productId: line.productId,
            warehouseId: input.warehouseId,
            quantity: new Prisma.Decimal(line.quantity),
            unitPrice: new Prisma.Decimal(line.unitPrice),
            discount: new Prisma.Decimal(line.discount ?? "0"),
            taxRate: new Prisma.Decimal(line.taxRate ?? "0"),
            lineTotal: new Prisma.Decimal(0),
          },
        });
      }
      for (const p of input.payments) {
        await tx.salePayment.create({
          data: {
            saleId: sale.id,
            method: p.method,
            amount: new Prisma.Decimal(p.amount),
            reference: p.reference ?? null,
          },
        });
      }
      await this.recomputeTotals(tx, sale.id);
      return tx.sale.findUniqueOrThrow({
        where: { id: sale.id },
        include: { items: true, payments: true },
      });
    });
  }

  async recomputeTotals(tx: Prisma.TransactionClient, saleId: string) {
    const items = await tx.saleItem.findMany({ where: { saleId }, include: { product: true } });
    let sub = new Decimal(0);
    let tax = new Decimal(0);
    for (const it of items) {
      const qty = new Decimal(it.quantity.toString());
      const unit = new Decimal(it.unitPrice.toString());
      const disc = new Decimal(it.discount.toString());
      const tr = new Decimal(it.taxRate.toString()).div(100);
      const lineSub = qty.mul(unit).minus(disc);
      const lineTax = lineSub.mul(tr);
      const lineTot = lineSub.plus(lineTax);
      sub = sub.plus(lineSub);
      tax = tax.plus(lineTax);
      await tx.saleItem.update({
        where: { id: it.id },
        data: { lineTotal: new Prisma.Decimal(lineTot.toFixed(2)) },
      });
    }
    const grand = sub.plus(tax);
    await tx.sale.update({
      where: { id: saleId },
      data: {
        subtotal: new Prisma.Decimal(sub.toFixed(2)),
        taxTotal: new Prisma.Decimal(tax.toFixed(2)),
        grandTotal: new Prisma.Decimal(grand.toFixed(2)),
      },
    });
  }

  async validate(saleId: string, companyId: string, cashSessionId?: string | null) {
    return this.prisma.$transaction(
      async (tx) => {
        const sale = await tx.sale.findUnique({
          where: { id: saleId },
          include: { items: { include: { product: true } }, payments: true, client: true },
        });
        if (!sale) {
          throw new NotFoundException("Sale not found");
        }
        if (sale.companyId !== companyId) {
          throw new BadRequestException("Company mismatch");
        }
        if (sale.status !== "DRAFT") {
          throw new BadRequestException("Sale not draft");
        }
        await this.recomputeTotals(tx, sale.id);
        const fresh = await tx.sale.findUniqueOrThrow({
          where: { id: sale.id },
          include: { items: { include: { product: true } }, payments: true, client: true },
        });
        const grand = new Decimal(fresh.grandTotal.toString());
        const paid = fresh.payments.reduce(
          (a: Decimal, p: { amount: { toString: () => string }; method: string }) =>
            a.plus(new Decimal(p.amount.toString())),
          new Decimal(0),
        );
        if (!paid.equals(grand)) {
          throw new BadRequestException("Payments must equal grand total");
        }

        const doc =
          fresh.documentNumber ??
          (await this.sequences.allocate(tx, fresh.companyId, scopeForSale(fresh.documentType)));

        for (const line of fresh.items) {
          const base = new Decimal(line.quantity.toString()).mul(new Decimal(line.product.unitsPerSale.toString())).neg();
          await this.stock.applyMovement(tx, {
            productId: line.productId,
            warehouseId: line.warehouseId,
            movementType: "SALE_OUT",
            signedQty: base,
            referenceType: "SALE",
            referenceId: fresh.id,
            note: `Sale ${doc}`,
          });
        }

        for (const p of fresh.payments) {
          if (p.method === "CASH" && cashSessionId) {
            await tx.cashMovement.create({
              data: {
                cashSessionId,
                type: "SALE_IN",
                amount: new Prisma.Decimal(p.amount.toString()),
                memo: `Sale ${doc}`,
              },
            });
          }
          if (p.method === "CHEQUE") {
            await tx.cheque.create({
              data: {
                direction: "RECEIVED",
                status: "PENDING",
                number: p.reference ?? "CHQ",
                amount: p.amount,
                memo: fresh.client?.name ? `Tireur: ${fresh.client.name}` : null,
              },
            });
          }
        }

        if (fresh.clientId) {
          await tx.clientCreditMovement.create({
            data: {
              clientId: fresh.clientId,
              type: "SALE_CHARGE",
              amount: fresh.grandTotal,
              saleId: fresh.id,
              memo: `Sale ${doc}`,
            },
          });
          for (const p of fresh.payments) {
            if (p.method === "CREDIT") {
              continue;
            }
            await tx.clientCreditMovement.create({
              data: {
                clientId: fresh.clientId,
                type: "PAYMENT",
                amount: new Prisma.Decimal(new Decimal(p.amount.toString()).neg().toFixed(2)),
                saleId: fresh.id,
                memo: `Payment ${p.method}`,
              },
            });
          }
          const nonCredit = fresh.payments
            .filter((x: { method: string }) => x.method !== "CREDIT")
            .reduce(
              (a: Decimal, x: { amount: { toString: () => string } }) => a.plus(new Decimal(x.amount.toString())),
              new Decimal(0),
            );
          const delta = grand.minus(nonCredit);
          await tx.client.update({
            where: { id: fresh.clientId },
            data: { balance: { increment: new Prisma.Decimal(delta.toFixed(2)) } },
          });
        }

        const amountPaid = fresh.payments
          .filter((x: { method: string }) => x.method !== "CREDIT")
          .reduce(
            (a: Decimal, x: { amount: { toString: () => string } }) => a.plus(new Decimal(x.amount.toString())),
            new Decimal(0),
          );

        await tx.sale.update({
          where: { id: fresh.id },
          data: {
            status: "VALIDATED",
            documentNumber: doc,
            amountPaid: new Prisma.Decimal(amountPaid.toFixed(2)),
          },
        });

        return { id: fresh.id, documentNumber: doc };
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
    );
  }
}
