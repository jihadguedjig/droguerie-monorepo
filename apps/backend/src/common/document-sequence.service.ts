import { Injectable } from "@nestjs/common";
import type { DocumentScope, Prisma } from "@prisma/client";
import { PrismaService } from "../prisma/prisma.service";

@Injectable()
export class DocumentSequenceService {
  constructor(private readonly prisma: PrismaService) {}

  async allocate(tx: Prisma.TransactionClient, companyId: string, scope: DocumentScope, now = new Date()) {
    const year = now.getUTCFullYear();
    const seq = await tx.documentSequence.findUnique({
      where: { companyId_scope_year: { companyId, scope, year } },
    });
    if (!seq) {
      throw new Error(`Missing DocumentSequence for ${scope} ${year}`);
    }
    const n = seq.nextNumber;
    await tx.documentSequence.update({
      where: { id: seq.id },
      data: { nextNumber: { increment: 1 } },
    });
    const padded = String(n).padStart(6, "0");
    return `${seq.prefix}${year}-${padded}`;
  }
}
