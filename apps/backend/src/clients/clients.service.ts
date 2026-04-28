import { BadRequestException, Injectable, NotFoundException } from "@nestjs/common";
import { Prisma, type PaymentMethod } from "@prisma/client";
import Decimal from "decimal.js";
import { PrismaService } from "../prisma/prisma.service";

@Injectable()
export class ClientsService {
  constructor(private readonly prisma: PrismaService) {}

  list(params?: { search?: string; isActive?: string; code?: string; clientType?: string }) {
    const search = params?.search?.trim();
    const code = params?.code?.trim();
    const clientType = params?.clientType?.trim();
    const activeOnly = params?.isActive === "true";
    const inactiveOnly = params?.isActive === "false";
    return this.prisma.client.findMany({
      where: {
        ...(activeOnly ? { isActive: true } : {}),
        ...(inactiveOnly ? { isActive: false } : {}),
        ...(code ? { code: { contains: code } } : {}),
        ...(clientType ? { clientType } : {}),
        ...(search
          ? {
              OR: [
                { name: { contains: search } },
                { phone: { contains: search } },
                { code: { contains: search } },
              ],
            }
          : {}),
      },
      orderBy: { name: "asc" },
    });
  }

  async findOne(id: string) {
    const row = await this.prisma.client.findUnique({
      where: { id },
      include: {
        payments: { orderBy: { paidAt: "desc" }, take: 50 },
        sales: {
          orderBy: { issuedAt: "desc" },
          take: 80,
          select: {
            id: true,
            issuedAt: true,
            grandTotal: true,
            status: true,
            documentNumber: true,
            documentType: true,
          },
        },
      },
    });
    if (!row) {
      throw new NotFoundException("Client not found");
    }
    return row;
  }

  create(data: {
    code: string;
    name: string;
    phone?: string | null;
    email?: string | null;
    address?: string | null;
    clientType?: string | null;
    ice?: string | null;
    creditLimit?: string;
  }) {
    return this.prisma.client.create({
      data: {
        code: data.code,
        name: data.name,
        phone: data.phone ?? null,
        email: data.email ?? null,
        address: data.address ?? null,
        clientType: data.clientType ?? null,
        ice: data.ice ?? null,
        creditLimit: data.creditLimit ?? "0",
      },
    });
  }

  update(
    id: string,
    data: {
      name?: string;
      phone?: string | null;
      email?: string | null;
      address?: string | null;
      clientType?: string | null;
      ice?: string | null;
      creditLimit?: string;
      isActive?: boolean;
    },
  ) {
    return this.prisma.client.update({ where: { id }, data });
  }

  async softDelete(id: string) {
    const c = await this.prisma.client.findUnique({ where: { id } });
    if (!c) {
      throw new NotFoundException("Client not found");
    }
    return this.prisma.client.update({ where: { id }, data: { isActive: false } });
  }

  /**
   * Enregistre un encaissement client. Justificatif (`proofImageUrl`) : ignoré pour espèces ;
   * pour carte / chèque / virement, facultatif côté API (l’exigence stricte suit le réglage UI localStorage).
   */
  async recordPayment(
    clientId: string,
    body: {
      amount: string;
      method: PaymentMethod;
      reference?: string | null;
      notes?: string | null;
      proofImageUrl?: string | null;
    },
  ) {
    const amt = new Prisma.Decimal(body.amount);
    if (new Decimal(body.amount).lte(0)) {
      throw new BadRequestException("Montant invalide");
    }
    let proofImageUrl = body.proofImageUrl?.trim() || null;
    if (body.method === "CASH") {
      proofImageUrl = null;
    } else if (proofImageUrl) {
      if (proofImageUrl.length > 2048 || !/^\/api\/v1\/media\/payment-proofs\/[0-9a-f-]+\.(jpg|jpeg|png|gif|webp)$/i.test(proofImageUrl)) {
        throw new BadRequestException("Justificatif invalide");
      }
    }
    return this.prisma.$transaction(async (tx) => {
      const client = await tx.client.findUnique({ where: { id: clientId } });
      if (!client) {
        throw new NotFoundException("Client not found");
      }
      const pay = await tx.clientPayment.create({
        data: {
          clientId,
          amount: amt,
          method: body.method,
          reference: body.reference ?? null,
          notes: body.notes ?? null,
          proofImageUrl,
        },
      });
      await tx.clientCreditMovement.create({
        data: {
          clientId,
          type: "PAYMENT",
          amount: new Prisma.Decimal(new Decimal(amt.toString()).neg().toFixed(2)),
          clientPaymentId: pay.id,
          memo: body.notes ?? body.reference ?? "Encaissement client",
        },
      });
      await tx.client.update({
        where: { id: clientId },
        data: { balance: { decrement: amt } },
      });
      return pay;
    });
  }
}
