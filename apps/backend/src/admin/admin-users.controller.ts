import { Body, Controller, Get, Param, Patch, Post, UseGuards } from "@nestjs/common";
import type { SystemRole } from "@prisma/client";
import { AdminGuard } from "./admin.guard";
import { AdminUsersService } from "./admin-users.service";

@Controller("admin/users")
@UseGuards(AdminGuard)
export class AdminUsersController {
  constructor(private readonly users: AdminUsersService) {}

  @Get()
  list() {
    return this.users.list();
  }

  @Get(":id")
  findOne(@Param("id") id: string) {
    return this.users.findOne(id);
  }

  @Post()
  create(
    @Body()
    body: { email: string; password: string; displayName: string; role: SystemRole },
  ) {
    return this.users.create(body);
  }

  @Patch(":id")
  update(
    @Param("id") id: string,
    @Body() body: { displayName?: string; role?: SystemRole; isActive?: boolean },
  ) {
    return this.users.update(id, body);
  }

  @Patch(":id/password")
  setPassword(@Param("id") id: string, @Body() body: { password: string }) {
    return this.users.setPassword(id, body.password);
  }
}
