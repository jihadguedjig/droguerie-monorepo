import { BadRequestException, Injectable } from "@nestjs/common";
import { Prisma, type StockMovementType, type StockReferenceType } from "@prisma/client";
import Decimal from "decimal.js";

@Injectable()
export class StockService {
  constructor() {}

  async applyMovement(
    tx: Prisma.TransactionClient,
    input: {
      productId: string;
      warehouseId: string;
      movementType: StockMovementType;
      signedQty: Decimal;
      referenceType: StockReferenceType;
      referenceId: string;
      note?: string | null;
    },
  ) {
    const delta = input.signedQty;
    if (delta.isZero()) {
      return;
    }

    const row = await tx.stock.findUnique({
      where: {
        productId_warehouseId: { productId: input.productId, warehouseId: input.warehouseId },
      },
    });
    const onHand = row ? new Decimal(row.quantity.toString()) : new Decimal(0);
    const next = onHand.plus(delta);
    if (next.lt(0)) {
      throw new BadRequestException("Insufficient stock");
    }

    await tx.stockMovement.create({
      data: {
        productId: input.productId,
        warehouseId: input.warehouseId,
        type: input.movementType,
        quantity: new Prisma.Decimal(delta.toFixed(3)),
        referenceType: input.referenceType,
        referenceId: input.referenceId,
        note: input.note ?? null,
      },
    });

    await tx.stock.upsert({
      where: {
        productId_warehouseId: { productId: input.productId, warehouseId: input.warehouseId },
      },
      create: {
        productId: input.productId,
        warehouseId: input.warehouseId,
        quantity: new Prisma.Decimal(next.toFixed(3)),
      },
      update: { quantity: new Prisma.Decimal(next.toFixed(3)) },
    });
  }
}
