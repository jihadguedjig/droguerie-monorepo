import { Body, Controller, Get, Param, Patch, Post, UseGuards } from "@nestjs/common";
import { JwtAuthGuard } from "../auth/jwt-auth.guard";
import { WarehousesService } from "./warehouses.service";

@Controller("warehouses")
@UseGuards(JwtAuthGuard)
export class WarehousesController {
  constructor(private readonly warehouses: WarehousesService) {}

  @Get()
  list() {
    return this.warehouses.list();
  }

  @Post()
  create(@Body() body: { code: string; name: string; isDefault?: boolean }) {
    return this.warehouses.create(body);
  }

  @Patch(":id")
  update(@Param("id") id: string, @Body() body: { name?: string; isDefault?: boolean; isActive?: boolean }) {
    return this.warehouses.update(id, body);
  }
}
