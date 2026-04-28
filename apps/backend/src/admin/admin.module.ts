import { Module } from "@nestjs/common";
import { PrismaModule } from "../prisma/prisma.module";
import { AdminRolesController } from "./admin-roles.controller";
import { AdminRolesService } from "./admin-roles.service";
import { AdminUsersController } from "./admin-users.controller";
import { AdminUsersService } from "./admin-users.service";
import { AdminGuard } from "./admin.guard";

@Module({
  imports: [PrismaModule],
  controllers: [AdminUsersController, AdminRolesController],
  providers: [AdminUsersService, AdminRolesService, AdminGuard],
})
export class AdminModule {}
