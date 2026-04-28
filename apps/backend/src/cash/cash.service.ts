import { BadRequestException, Injectable, NotFoundException } from "@nestjs/common";
import { PrismaService } from "../prisma/prisma.service";

@Injectable()
export class CashService {
  constructor(private readonly prisma: PrismaService) {}

  registers() {
    return this.prisma.cashRegister.findMany({ orderBy: { code: "asc" } });
  }

  async openSession(registerCode: string, userId: string) {
    const reg = await this.prisma.cashRegister.findUnique({ where: { code: registerCode } });
    if (!reg?.isActive) {
      throw new NotFoundException("Register not found");
    }
    const open = await this.prisma.cashSession.findFirst({
      where: { cashRegisterId: reg.id, status: "OPEN" },
    });
    if (open) {
      throw new BadRequestException("Session already open for this register");
    }
    return this.prisma.cashSession.create({
      data: {
        cashRegisterId: reg.id,
        openedById: userId,
        openingFloat: "0",
        status: "OPEN",
      },
    });
  }

  async closeSession(sessionId: string, userId: string) {
    const s = await this.prisma.cashSession.findUnique({ where: { id: sessionId } });
    if (!s || s.status !== "OPEN") {
      throw new BadRequestException("Invalid session");
    }
    return this.prisma.cashSession.update({
      where: { id: sessionId },
      data: { status: "CLOSED", closedAt: new Date(), closedById: userId },
    });
  }

  sessions(registerId?: string) {
    return this.prisma.cashSession.findMany({
      where: registerId ? { cashRegisterId: registerId } : {},
      orderBy: { openedAt: "desc" },
      take: 50,
      include: { cashRegister: true, openedBy: true },
    });
  }
}
