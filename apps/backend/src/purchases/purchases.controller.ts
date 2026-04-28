import { Body, Controller, Get, Param, Post, Query, UseGuards } from "@nestjs/common";
import { JwtAuthGuard } from "../auth/jwt-auth.guard";
import { PurchasesService } from "./purchases.service";

@Controller("purchases")
@UseGuards(JwtAuthGuard)
export class PurchasesController {
  constructor(private readonly purchases: PurchasesService) {}

  @Get()
  list(
    @Query("companyId") companyId: string,
    @Query("status") status?: string,
    @Query("supplierId") supplierId?: string,
    @Query("search") search?: string,
  ) {
    return this.purchases.list(companyId, { status, supplierId, search });
  }

  @Get(":id")
  findOne(@Param("id") id: string) {
    return this.purchases.findOne(id);
  }

  @Post()
  create(@Body() body: any) {
    if (body?.validateNow === true) {
      return this.purchases.createValidated(body);
    }
    return this.purchases.createDraft(body);
  }

  @Post(":id/confirm")
  confirm(@Param("id") id: string, @Body() body: { companyId: string }) {
    return this.purchases.confirm(id, body.companyId);
  }
}
