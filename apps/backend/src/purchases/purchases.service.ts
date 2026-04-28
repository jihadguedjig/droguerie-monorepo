import { BadRequestException, Injectable, NotFoundException } from "@nestjs/common";
import { Prisma, type DocumentScope } from "@prisma/client";
import Decimal from "decimal.js";
import { DocumentSequenceService } from "../common/document-sequence.service";
import { PrismaService } from "../prisma/prisma.service";
import { StockService } from "../stock/stock.service";

@Injectable()
export class PurchasesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly stock: StockService,
    private readonly sequences: DocumentSequenceService,
  ) {}

  list(
    companyId: string,
    params?: { status?: string; supplierId?: string; search?: string },
  ) {
    const status = params?.status?.trim();
    const supplierId = params?.supplierId?.trim();
    const search = params?.search?.trim();
    return this.prisma.purchase.findMany({
      where: {
        companyId,
        ...(status ? { status: status as "DRAFT" | "VALIDATED" | "CANCELLED" } : {}),
        ...(supplierId ? { supplierId } : {}),
        ...(search
          ? {
              OR: [
                { documentNumber: { contains: search } },
                { supplier: { name: { contains: search } } },
                { supplier: { code: { contains: search } } },
              ],
            }
          : {}),
      },
      orderBy: { orderedAt: "desc" },
      take: 100,
      include: { supplier: true, warehouse: true },
    });
  }

  async findOne(id: string) {
    const purchase = await this.prisma.purchase.findUnique({
      where: { id },
      include: {
        supplier: true,
        warehouse: true,
        items: { include: { product: true } },
        supplierMovements: { orderBy: { occurredAt: "desc" }, take: 40 },
      },
    });
    if (!purchase) {
      throw new NotFoundException("Purchase not found");
    }
    return purchase;
  }

  async createDraft(input: {
    companyId: string;
    supplierId: string;
    warehouseId: string;
    notes?: string | null;
    amountPaid?: string;
    items: { productId: string; quantity: string; unitCost: string; taxRate?: string }[];
  }) {
    return this.prisma.$transaction(async (tx) => {
      const purchase = await this.insertDraftLines(tx, input);
      await this.recomputeTotals(tx, purchase.id);
      return tx.purchase.findUniqueOrThrow({ where: { id: purchase.id }, include: { items: true } });
    });
  }

  /** Crée l’achat et le valide tout de suite (stock + dette fournisseur), sans étape brouillon. */
  async createValidated(input: {
    companyId: string;
    supplierId: string;
    warehouseId: string;
    notes?: string | null;
    amountPaid?: string;
    items: { productId: string; quantity: string; unitCost: string; taxRate?: string }[];
  }) {
    return this.prisma.$transaction(
      async (tx) => {
        const purchase = await this.insertDraftLines(tx, input);
        await this.recomputeTotals(tx, purchase.id);
        return this.confirmInTx(tx, purchase.id, input.companyId);
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
    );
  }

  private async insertDraftLines(
    tx: Prisma.TransactionClient,
    input: {
      companyId: string;
      supplierId: string;
      warehouseId: string;
      notes?: string | null;
      amountPaid?: string;
      items: { productId: string; quantity: string; unitCost: string; taxRate?: string }[];
    },
  ) {
    const purchase = await tx.purchase.create({
      data: {
        companyId: input.companyId,
        supplierId: input.supplierId,
        warehouseId: input.warehouseId,
        status: "DRAFT",
        notes: input.notes ?? null,
        amountPaid: new Prisma.Decimal(input.amountPaid ?? "0"),
      },
    });
    for (const line of input.items) {
      const qty = new Decimal(line.quantity);
      const unit = new Decimal(line.unitCost);
      const tr = new Decimal(line.taxRate ?? "0").div(100);
      const sub = qty.mul(unit);
      const tax = sub.mul(tr);
      const lineTot = sub.plus(tax);
      await tx.purchaseItem.create({
        data: {
          purchaseId: purchase.id,
          productId: line.productId,
          warehouseId: input.warehouseId,
          quantity: new Prisma.Decimal(line.quantity),
          unitCost: new Prisma.Decimal(line.unitCost),
          taxRate: new Prisma.Decimal(line.taxRate ?? "0"),
          lineTotal: new Prisma.Decimal(lineTot.toFixed(2)),
        },
      });
    }
    return purchase;
  }

  async recomputeTotals(tx: Prisma.TransactionClient, purchaseId: string) {
    const items = await tx.purchaseItem.findMany({ where: { purchaseId } });
    let sub = new Decimal(0);
    let tax = new Decimal(0);
    for (const it of items) {
      const qty = new Decimal(it.quantity.toString());
      const unit = new Decimal(it.unitCost.toString());
      const tr = new Decimal(it.taxRate.toString()).div(100);
      const lineSub = qty.mul(unit);
      const lineTax = lineSub.mul(tr);
      const lineTot = lineSub.plus(lineTax);
      sub = sub.plus(lineSub);
      tax = tax.plus(lineTax);
      await tx.purchaseItem.update({
        where: { id: it.id },
        data: { lineTotal: new Prisma.Decimal(lineTot.toFixed(2)) },
      });
    }
    const grand = sub.plus(tax);
    await tx.purchase.update({
      where: { id: purchaseId },
      data: {
        subtotal: new Prisma.Decimal(sub.toFixed(2)),
        taxTotal: new Prisma.Decimal(tax.toFixed(2)),
        grandTotal: new Prisma.Decimal(grand.toFixed(2)),
      },
    });
  }

  async confirm(purchaseId: string, companyId: string) {
    return this.prisma.$transaction(
      async (tx) => this.confirmInTx(tx, purchaseId, companyId),
      { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
    );
  }

  private async confirmInTx(tx: Prisma.TransactionClient, purchaseId: string, companyId: string) {
    const scope: DocumentScope = "PURCHASE";
    const p = await tx.purchase.findUnique({
      where: { id: purchaseId },
      include: { items: { include: { product: true } } },
    });
    if (!p) {
      throw new NotFoundException("Purchase not found");
    }
    if (p.companyId !== companyId) {
      throw new BadRequestException("Company mismatch");
    }
    if (p.status !== "DRAFT") {
      throw new BadRequestException("Purchase not draft");
    }
    await this.recomputeTotals(tx, p.id);
    const fresh = await tx.purchase.findUniqueOrThrow({
      where: { id: p.id },
      include: { items: { include: { product: true } } },
    });
    const grand = new Decimal(fresh.grandTotal.toString());
    const paid = new Decimal(fresh.amountPaid.toString());
    if (paid.gt(grand)) {
      throw new BadRequestException("Overpaid");
    }

    const doc = fresh.documentNumber ?? (await this.sequences.allocate(tx, fresh.companyId, scope));

    for (const line of fresh.items) {
      const base = new Decimal(line.quantity.toString()).mul(new Decimal(line.product.unitsPerSale.toString()));
      await this.stock.applyMovement(tx, {
        productId: line.productId,
        warehouseId: line.warehouseId,
        movementType: "PURCHASE_IN",
        signedQty: base,
        referenceType: "PURCHASE",
        referenceId: fresh.id,
        note: `Purchase ${doc}`,
      });
    }

    await tx.supplierCreditMovement.create({
      data: {
        supplierId: fresh.supplierId,
        type: "PURCHASE_CHARGE",
        amount: fresh.grandTotal,
        purchaseId: fresh.id,
        memo: `Purchase ${doc}`,
      },
    });
    if (paid.gt(0)) {
      await tx.supplierCreditMovement.create({
        data: {
          supplierId: fresh.supplierId,
          type: "PAYMENT",
          amount: new Prisma.Decimal(paid.neg().toFixed(2)),
          purchaseId: fresh.id,
          memo: "Advance",
        },
      });
    }

    await tx.supplier.update({
      where: { id: fresh.supplierId },
      data: { balance: { increment: new Prisma.Decimal(grand.minus(paid).toFixed(2)) } },
    });

    await tx.purchase.update({
      where: { id: fresh.id },
      data: { status: "VALIDATED", documentNumber: doc },
    });

    return { id: fresh.id, documentNumber: doc };
  }
}
