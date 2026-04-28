import { BadRequestException, Injectable, NotFoundException } from "@nestjs/common";
import { Prisma, type PaymentMethod } from "@prisma/client";
import Decimal from "decimal.js";
import { PrismaService } from "../prisma/prisma.service";

@Injectable()
export class SuppliersService {
  constructor(private readonly prisma: PrismaService) {}

  list(params?: { search?: string; isActive?: string; code?: string }) {
    const search = params?.search?.trim();
    const code = params?.code?.trim();
    const activeOnly = params?.isActive === "true";
    const inactiveOnly = params?.isActive === "false";
    return this.prisma.supplier.findMany({
      where: {
        ...(activeOnly ? { isActive: true } : {}),
        ...(inactiveOnly ? { isActive: false } : {}),
        ...(code ? { code: { contains: code } } : {}),
        ...(search
          ? {
              OR: [
                { name: { contains: search } },
                { code: { contains: search } },
                { phone: { contains: search } },
                { email: { contains: search } },
                { ice: { contains: search } },
              ],
            }
          : {}),
      },
      orderBy: { code: "asc" },
    });
  }

  async findOne(id: string) {
    const row = await this.prisma.supplier.findUnique({
      where: { id },
      include: {
        payments: { orderBy: { paidAt: "desc" }, take: 50 },
        purchases: {
          orderBy: { orderedAt: "desc" },
          take: 80,
          select: {
            id: true,
            orderedAt: true,
            documentNumber: true,
            status: true,
            grandTotal: true,
            warehouse: { select: { code: true, name: true } },
          },
        },
      },
    });
    if (!row) {
      throw new NotFoundException("Supplier not found");
    }
    return row;
  }

  create(data: {
    code: string;
    name: string;
    phone?: string | null;
    email?: string | null;
    address?: string | null;
    ice?: string | null;
  }) {
    return this.prisma.supplier.create({ data });
  }

  update(
    id: string,
    data: {
      name?: string;
      phone?: string | null;
      email?: string | null;
      address?: string | null;
      ice?: string | null;
      isActive?: boolean;
    },
  ) {
    return this.prisma.supplier.update({ where: { id }, data });
  }

  async softDelete(id: string) {
    const s = await this.prisma.supplier.findUnique({ where: { id } });
    if (!s) {
      throw new NotFoundException("Supplier not found");
    }
    return this.prisma.supplier.update({ where: { id }, data: { isActive: false } });
  }

  async recordPayment(
    supplierId: string,
    body: { amount: string; method: PaymentMethod; reference?: string | null; notes?: string | null },
  ) {
    const amt = new Prisma.Decimal(body.amount);
    if (new Decimal(body.amount).lte(0)) {
      throw new BadRequestException("Montant invalide");
    }
    return this.prisma.$transaction(async (tx) => {
      const supplier = await tx.supplier.findUnique({ where: { id: supplierId } });
      if (!supplier) {
        throw new NotFoundException("Fournisseur introuvable");
      }
      const pay = await tx.supplierPayment.create({
        data: {
          supplierId,
          amount: amt,
          method: body.method,
          reference: body.reference ?? null,
          notes: body.notes ?? null,
        },
      });
      await tx.supplierCreditMovement.create({
        data: {
          supplierId,
          type: "PAYMENT",
          amount: new Prisma.Decimal(new Decimal(amt.toString()).neg().toFixed(2)),
          supplierPaymentId: pay.id,
          memo: body.notes ?? body.reference ?? "Paiement fournisseur",
        },
      });
      await tx.supplier.update({
        where: { id: supplierId },
        data: { balance: { decrement: amt } },
      });
      return pay;
    });
  }
}
