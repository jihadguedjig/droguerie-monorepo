import { BadRequestException, Injectable, UnauthorizedException } from "@nestjs/common";
import { JwtService } from "@nestjs/jwt";
import * as bcrypt from "bcryptjs";
import { PrismaService } from "../prisma/prisma.service";
import type { JwtPayload } from "./jwt.strategy";
import { PermissionsService } from "./permissions.service";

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
export class AuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly jwt: JwtService,
    private readonly permissions: PermissionsService,
  ) {}

  async login(email: string, password: string) {
    const user = await this.prisma.user.findUnique({ where: { email: email.toLowerCase() } });
    if (!user?.isActive) {
      throw new UnauthorizedException("Invalid credentials");
    }
    const ok = await new Promise<boolean>((resolve, reject) => {
      bcrypt.compare(password, user.passwordHash, (err, same) => {
        if (err) {
          reject(err);
        } else {
          resolve(Boolean(same));
        }
      });
    });
    if (!ok) {
      throw new UnauthorizedException("Invalid credentials");
    }
    const permissionKeys = await this.permissions.keysForRole(user.role);
    const payload: JwtPayload = { sub: user.id, email: user.email, role: user.role, permissions: permissionKeys };
    const access_token = await this.jwt.signAsync(payload);
    return {
      access_token,
      user: {
        id: user.id,
        email: user.email,
        role: user.role,
        displayName: user.displayName,
        permissions: permissionKeys,
      },
    };
  }

  async getMe(userId: string) {
    const row = await this.prisma.user.findFirst({
      where: { id: userId, isActive: true },
      select: { id: true, email: true, role: true, displayName: true, createdAt: true },
    });
    if (!row) {
      throw new UnauthorizedException();
    }
    const permissions = await this.permissions.keysForRole(row.role);
    return { ...row, permissions };
  }

  async updateDisplayName(userId: string, displayName: string | undefined) {
    const name = displayName?.trim();
    if (name === undefined || name === "") {
      throw new BadRequestException("Nom affiché requis");
    }
    const row = await this.prisma.user.update({
      where: { id: userId },
      data: { displayName: name },
      select: { id: true, email: true, role: true, displayName: true, createdAt: true },
    });
    const permissions = await this.permissions.keysForRole(row.role);
    return { ...row, permissions };
  }

  async changeOwnPassword(userId: string, currentPassword: string, newPassword: string) {
    if (newPassword.length < 6) {
      throw new BadRequestException("Le nouveau mot de passe doit contenir au moins 6 caractères");
    }
    const user = await this.prisma.user.findUnique({ where: { id: userId } });
    if (!user?.isActive) {
      throw new UnauthorizedException();
    }
    const ok = await new Promise<boolean>((resolve, reject) => {
      bcrypt.compare(currentPassword, user.passwordHash, (err, same) => {
        if (err) {
          reject(err);
        } else {
          resolve(Boolean(same));
        }
      });
    });
    if (!ok) {
      throw new BadRequestException("Mot de passe actuel incorrect");
    }
    const passwordHash = await hashPassword(newPassword);
    await this.prisma.user.update({ where: { id: userId }, data: { passwordHash } });
    return { ok: true };
  }
}
