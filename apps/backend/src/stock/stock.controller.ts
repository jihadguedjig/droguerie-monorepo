import { Body, Controller, Get, Post, Query, UseGuards } from "@nestjs/common";
import { JwtAuthGuard } from "../auth/jwt-auth.guard";
import { PrismaService } from "../prisma/prisma.service";
import { StockService } from "./stock.service";
import Decimal from "decimal.js";

@Controller("stock")
@UseGuards(JwtAuthGuard)
export class StockController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly stock: StockService,
  ) {}

  @Get("levels")
  levels(@Query("warehouseId") warehouseId?: string) {
    return this.prisma.stock.findMany({
      where: warehouseId ? { warehouseId } : {},
      include: { product: true, warehouse: true },
      take: 500,
    });
  }

  @Post("adjust")
  adjust(
    @Body()
    body: {
      productId: string;
      warehouseId: string;
      signedQty: string;
      note?: string;
    },
  ) {
    return this.prisma.$transaction((tx) =>
      this.stock.applyMovement(tx, {
        productId: body.productId,
        warehouseId: body.warehouseId,
        movementType: "ADJUSTMENT",
        signedQty: new Decimal(body.signedQty),
        referenceType: "MANUAL",
        referenceId: `manual-${Date.now()}`,
        note: body.note ?? null,
      }),
    );
  }
}
