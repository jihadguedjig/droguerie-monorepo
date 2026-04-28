import { Body, Controller, Get, Param, Put, UseGuards } from "@nestjs/common";
import type { SystemRole } from "@prisma/client";
import { AdminGuard } from "./admin.guard";
import { AdminRolesService } from "./admin-roles.service";

@Controller("admin/roles")
@UseGuards(AdminGuard)
export class AdminRolesController {
  constructor(private readonly roles: AdminRolesService) {}

  @Get("matrix")
  matrix() {
    return this.roles.matrix();
  }

  @Put(":role")
  setForRole(@Param("role") role: SystemRole, @Body() body: { permissionKeys: string[] }) {
    return this.roles.setRolePermissions(role, body.permissionKeys ?? []);
  }
}
