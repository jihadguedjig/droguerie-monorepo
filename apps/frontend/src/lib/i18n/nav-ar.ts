import type { UiLocale } from "./ui-locale";

/** Arabic labels for sidebar routes (French URL keys stay the same). */
const NAV_TITLE_AR: Record<string, string> = {
  "/dashboard/erp": "المتجر",
  "/dashboard/erp/company": "الشركة",
  "/dashboard/erp/products": "المنتجات",
  "/dashboard/erp/categories": "التصنيفات",
  "/dashboard/erp/stock": "المخزون",
  "/dashboard/erp/warehouses": "المستودعات",
  "/dashboard/erp/clients": "العملاء",
  "/dashboard/erp/credits": "ائتمان العملاء",
  "/dashboard/erp/suppliers": "الموردون",
  "/dashboard/erp/purchases": "المشتريات",
  "/dashboard/erp/sales": "المبيعات",
  "/dashboard/erp/factures": "الفواتير (بدون ضريبة / مع الضريبة)",
  "/dashboard/erp/reports": "التقارير والمجموع",
  "/dashboard/erp/supplier-credits": "ائتمان الموردين",
  "/dashboard/erp/cheques": "الشيكات",
  "/dashboard/admin/users": "المستخدمون",
  "/dashboard/admin/roles": "الأدوار والصلاحيات",
  "/pos": "التحصيل",
};

const GROUP_LABEL_AR: Record<string, string> = {
  Caisse: "الصندوق",
  Gestion: "الإدارة",
  Administration: "الإدارة المتقدمة",
};

export function translateNavTitle(url: string, frenchTitle: string, locale: UiLocale): string {
  if (locale !== "ar") {
    return frenchTitle;
  }
  return NAV_TITLE_AR[url] ?? frenchTitle;
}

export function translateNavGroupLabel(label: string | undefined, locale: UiLocale): string | undefined {
  if (!label) {
    return label;
  }
  if (locale !== "ar") {
    return label;
  }
  return GROUP_LABEL_AR[label] ?? label;
}
