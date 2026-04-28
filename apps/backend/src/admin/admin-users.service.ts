import { BadRequestException, ConflictException, Injectable, NotFoundException } from "@nestjs/common";
import type { SystemRole } from "@prisma/client";
import * as bcrypt from "bcryptjs";
import { PrismaService } from "../prisma/prisma.service";

function hashPassword(plain: string): Promise<string> {
  return new Promise((resolve, reject) => {
    bcrypt.hash(plain, 12, (err, hash) => {
      if (err) {
        reject(err);
      } else {
        resolve(hash);
      }
    });
  });
}

@Injectable()
export class AdminUsersService {
  constructor(private readonly prisma: PrismaService) {}

  list() {
    return this.prisma.user.findMany({
      orderBy: { email: "asc" },
      select: { id: true, email: true, displayName: true, role: true, isActive: true, createdAt: true },
    });
  }

  async create(data: { email: string; password: string; displayName: string; role: SystemRole }) {
    const email = data.email.toLowerCase().trim();
    const exists = await this.prisma.user.findUnique({ where: { email } });
    if (exists) {
      throw new ConflictException("Email déjà utilisé");
    }
    if (data.password.length < 6) {
      throw new BadRequestException("Mot de passe trop court (6 min.)");
    }
    const passwordHash = await hashPassword(data.password);
    return this.prisma.user.create({
      data: {
        email,
        passwordHash,
        displayName: data.displayName.trim(),
        role: data.role,
      },
      select: { id: true, email: true, displayName: true, role: true, isActive: true, createdAt: true },
    });
  }

  async update(
    id: string,
    data: { displayName?: string; role?: SystemRole; isActive?: boolean },
  ) {
    await this.ensureExists(id);
    return this.prisma.user.update({
      where: { id },
      data: {
        ...(data.displayName != null ? { displayName: data.displayName.trim() } : {}),
        ...(data.role != null ? { role: data.role } : {}),
        ...(data.isActive != null ? { isActive: data.isActive } : {}),
      },
      select: { id: true, email: true, displayName: true, role: true, isActive: true, createdAt: true },
    });
  }

  async setPassword(id: string, password: string) {
    await this.ensureExists(id);
    if (password.length < 6) {
      throw new BadRequestException("Mot de passe trop court (6 min.)");
    }
    const passwordHash = await hashPassword(password);
    await this.prisma.user.update({ where: { id }, data: { passwordHash } });
    return { ok: true };
  }

  async findOne(id: string) {
    await this.ensureExists(id);
    const u = await this.prisma.user.findUnique({
      where: { id },
      select: { id: true, email: true, displayName: true, role: true, isActive: true, createdAt: true },
    });
    const sales = await this.prisma.sale.findMany({
      where: { createdById: id },
      orderBy: { issuedAt: "desc" },
      take: 80,
      select: {
        id: true,
        issuedAt: true,
        documentNumber: true,
        status: true,
        grandTotal: true,
        documentType: true,
      },
    });
    return { ...u!, sales };
  }

  private async ensureExists(id: string) {
    const u = await this.prisma.user.findUnique({ where: { id } });
    if (!u) {
      throw new NotFoundException("Utilisateur introuvable");
    }
    return u;
  }
}
