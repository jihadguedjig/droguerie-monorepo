import { Injectable } from "@nestjs/common";
import { PrismaService } from "../prisma/prisma.service";

export type GlobalSearchHit = {
  type: string;
  id: string;
  title: string;
  subtitle: string | null;
  href: string;
};

@Injectable()
export class GlobalSearchService {
  constructor(private readonly prisma: PrismaService) {}

  async search(companyId: string | undefined, q: string, take = 8): Promise<{ hits: GlobalSearchHit[] }> {
    const term = q.trim();
    if (term.length < 2) {
      return { hits: [] };
    }
    const cid = companyId?.trim();
    const hits: GlobalSearchHit[] = [];

    const [products, clients, suppliers, sales, purchases, cheques, categories] = await Promise.all([
      this.prisma.product.findMany({
        where: {
          OR: [{ sku: { contains: term } }, { name: { contains: term } }],
        },
        take,
        select: { id: true, sku: true, name: true },
        orderBy: { sku: "asc" },
      }),
      this.prisma.client.findMany({
        where: { OR: [{ code: { contains: term } }, { name: { contains: term } }] },
        take,
        select: { id: true, code: true, name: true },
        orderBy: { code: "asc" },
      }),
      this.prisma.supplier.findMany({
        where: { OR: [{ code: { contains: term } }, { name: { contains: term } }] },
        take,
        select: { id: true, code: true, name: true },
        orderBy: { code: "asc" },
      }),
      cid
        ? this.prisma.sale.findMany({
            where: {
              companyId: cid,
              OR: [
                { documentNumber: { contains: term } },
                { client: { name: { contains: term } } },
                { client: { code: { contains: term } } },
              ],
            },
            take,
            orderBy: { issuedAt: "desc" },
            select: {
              id: true,
              documentNumber: true,
              documentType: true,
              status: true,
              client: { select: { code: true, name: true } },
            },
          })
        : Promise.resolve([]),
      cid
        ? this.prisma.purchase.findMany({
            where: {
              companyId: cid,
              OR: [
                { documentNumber: { contains: term } },
                { supplier: { name: { contains: term } } },
                { supplier: { code: { contains: term } } },
              ],
            },
            take,
            orderBy: { orderedAt: "desc" },
            select: {
              id: true,
              documentNumber: true,
              status: true,
              supplier: { select: { code: true, name: true } },
            },
          })
        : Promise.resolve([]),
      this.prisma.cheque.findMany({
        where: {
          OR: [{ number: { contains: term } }, { bankName: { contains: term } }, { memo: { contains: term } }],
        },
        take,
        orderBy: { createdAt: "desc" },
        select: { id: true, number: true, direction: true, status: true, amount: true },
      }),
      this.prisma.category.findMany({
        where: { name: { contains: term } },
        take,
        select: { id: true, name: true },
        orderBy: { name: "asc" },
      }),
    ]);

    for (const p of products) {
      hits.push({
        type: "PRODUCT",
        id: p.id,
        title: p.name,
        subtitle: p.sku,
        href: `/dashboard/erp/products?search=${encodeURIComponent(p.sku)}`,
      });
    }
    for (const c of clients) {
      hits.push({
        type: "CLIENT",
        id: c.id,
        title: c.name,
        subtitle: c.code,
        href: `/dashboard/erp/clients?search=${encodeURIComponent(c.code)}`,
      });
    }
    for (const s of suppliers) {
      hits.push({
        type: "SUPPLIER",
        id: s.id,
        title: s.name,
        subtitle: s.code,
        href: `/dashboard/erp/suppliers?search=${encodeURIComponent(s.code)}`,
      });
    }
    for (const s of sales) {
      hits.push({
        type: "SALE",
        id: s.id,
        title: s.documentNumber ?? `Vente ${s.id.slice(0, 8)}…`,
        subtitle: `${s.documentType}${s.client ? ` · ${s.client.code}` : ""}`,
        href: `/dashboard/erp/sales?search=${encodeURIComponent(s.documentNumber ?? s.id)}`,
      });
    }
    for (const p of purchases) {
      hits.push({
        type: "PURCHASE",
        id: p.id,
        title: p.documentNumber ?? `Achat ${p.id.slice(0, 8)}…`,
        subtitle: `${p.status}${p.supplier ? ` · ${p.supplier.code}` : ""}`,
        href: `/dashboard/erp/purchases?search=${encodeURIComponent(p.documentNumber ?? p.id)}`,
      });
    }
    for (const c of cheques) {
      hits.push({
        type: "CHEQUE",
        id: c.id,
        title: `Chèque ${c.number}`,
        subtitle: `${c.direction} · ${c.status} · ${c.amount.toString()} MAD`,
        href: `/dashboard/erp/cheques?search=${encodeURIComponent(c.number)}`,
      });
    }
    for (const c of categories) {
      hits.push({
        type: "CATEGORY",
        id: c.id,
        title: c.name,
        subtitle: "Catégorie",
        href: `/dashboard/erp/products?search=${encodeURIComponent(c.name)}`,
      });
    }

    return { hits };
  }
}
