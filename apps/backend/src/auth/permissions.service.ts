import { Injectable } from "@nestjs/common";
import type { SystemRole } from "@prisma/client";
import { PrismaService } from "../prisma/prisma.service";

@Injectable()
export class PermissionsService {
  constructor(private readonly prisma: PrismaService) {}

  /** ADMIN : toutes les clés en base. Autres rôles : jointure `RolePermission`. */
  async keysForRole(role: SystemRole): Promise<string[]> {
    if (role === "ADMIN") {
      const rows = await this.prisma.appPermission.findMany({
        select: { key: true },
        orderBy: [{ groupKey: "asc" }, { sortOrder: "asc" }, { key: "asc" }],
      });
      return rows.map((r) => r.key);
    }
    const rows = await this.prisma.rolePermission.findMany({
      where: { role },
      include: { permission: { select: { key: true } } },
    });
    return rows.map((r) => r.permission.key);
  }
}
