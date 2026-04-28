/// <reference types="node" />
import * as bcrypt from "bcryptjs";
import { PrismaClient, DocumentScope, SystemRole } from "@prisma/client";
import { SEED_DATA } from "./seed-data";

const prisma = new PrismaClient();

const PERMISSION_DEFS: { key: string; label: string; groupKey: string; sortOrder: number }[] = [
  { key: "search.global", label: "Recherche globale", groupKey: "general", sortOrder: 1 },
  { key: "erp.magasin", label: "Tableau de bord magasin", groupKey: "erp", sortOrder: 2 },
  { key: "erp.company", label: "Société (facturation)", groupKey: "erp", sortOrder: 3 },
  { key: "erp.products", label: "Produits & catalogue", groupKey: "erp", sortOrder: 10 },
  { key: "erp.stock", label: "Stock & dépôts", groupKey: "erp", sortOrder: 11 },
  { key: "erp.clients", label: "Clients", groupKey: "erp", sortOrder: 12 },
  { key: "erp.credits", label: "Crédit clients", groupKey: "erp", sortOrder: 13 },
  { key: "erp.suppliers", label: "Fournisseurs", groupKey: "erp", sortOrder: 14 },
  { key: "erp.supplier_credits", label: "Crédit fournisseurs", groupKey: "erp", sortOrder: 15 },
  { key: "erp.purchases", label: "Achats", groupKey: "erp", sortOrder: 16 },
  { key: "erp.sales", label: "Ventes & historique", groupKey: "erp", sortOrder: 17 },
  { key: "erp.cheques", label: "Chèques", groupKey: "erp", sortOrder: 18 },
  { key: "erp.reports", label: "Rapports & journée", groupKey: "erp", sortOrder: 19 },
  { key: "erp.documents", label: "Documents (BL, factures…)", groupKey: "erp", sortOrder: 20 },
  { key: "admin.users", label: "Gestion des utilisateurs", groupKey: "admin", sortOrder: 100 },
  { key: "admin.roles", label: "Rôles & permissions", groupKey: "admin", sortOrder: 101 },
];

async function seedPermissions() {
  for (const d of PERMISSION_DEFS) {
    await prisma.appPermission.upsert({
      where: { key: d.key },
      update: { label: d.label, groupKey: d.groupKey, sortOrder: d.sortOrder },
      create: d,
    });
  }
  const all = await prisma.appPermission.findMany();
  const adminOnly = new Set(["admin.users", "admin.roles"]);
  await prisma.rolePermission.deleteMany({ where: { role: "MANAGER" } });
  await prisma.rolePermission.deleteMany({ where: { role: "CASHIER" } });
  const forManager = all.filter((p) => !adminOnly.has(p.key));
  if (forManager.length) {
    await prisma.rolePermission.createMany({
      data: forManager.map((p) => ({ role: "MANAGER" as const, permissionId: p.id })),
    });
  }
  const searchPerm = all.find((p) => p.key === "search.global");
  if (searchPerm) {
    await prisma.rolePermission.create({ data: { role: "CASHIER", permissionId: searchPerm.id } });
  }
}

async function main() {
  const company = await prisma.company.upsert({
    where: { id: "seed-company" },
    update: { name: "Droguerie Demo" },
    create: {
      id: "seed-company",
      name: "Droguerie Demo",
      legalName: "Droguerie Demo SARL",
    },
  });

  const year = new Date().getUTCFullYear();
  const scopes: DocumentScope[] = [
    "SALE_TICKET",
    "SALE_INVOICE",
    "SALE_ORDER",
    "SALE_DELIVERY",
    "PURCHASE",
    "FORMAL_INVOICE",
  ];
  for (const scope of scopes) {
    await prisma.documentSequence.upsert({
      where: {
        companyId_scope_year: { companyId: company.id, scope, year },
      },
      update: {},
      create: {
        companyId: company.id,
        scope,
        year,
        prefix:
          scope === "SALE_TICKET"
            ? "TKT-"
            : scope === "SALE_INVOICE"
              ? "FAC-"
              : scope === "PURCHASE"
                ? "ACH-"
                : scope === "FORMAL_INVOICE"
                  ? "FACT-"
                  : "",
        nextNumber: 1,
      },
    });
  }

  const passwordHash = await new Promise<string>((resolve, reject) => {
    bcrypt.hash("ChangeMe!123", 12, (err, hash) => {
      if (err) {
        reject(err);
      } else {
        resolve(hash);
      }
    });
  });
  const admin = await prisma.user.upsert({
    where: { email: "admin@droguerie.local" },
    update: { passwordHash, role: SystemRole.ADMIN, isActive: true },
    create: {
      email: "admin@droguerie.local",
      passwordHash,
      displayName: "Administrateur",
      role: SystemRole.ADMIN,
    },
  });

  const wh = await prisma.warehouse.upsert({
    where: { code: "MAIN" },
    update: { name: "Principal", isDefault: true, isActive: true },
    create: { code: "MAIN", name: "Principal", isDefault: true },
  });

  await prisma.cashRegister.upsert({
    where: { code: "POS1" },
    update: {},
    create: { code: "POS1", name: "Caisse 1" },
  });

  const categoryByName = new Map<string, { id: string; description: string }>();
  for (const c of SEED_DATA.categories) {
    const exists = await prisma.category.findFirst({ where: { name: c.name } });
    const saved = exists
      ? await prisma.category.update({ where: { id: exists.id }, data: { name: c.name } })
      : await prisma.category.create({ data: { name: c.name } });
    categoryByName.set(c.name, { id: saved.id, description: c.description });
  }

  const unitSymbolByName = new Map(SEED_DATA.units.map((u) => [u.name, u.symbol] as const));

  for (let i = 0; i < SEED_DATA.suppliers.length; i += 1) {
    const s = SEED_DATA.suppliers[i];
    const code = `SUP-${String(i + 1).padStart(3, "0")}`;
    await prisma.supplier.upsert({
      where: { code },
      update: {
        name: s.name,
        phone: s.phone || null,
        address: `${s.city} - ${s.address}`,
        balance: s.balance.toString(),
      },
      create: {
        code,
        name: s.name,
        phone: s.phone || null,
        address: `${s.city} - ${s.address}`,
        balance: s.balance.toString(),
      },
    });
  }

  for (let i = 0; i < SEED_DATA.clients.length; i += 1) {
    const c = SEED_DATA.clients[i];
    const code = i === 0 ? "COMPTANT" : `CLI-${String(i).padStart(3, "0")}`;
    await prisma.client.upsert({
      where: { code },
      update: {
        name: c.name,
        phone: c.phone || null,
        address: c.address || null,
        clientType: c.clientType,
        balance: c.balance.toString(),
        creditLimit: c.creditLimit.toString(),
      },
      create: {
        code,
        name: c.name,
        phone: c.phone || null,
        address: c.address || null,
        clientType: c.clientType,
        balance: c.balance.toString(),
        creditLimit: c.creditLimit.toString(),
      },
    });
  }

  for (const p of SEED_DATA.products) {
    const categoryId = categoryByName.get(p.category)?.id ?? null;
    const categoryDescription = categoryByName.get(p.category)?.description ?? "";
    const unitSymbol = unitSymbolByName.get(p.unit) ?? p.unit;
    const sku = `SKU-${p.barcode}`;

    const saved = await prisma.product.upsert({
      where: { sku },
      update: {
        name: p.name,
        categoryId,
        costPrice: p.purchasePrice.toString(),
        defaultSalePrice: p.salePrice.toString(),
        taxRate: "20.00",
        minStock: p.minStock.toString(),
        isActive: p.isActive,
        description: `${categoryDescription} | unité=${p.unit} (${unitSymbol}) | fournisseur=${p.supplier}`,
      },
      create: {
        sku,
        name: p.name,
        categoryId,
        costPrice: p.purchasePrice.toString(),
        defaultSalePrice: p.salePrice.toString(),
        taxRate: "20.00",
        minStock: p.minStock.toString(),
        isActive: p.isActive,
        unitsPerSale: "1",
        description: `${categoryDescription} | unité=${p.unit} (${unitSymbol}) | fournisseur=${p.supplier}`,
      },
    });

    await prisma.productBarcode.upsert({
      where: { barcode: p.barcode },
      update: { productId: saved.id, isPrimary: true },
      create: { productId: saved.id, barcode: p.barcode, isPrimary: true },
    });

    await prisma.stock.upsert({
      where: { productId_warehouseId: { productId: saved.id, warehouseId: wh.id } },
      update: { quantity: p.stock.toString() },
      create: { productId: saved.id, warehouseId: wh.id, quantity: p.stock.toString() },
    });
  }

  await prisma.expenseCategory.upsert({
    where: { name: "Divers" },
    update: {},
    create: { name: "Divers" },
  });

  await seedPermissions();

  // eslint-disable-next-line no-console
  console.log(`[seed] company=${company.id} admin=${admin.email} id=${admin.id}`);
}

main()
  .then(() => prisma.$disconnect())
  .catch(async (e) => {
    console.error(e);
    await prisma.$disconnect();
    process.exit(1);
  });
