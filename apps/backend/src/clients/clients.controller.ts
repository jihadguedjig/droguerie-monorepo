import { Body, Controller, Delete, Get, Param, Patch, Post, Query, UseGuards } from "@nestjs/common";
import type { PaymentMethod } from "@prisma/client";

import { JwtAuthGuard } from "../auth/jwt-auth.guard";
import { ClientsService } from "./clients.service";

@Controller("clients")
@UseGuards(JwtAuthGuard)
export class ClientsController {
  constructor(private readonly clients: ClientsService) {}

  @Get()
  list(
    @Query("search") search?: string,
    @Query("isActive") isActive?: string,
    @Query("code") code?: string,
    @Query("clientType") clientType?: string,
  ) {
    return this.clients.list({ search, isActive, code, clientType });
  }

  @Get(":id")
  findOne(@Param("id") id: string) {
    return this.clients.findOne(id);
  }

  @Post()
  create(@Body() body: Parameters<ClientsService["create"]>[0]) {
    return this.clients.create(body);
  }

  @Patch(":id")
  update(@Param("id") id: string, @Body() body: Parameters<ClientsService["update"]>[1]) {
    return this.clients.update(id, body);
  }

  @Delete(":id")
  remove(@Param("id") id: string) {
    return this.clients.softDelete(id);
  }

  @Post(":id/payments")
  recordPayment(
    @Param("id") id: string,
    @Body()
    body: {
      amount: string;
      method: PaymentMethod;
      reference?: string | null;
      notes?: string | null;
      proofImageUrl?: string | null;
    },
  ) {
    return this.clients.recordPayment(id, body);
  }
}
