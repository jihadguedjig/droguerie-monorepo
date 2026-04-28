import { Body, Controller, Get, Param, Post, Query, Req, UseGuards } from "@nestjs/common";
import type { Request } from "express";
import { JwtAuthGuard } from "../auth/jwt-auth.guard";
import { SalesService } from "./sales.service";

type AuthedRequest = Request & { user: { id: string } };

@Controller("sales")
@UseGuards(JwtAuthGuard)
export class SalesController {
  constructor(private readonly sales: SalesService) {}

  @Get()
  list(
    @Query("companyId") companyId: string,
    @Query("status") status?: string,
    @Query("documentType") documentType?: string,
    @Query("search") search?: string,
  ) {
    return this.sales.list(companyId, { status, documentType, search });
  }

  @Get(":id")
  findOne(@Param("id") id: string) {
    return this.sales.findOne(id);
  }

  @Post()
  create(@Body() body: Record<string, unknown>, @Req() req: AuthedRequest) {
    return this.sales.createDraft({
      ...(body as Parameters<SalesService["createDraft"]>[0]),
      createdById: req.user?.id ?? null,
    });
  }

  @Post(":id/validate")
  validate(
    @Param("id") id: string,
    @Body() body: { companyId: string; cashSessionId?: string | null },
  ) {
    return this.sales.validate(id, body.companyId, body.cashSessionId ?? null);
  }
}
