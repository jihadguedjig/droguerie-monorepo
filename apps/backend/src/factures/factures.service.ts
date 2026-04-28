import { BadRequestException, ConflictException, Injectable, NotFoundException } from "@nestjs/common";
import type { DocumentScope } from "@prisma/client";
import { Prisma } from "@prisma/client";
import Decimal from "decimal.js";
import { DocumentSequenceService } from "../common/document-sequence.service";
import { PrismaService } from "../prisma/prisma.service";

const FORMAL_SCOPE: DocumentScope = "FORMAL_INVOICE";

@Injectable()
export class FacturesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly sequences: DocumentSequenceService,
  ) {}

  /** Ventes validées avec lignes encore disponibles pour facturation. */
  async availableSales(companyId: string, take = 80) {
    const used = await this.prisma.formalInvoiceLine.findMany({
      where: { saleItemId: { not: null } },
      select: { saleItemId: true },
    });
    const usedIds = used.map((u) => u.saleItemId).filter((x): x is string => Boolean(x));
    return this.prisma.sale.findMany({
      where: {
        companyId,
        status: "VALIDATED",
        ...(usedIds.length ? { items: { some: { id: { notIn: usedIds } } } } : {}),
      },
      orderBy: { issuedAt: "desc" },
      take,
      include: {
        client: true,
        items: {
          ...(usedIds.length ? { where: { id: { notIn: usedIds } } } : {}),
          include: { product: true },
        },
      },
    });
  }

  list(companyId: string, params?: { search?: string; clientId?: string }) {
    const search = params?.search?.trim();
    const clientId = params?.clientId?.trim();
    return this.prisma.formalInvoice.findMany({
      where: {
        companyId,
        ...(clientId ? { clientId } : {}),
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
      include: { client: true },
    });
  }

  async findOne(id: string) {
    const row = await this.prisma.formalInvoice.findUnique({
      where: { id },
      include: {
        company: true,
        client: true,
        lines: { include: { product: true }, orderBy: { id: "asc" } },
        sourceSales: { include: { sale: { select: { id: true, documentNumber: true, documentType: true } } } },
      },
    });
    if (!row) {
      throw new NotFoundException("Facture introuvable");
    }
    return row;
  }

  async create(input: {
    companyId: string;
    clientId: string;
    issuedAt?: string | null;
    notes?: string | null;
    lines: { saleId: string; saleItemId: string }[];
  }) {
    if (!input.lines?.length) {
      throw new BadRequestException("Au moins une ligne de vente est requise");
    }
    const itemIds = input.lines.map((l) => l.saleItemId);
    const dup = await this.prisma.formalInvoiceLine.findFirst({
      where: { saleItemId: { in: itemIds } },
    });
    if (dup) {
      throw new ConflictException("Une ou plusieurs lignes sont déjà facturées");
    }

    return this.prisma.$transaction(async (tx) => {
      let sub = new Decimal(0);
      let tax = new Decimal(0);
      const saleIds = new Set<string>();
      const lineRows: Array<Omit<Prisma.FormalInvoiceLineCreateManyInput, "invoiceId">> = [];

      for (const ref of input.lines) {
        const sit = await tx.saleItem.findUnique({
          where: { id: ref.saleItemId },
          include: { sale: true, product: true },
        });
        if (!sit) {
          throw new BadRequestException(`Ligne vente inconnue: ${ref.saleItemId}`);
        }
        if (sit.saleId !== ref.saleId) {
          throw new BadRequestException("saleId / saleItemId incohérents");
        }
        if (sit.sale.companyId !== input.companyId) {
          throw new BadRequestException("Société différente pour une ligne");
        }
        if (sit.sale.status !== "VALIDATED") {
          throw new BadRequestException("Seules les ventes validées peuvent être facturées");
        }

        const qty = new Decimal(sit.quantity.toString());
        const unit = new Decimal(sit.unitPrice.toString());
        const disc = new Decimal(sit.discount.toString());
        const trPct = new Decimal(sit.taxRate.toString());
        const tr = trPct.div(100);
        const lineHt = qty.mul(unit).minus(disc);
        const lineTax = lineHt.mul(tr);
        const lineTtc = lineHt.plus(lineTax);
        sub = sub.plus(lineHt);
        tax = tax.plus(lineTax);
        saleIds.add(sit.saleId);

        lineRows.push({
          saleId: sit.saleId,
          saleItemId: sit.id,
          productId: sit.productId,
          label: sit.product.name,
          sku: sit.product.sku,
          quantity: new Prisma.Decimal(sit.quantity.toString()),
          unitPriceHt: new Prisma.Decimal(unit.toFixed(2)),
          discount: new Prisma.Decimal(disc.toFixed(2)),
          taxRate: new Prisma.Decimal(trPct.toFixed(2)),
          lineHt: new Prisma.Decimal(lineHt.toFixed(2)),
          lineTax: new Prisma.Decimal(lineTax.toFixed(2)),
          lineTtc: new Prisma.Decimal(lineTtc.toFixed(2)),
        });
      }

      const docNumber = await this.sequences.allocate(tx, input.companyId, FORMAL_SCOPE);
      const grand = sub.plus(tax);

      const inv = await tx.formalInvoice.create({
        data: {
          companyId: input.companyId,
          clientId: input.clientId,
          documentNumber: docNumber,
          status: "VALIDATED",
          issuedAt: input.issuedAt ? new Date(input.issuedAt) : new Date(),
          subtotalHt: new Prisma.Decimal(sub.toFixed(2)),
          taxTotal: new Prisma.Decimal(tax.toFixed(2)),
          grandTotalTtc: new Prisma.Decimal(grand.toFixed(2)),
          notes: input.notes ?? null,
        },
      });

      await tx.formalInvoiceLine.createMany({
        data: lineRows.map((r) => ({ ...r, invoiceId: inv.id })),
      });
      await tx.formalInvoiceSale.createMany({
        data: [...saleIds].map((saleId) => ({ invoiceId: inv.id, saleId })),
      });

      return tx.formalInvoice.findUniqueOrThrow({
        where: { id: inv.id },
        include: {
          client: true,
          company: true,
          lines: { include: { product: true }, orderBy: { id: "asc" } },
          sourceSales: { include: { sale: { select: { id: true, documentNumber: true, documentType: true } } } },
        },
      });
    });
  }
}
