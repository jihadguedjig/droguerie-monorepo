import {
  Banknote,
  BarChart3,
  Briefcase,
  Building2,
  CreditCard,
  FileText,
  LayoutDashboard,
  Landmark,
  type LucideIcon,
  LayoutGrid,
  Package,
  Barcode,
  Shield,
  ShoppingCart,
  Tag,
  Truck,
  Users,
  UserCog,
  Warehouse,
} from "lucide-react";

import { isAdminRole, isCashierRole, isManagerRole, normalizeRole } from "@/lib/access/roles";

export interface NavSubItem {
  title: string;
  url: string;
  icon?: LucideIcon;
  comingSoon?: boolean;
  newTab?: boolean;
  isNew?: boolean;
}

export interface NavMainItem {
  title: string;
  url: string;
  icon?: LucideIcon;
  subItems?: NavSubItem[];
  comingSoon?: boolean;
  newTab?: boolean;
  isNew?: boolean;
}

export interface NavGroup {
  id: number;
  label?: string;
  items: NavMainItem[];
}

/** Navigation « gérant » : vente + exploitation courante (sans compta fournisseur / chèques). */
const managerDroguerieItems: NavMainItem[] = [
  {
    title: "Magasin",
    url: "/dashboard/erp",
    icon: LayoutDashboard,
  },
  {
    title: "Société",
    url: "/dashboard/erp/company",
    icon: Briefcase,
  },
  {
    title: "Produits",
    url: "/dashboard/erp/products",
    icon: Package,
  },
  {
    title: "Catégories",
    url: "/dashboard/erp/categories",
    icon: Tag,
  },
  {
    title: "Stock",
    url: "/dashboard/erp/stock",
    icon: Warehouse,
  },
  {
    title: "Entrepôts",
    url: "/dashboard/erp/warehouses",
    icon: Building2,
  },
  {
    title: "Clients",
    url: "/dashboard/erp/clients",
    icon: Users,
  },
  {
    title: "Crédit clients",
    url: "/dashboard/erp/credits",
    icon: CreditCard,
  },
  {
    title: "Fournisseurs",
    url: "/dashboard/erp/suppliers",
    icon: Truck,
  },
  {
    title: "Achats",
    url: "/dashboard/erp/purchases",
    icon: ShoppingCart,
  },
  {
    title: "Ventes",
    url: "/dashboard/erp/sales",
    icon: Barcode,
  },
  {
    title: "Factures (HT / TVA)",
    url: "/dashboard/erp/factures",
    icon: FileText,
  },
  {
    title: "Journée & totaux",
    url: "/dashboard/erp/reports",
    icon: BarChart3,
  },
];

const adminExtraItems: NavMainItem[] = [
  {
    title: "Crédit fournisseurs",
    url: "/dashboard/erp/supplier-credits",
    icon: Landmark,
  },
  {
    title: "Chèques",
    url: "/dashboard/erp/cheques",
    icon: Banknote,
  },
];

const adminDroguerieItems: NavMainItem[] = [...managerDroguerieItems, ...adminExtraItems];

const adminSystemItems: NavMainItem[] = [
  {
    title: "Utilisateurs",
    url: "/dashboard/admin/users",
    icon: UserCog,
  },
  {
    title: "Rôles & permissions",
    url: "/dashboard/admin/roles",
    icon: Shield,
  },
];

const venteGroup = (id: number): NavGroup => ({
  id,
  label: "Caisse",
  items: [
    {
      title: "Encaissement",
      url: "/pos",
      icon: LayoutGrid,
    },
  ],
});

/** Navigation latérale selon le rôle métier. */
export function getSidebarNavForRole(role: string | undefined): NavGroup[] {
  const r = normalizeRole(role);
  if (isCashierRole(r)) {
    return [];
  }
  if (isManagerRole(r)) {
    return [venteGroup(0), { id: 1, label: "Gestion", items: managerDroguerieItems }];
  }
  if (isAdminRole(r)) {
    return [
      venteGroup(0),
      { id: 1, label: "Gestion", items: adminDroguerieItems },
      { id: 2, label: "Administration", items: adminSystemItems },
    ];
  }
  return [venteGroup(0), { id: 1, label: "Gestion", items: managerDroguerieItems }];
}

/** @deprecated Utiliser `getSidebarNavForRole` avec le rôle connecté. */
export const sidebarItems: NavGroup[] = getSidebarNavForRole("ADMIN");
