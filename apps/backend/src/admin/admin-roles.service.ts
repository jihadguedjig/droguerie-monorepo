import { BadRequestException, Injectable } from "@nestjs/common";
import type { SystemRole } from "@prisma/client";
import { PrismaService } from "../prisma/prisma.service";

const EDITABLE_ROLES: SystemRole[] = ["MANAGER", "CASHIER"];

@Injectable()
export class AdminRolesService {
  constructor(private readonly prisma: PrismaService) {}

  async matrix() {
    const permissions = await this.prisma.appPermission.findMany({
      orderBy: [{ groupKey: "asc" }, { sortOrder: "asc" }, { key: "asc" }],
      select: { id: true, key: true, label: true, groupKey: true, sortOrder: true },
    });
    const granted: Record<string, string[]> = {};
    for (const role of EDITABLE_ROLES) {
      const rows = await this.prisma.rolePermission.findMany({
        where: { role },
        include: { permission: { select: { key: true } } },
      });
      granted[role] = rows.map((r) => r.permission.key);
    }
    return { permissions, granted, editableRoles: EDITABLE_ROLES };
  }

  async setRolePermissions(role: SystemRole, keys: string[]) {
    if (!EDITABLE_ROLES.includes(role)) {
      throw new BadRequestException("Rôle non modifiable (ADMIN possède tous les droits).");
    }
    const uniq = [...new Set(keys.map((k) => k.trim()).filter(Boolean))];
    const perms = await this.prisma.appPermission.findMany({ where: { key: { in: uniq } } });
    if (perms.length !== uniq.length) {
      throw new BadRequestException("Une ou plusieurs clés de permission sont invalides.");
    }
    await this.prisma.$transaction([
      this.prisma.rolePermission.deleteMany({ where: { role } }),
      this.prisma.rolePermission.createMany({
        data: perms.map((p) => ({ role, permissionId: p.id })),
      }),
    ]);
    return { ok: true, role, count: perms.length };
  }
}
