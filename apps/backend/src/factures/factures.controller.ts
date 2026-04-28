import { BadRequestException, Body, Controller, Get, Param, Post, Query, UseGuards } from "@nestjs/common";
import { JwtAuthGuard } from "../auth/jwt-auth.guard";
import { FacturesService } from "./factures.service";

@Controller("factures")
@UseGuards(JwtAuthGuard)
export class FacturesController {
  constructor(private readonly factures: FacturesService) {}

  @Get("available-sales")
  available(@Query("companyId") companyId: string, @Query("take") take?: string) {
    if (!companyId?.trim()) {
      throw new BadRequestException("companyId requis");
    }
    return this.factures.availableSales(companyId.trim(), take ? Math.min(Number(take) || 80, 200) : 80);
  }

  @Get()
  list(
    @Query("companyId") companyId: string,
    @Query("search") search?: string,
    @Query("clientId") clientId?: string,
  ) {
    if (!companyId?.trim()) {
      throw new BadRequestException("companyId requis");
    }
    return this.factures.list(companyId.trim(), { search, clientId });
  }

  @Get(":id")
  findOne(@Param("id") id: string) {
    return this.factures.findOne(id);
  }

  @Post()
  create(
    @Body()
    body: {
      companyId: string;
      clientId: string;
      issuedAt?: string | null;
      notes?: string | null;
      lines: { saleId: string; saleItemId: string }[];
    },
  ) {
    return this.factures.create(body);
  }
}
