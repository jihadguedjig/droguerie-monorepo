import { Body, Controller, Delete, Get, Param, Patch, Post, Query, UseGuards } from "@nestjs/common";
import type { PaymentMethod } from "@prisma/client";

import { JwtAuthGuard } from "../auth/jwt-auth.guard";
import { SuppliersService } from "./suppliers.service";

@Controller("suppliers")
@UseGuards(JwtAuthGuard)
export class SuppliersController {
  constructor(private readonly suppliers: SuppliersService) {}

  @Get()
  list(
    @Query("search") search?: string,
    @Query("isActive") isActive?: string,
    @Query("code") code?: string,
  ) {
    return this.suppliers.list({ search, isActive, code });
  }

  @Get(":id")
  findOne(@Param("id") id: string) {
    return this.suppliers.findOne(id);
  }

  @Post()
  create(@Body() body: Parameters<SuppliersService["create"]>[0]) {
    return this.suppliers.create(body);
  }

  @Patch(":id")
  update(@Param("id") id: string, @Body() body: Parameters<SuppliersService["update"]>[1]) {
    return this.suppliers.update(id, body);
  }

  @Delete(":id")
  remove(@Param("id") id: string) {
    return this.suppliers.softDelete(id);
  }

  @Post(":id/payments")
  recordPayment(
    @Param("id") id: string,
    @Body() body: { amount: string; method: PaymentMethod; reference?: string | null; notes?: string | null },
  ) {
    return this.suppliers.recordPayment(id, body);
  }
}
