import { BadRequestException, Injectable, NotFoundException } from "@nestjs/common";
import type { ChequeDirection, ChequeStatus } from "@prisma/client";
import { Prisma } from "@prisma/client";
import { PrismaService } from "../prisma/prisma.service";

@Injectable()
export class ChequesService {
  constructor(private readonly prisma: PrismaService) {}

  list(params?: { status?: string; direction?: string; search?: string }) {
    const search = params?.search?.trim();
    const st = params?.status?.trim();
    const dir = params?.direction?.trim();
    const status = (["PENDING", "DEPOSITED", "CLEARED", "BOUNCED"] as const).includes(st as ChequeStatus)
      ? (st as ChequeStatus)
      : undefined;
    const direction = (["RECEIVED", "ISSUED"] as const).includes(dir as ChequeDirection)
      ? (dir as ChequeDirection)
      : undefined;
    return this.prisma.cheque.findMany({
      where: {
        ...(status ? { status } : {}),
        ...(direction ? { direction } : {}),
        ...(search
          ? {
              OR: [
                { number: { contains: search } },
                { bankName: { contains: search } },
                { memo: { contains: search } },
              ],
            }
          : {}),
      },
      orderBy: { createdAt: "desc" },
      take: 200,
    });
  }

  async findOne(id: string) {
    const c = await this.prisma.cheque.findUnique({ where: { id } });
    if (!c) {
      throw new NotFoundException("Cheque not found");
    }
    return c;
  }

  create(data: {
    direction: ChequeDirection;
    number: string;
    amount: string;
    bankName?: string | null;
    issueDate?: string | null;
    dueDate?: string | null;
    memo?: string | null;
    status?: ChequeStatus;
  }) {
    const num = data.number?.trim();
    if (!num) {
      throw new BadRequestException("Numéro de chèque requis");
    }
    return this.prisma.cheque.create({
      data: {
        direction: data.direction,
        number: num,
        amount: new Prisma.Decimal(data.amount),
        bankName: data.bankName ?? null,
        issueDate: data.issueDate ? new Date(data.issueDate) : new Date(),
        dueDate: data.dueDate ? new Date(data.dueDate) : null,
        memo: data.memo ?? null,
        status: data.status ?? "PENDING",
      },
    });
  }

  async update(
    id: string,
    data: {
      direction?: ChequeDirection;
      number?: string;
      amount?: string;
      bankName?: string | null;
      issueDate?: string | null;
      dueDate?: string | null;
      memo?: string | null;
      status?: ChequeStatus;
    },
  ) {
    await this.findOne(id);
    return this.prisma.cheque.update({
      where: { id },
      data: {
        ...(data.direction != null ? { direction: data.direction } : {}),
        ...(data.number != null ? { number: data.number.trim() } : {}),
        ...(data.amount != null ? { amount: new Prisma.Decimal(data.amount) } : {}),
        ...(data.bankName !== undefined ? { bankName: data.bankName } : {}),
        ...(data.issueDate !== undefined
          ? { issueDate: data.issueDate ? new Date(data.issueDate) : new Date() }
          : {}),
        ...(data.dueDate !== undefined ? { dueDate: data.dueDate ? new Date(data.dueDate) : null } : {}),
        ...(data.memo !== undefined ? { memo: data.memo } : {}),
        ...(data.status != null ? { status: data.status } : {}),
      },
    });
  }

  async setStatus(id: string, status: ChequeStatus) {
    await this.findOne(id);
    return this.prisma.cheque.update({ where: { id }, data: { status } });
  }

  async remove(id: string) {
    await this.findOne(id);
    return this.prisma.cheque.delete({ where: { id } });
  }
}
