import { Injectable, NotFoundException } from "@nestjs/common";
import { Prisma } from "@prisma/client";
import { PrismaService } from "../prisma/prisma.service";

@Injectable()
export class ProductsService {
  constructor(private readonly prisma: PrismaService) {}

  search(q: string) {
    const term = q.trim();
    if (term.length < 2) {
      return { items: [] };
    }
    return this.prisma.product.findMany({
      where: {
        isActive: true,
        OR: [
          { sku: { contains: term } },
          { name: { contains: term } },
          { barcodes: { some: { barcode: { contains: term } } } },
        ],
      },
      take: 50,
      include: { category: true, barcodes: true },
    }).then((items) => ({ items }));
  }

  list(params: { skip?: number; take?: number; search?: string; isActive?: string; categoryId?: string }) {
    const take = Math.min(params.take ?? 50, 200);
    const skip = params.skip ?? 0;
    const s = params.search?.trim();
    const active = params.isActive;
    const cat = params.categoryId?.trim();
    const activeFilter =
      active === "true" ? { isActive: true } : active === "false" ? { isActive: false } : {};
    const categoryFilter = cat ? { categoryId: cat } : {};
    return this.prisma.product.findMany({
      where: {
        ...activeFilter,
        ...categoryFilter,
        ...(s
          ? {
              OR: [
                { sku: { contains: s } },
                { name: { contains: s } },
                { barcodes: { some: { barcode: { contains: s } } } },
              ],
            }
          : {}),
      },
      orderBy: { sku: "asc" },
      skip,
      take,
      include: { category: true, barcodes: true },
    });
  }

  async findOne(id: string) {
    const p = await this.prisma.product.findUnique({
      where: { id },
      include: { category: true, barcodes: true, stocks: { include: { warehouse: true } } },
    });
    if (!p) {
      throw new NotFoundException("Product not found");
    }
    const [historyPurchases, historySales, stockMovements] = await Promise.all([
      this.prisma.purchase.findMany({
        where: { items: { some: { productId: id } } },
        orderBy: { orderedAt: "desc" },
        take: 60,
        select: {
          id: true,
          orderedAt: true,
          documentNumber: true,
          status: true,
          grandTotal: true,
          supplier: { select: { code: true, name: true } },
        },
      }),
      this.prisma.sale.findMany({
        where: { items: { some: { productId: id } } },
        orderBy: { issuedAt: "desc" },
        take: 60,
        select: {
          id: true,
          issuedAt: true,
          documentNumber: true,
          status: true,
          grandTotal: true,
          documentType: true,
        },
      }),
      this.prisma.stockMovement.findMany({
        where: { productId: id },
        orderBy: { occurredAt: "desc" },
        take: 120,
        include: { warehouse: { select: { code: true, name: true } } },
      }),
    ]);
    return { ...p, historyPurchases, historySales, stockMovements };
  }

  create(data: {
    sku: string;
    name: string;
    imageUrl?: string | null;
    description?: string | null;
    categoryId?: string | null;
    unitsPerSale?: string;
    costPrice?: string;
    defaultSalePrice?: string;
    taxRate?: string;
    barcodes?: { barcode: string; isPrimary?: boolean }[];
  }) {
    return this.prisma.product.create({
      data: {
        sku: data.sku,
        name: data.name,
        imageUrl: data.imageUrl?.trim() || null,
        description: data.description ?? null,
        categoryId: data.categoryId ?? null,
        unitsPerSale: new Prisma.Decimal(data.unitsPerSale ?? "1"),
        costPrice: new Prisma.Decimal(data.costPrice ?? "0"),
        defaultSalePrice: new Prisma.Decimal(data.defaultSalePrice ?? "0"),
        taxRate: new Prisma.Decimal(data.taxRate ?? "0"),
        barcodes: data.barcodes?.length
          ? {
              create: data.barcodes.map((b) => ({
                barcode: b.barcode,
                isPrimary: b.isPrimary ?? false,
              })),
            }
          : undefined,
      },
      include: { barcodes: true },
    });
  }

  update(
    id: string,
    data: {
      name?: string;
      imageUrl?: string | null;
      description?: string | null;
      categoryId?: string | null;
      unitsPerSale?: string;
      costPrice?: string;
      defaultSalePrice?: string;
      taxRate?: string;
      isActive?: boolean;
    },
  ) {
    return this.prisma.product.update({
      where: { id },
      data: {
        name: data.name,
        ...(data.imageUrl !== undefined ? { imageUrl: data.imageUrl?.trim() || null } : {}),
        description: data.description,
        categoryId: data.categoryId,
        isActive: data.isActive,
        ...(data.unitsPerSale != null ? { unitsPerSale: new Prisma.Decimal(data.unitsPerSale) } : {}),
        ...(data.costPrice != null ? { costPrice: new Prisma.Decimal(data.costPrice) } : {}),
        ...(data.defaultSalePrice != null ? { defaultSalePrice: new Prisma.Decimal(data.defaultSalePrice) } : {}),
        ...(data.taxRate != null ? { taxRate: new Prisma.Decimal(data.taxRate) } : {}),
      },
    });
  }
}
