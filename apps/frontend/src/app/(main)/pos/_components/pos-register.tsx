"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import {
  Banknote,
  CreditCard,
  FileText,
  LayoutGrid,
  ListRestart,
  Minus,
  Pause,
  Plus,
  PrinterIcon,
  ScanLine,
  ShoppingBag,
  Tag,
  Trash2,
  XCircle,
} from "lucide-react";
import { toast } from "sonner";

import type { SalePrintPayload } from "@/app/(main)/dashboard/erp/_components/erp-document-print";
import {
  downloadSaleDocumentPdf,
  printPosTicket80mm,
  saleTicketPrintPayload,
} from "@/app/(main)/dashboard/erp/_components/erp-document-print";
import { ErpPdfDownloadButton } from "@/components/erp/erp-pdf-download-button";
import { ErpSearchableSelect } from "@/components/erp/erp-searchable-select";
import { ErpWhatsAppButton } from "@/components/erp/erp-whatsapp-button";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ScrollArea } from "@/components/ui/scroll-area";
import { useBootstrapMeta } from "@/hooks/use-bootstrap-meta";
import { apiFetchJson } from "@/lib/api";
import { estimateLineGrandTotal } from "@/lib/erp/sale-totals";
import { saleDocumentTypeFr } from "@/lib/erp/simple-labels";
import { useUiMessages } from "@/lib/i18n/use-ui-messages";
import { cn } from "@/lib/utils";
import { waMsgSaleDetail, whatsAppLink } from "@/lib/whatsapp";
import { useAuthStore } from "@/stores/auth-store";
import { usePreferencesStore } from "@/stores/preferences/preferences-provider";

const HELD_STORAGE_KEY = "dreg-pos-held-sales-v1";

const POS_ICON = "size-4 shrink-0";

function MadDh({ className }: { readonly className?: string }) {
  return (
    <span className={cn("font-semibold tabular-nums tracking-tight text-xs sm:text-[13px]", className)}>
      MAD <span className="text-muted-foreground font-medium">(DH)</span>
    </span>
  );
}

type CategoryRow = { id: string; name: string };

type ProductRow = {
  id: string;
  sku: string;
  name: string;
  isActive?: boolean;
  defaultSalePrice: { toString: () => string };
  taxRate: { toString: () => string };
  category: { id: string; name: string } | null;
};

type ClientRow = { id: string; code: string; name: string };
type WarehouseRow = { id: string; code: string; name: string; isDefault?: boolean };

type CartLine = {
  key: string;
  productId: string;
  sku: string;
  name: string;
  quantity: string;
  unitPrice: string;
  taxRate: string;
};

type HeldSale = {
  id: string;
  savedAt: string;
  label: string;
  clientId: string;
  warehouseId: string;
  lines: CartLine[];
};

type PaymentKey = "CASH" | "CARD" | "CREDIT";

type SaleDetail = Omit<SalePrintPayload, "client"> & {
  id: string;
  client: (NonNullable<SalePrintPayload["client"]> & { phone?: string | null }) | null;
};

function newLineKey() {
  return typeof crypto !== "undefined" && "randomUUID" in crypto
    ? crypto.randomUUID()
    : `${Date.now()}-${Math.random()}`;
}

function readHeld(): HeldSale[] {
  if (typeof window === "undefined") {
    return [];
  }
  try {
    const raw = window.localStorage.getItem(HELD_STORAGE_KEY);
    if (!raw) {
      return [];
    }
    const parsed = JSON.parse(raw) as HeldSale[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writeHeld(list: HeldSale[]) {
  window.localStorage.setItem(HELD_STORAGE_KEY, JSON.stringify(list));
}

export function PosRegister() {
  const token = useAuthStore((s) => s.token);
  const { t } = useUiMessages();
  const { companyId, company, loading: bootLoading, error: bootErr } = useBootstrapMeta();
  const isMultiWarehouses = usePreferencesStore((s) => s.isMultiWarehouses === "1");
  const erpPdfDownloadEnabled = usePreferencesStore((s) => s.erpPdfDownloadEnabled === "1");

  const searchRef = useRef<HTMLInputElement>(null);
  const [search, setSearch] = useState("");
  const [categoryId, setCategoryId] = useState<string | "all">("all");
  const [categories, setCategories] = useState<CategoryRow[]>([]);
  const [products, setProducts] = useState<ProductRow[]>([]);
  const [productsLoading, setProductsLoading] = useState(false);

  const [clients, setClients] = useState<ClientRow[]>([]);
  const [warehouses, setWarehouses] = useState<WarehouseRow[]>([]);
  const [clientId, setClientId] = useState("");
  const [warehouseId, setWarehouseId] = useState("");

  const [cart, setCart] = useState<CartLine[]>([]);
  const [payment, setPayment] = useState<PaymentKey>("CASH");
  const [submitting, setSubmitting] = useState(false);
  const [lastTicket, setLastTicket] = useState<SaleDetail | null>(null);

  const lastTicketWaHref = useMemo(() => {
    if (!lastTicket?.client?.phone) {
      return null;
    }
    return whatsAppLink(
      lastTicket.client.phone,
      waMsgSaleDetail({
        clientName: lastTicket.client.name,
        docTypeLabel: saleDocumentTypeFr(lastTicket.documentType),
        docNumber: lastTicket.documentNumber,
        dateStr: new Date(lastTicket.issuedAt).toLocaleString("fr-FR", { dateStyle: "short", timeStyle: "short" }),
        totalTtc: `${lastTicket.grandTotal.toString()} MAD`,
      }),
    );
  }, [lastTicket]);

  const [heldPanelOpen, setHeldPanelOpen] = useState(false);
  const [heldList, setHeldList] = useState<HeldSale[]>([]);
  const [clearOpen, setClearOpen] = useState(false);
  const [heldDeleteTarget, setHeldDeleteTarget] = useState<HeldSale | null>(null);
  const [highlightLineKey, setHighlightLineKey] = useState<string | null>(null);

  useEffect(() => {
    if (!highlightLineKey) {
      return;
    }
    const t = window.setTimeout(() => setHighlightLineKey(null), 1000);
    return () => window.clearTimeout(t);
  }, [highlightLineKey]);

  const loadRefs = useCallback(async () => {
    if (!token) {
      return;
    }
    try {
      const [cats, cl, wh] = await Promise.all([
        apiFetchJson<CategoryRow[]>("/api/v1/categories", { accessToken: token }),
        apiFetchJson<ClientRow[]>("/api/v1/clients", { accessToken: token }),
        apiFetchJson<WarehouseRow[]>("/api/v1/warehouses", { accessToken: token }),
      ]);
      setCategories(cats);
      setClients(cl);
      setWarehouses(wh);
      setClientId((prev) => {
        if (prev) {
          return prev;
        }
        const comptant = cl.find((c) => c.code === "COMPTANT");
        return (comptant ?? cl[0])?.id ?? "";
      });
      setWarehouseId((prev) => {
        if (prev) {
          return prev;
        }
        const def = wh.find((w) => w.code === "MAIN");
        return (def ?? wh[0])?.id ?? "";
      });
    } catch (e) {
      toast.error("Connexion magasin", {
        description: e instanceof Error ? e.message : "Vérifiez la connexion et réessayez.",
      });
    }
  }, [token]);

  useEffect(() => {
    if (isMultiWarehouses || !warehouses.length) {
      return;
    }
    const id =
      warehouses.find((w) => w.isDefault)?.id ?? warehouses.find((w) => w.code === "MAIN")?.id ?? warehouses[0]?.id;
    if (id) {
      setWarehouseId(id);
    }
  }, [isMultiWarehouses, warehouses]);

  const clientOptions = useMemo(
    () =>
      clients.map((c) => ({
        value: c.id,
        label: `${c.code} — ${c.name}`,
        keywords: [c.code, c.name],
      })),
    [clients],
  );

  const warehouseOptions = useMemo(
    () =>
      warehouses.map((w) => ({
        value: w.id,
        label: `${w.code} — ${w.name}`,
        keywords: [w.code, w.name],
      })),
    [warehouses],
  );

  const loadProducts = useCallback(async () => {
    if (!token) {
      return;
    }
    setProductsLoading(true);
    try {
      const rows = await apiFetchJson<ProductRow[]>("/api/v1/products?take=200", { accessToken: token });
      setProducts(rows.filter((p) => p.isActive !== false));
    } catch (e) {
      toast.error("Liste des produits", {
        description: e instanceof Error ? e.message : "Impossible de charger les produits.",
      });
      setProducts([]);
    } finally {
      setProductsLoading(false);
    }
  }, [token]);

  useEffect(() => {
    void loadRefs();
  }, [loadRefs]);

  useEffect(() => {
    void loadProducts();
  }, [loadProducts]);

  useEffect(() => {
    const t = setTimeout(() => searchRef.current?.focus(), 400);
    return () => clearTimeout(t);
  }, []);

  const addProduct = useCallback((p: ProductRow) => {
    setCart((prev) => {
      const idx = prev.findIndex((l) => l.productId === p.id);
      if (idx >= 0) {
        const next = [...prev];
        const q = Number(next[idx].quantity);
        const nq = Number.isFinite(q) ? q + 1 : 1;
        next[idx] = { ...next[idx], quantity: String(nq) };
        const k = next[idx].key;
        window.requestAnimationFrame(() => setHighlightLineKey(k));
        return next;
      }
      const key = newLineKey();
      window.requestAnimationFrame(() => setHighlightLineKey(key));
      return [
        ...prev,
        {
          key,
          productId: p.id,
          sku: p.sku,
          name: p.name,
          quantity: "1",
          unitPrice: p.defaultSalePrice.toString(),
          taxRate: p.taxRate.toString(),
        },
      ];
    });
  }, []);

  const resolveBarcodeOrSearch = useCallback(async () => {
    const term = search.trim();
    if (!term) {
      return;
    }
    const local = products.find((p) => p.sku === term || p.name.toLowerCase() === term.toLowerCase());
    if (local) {
      addProduct(local);
      setSearch("");
      return;
    }
    if (!token) {
      return;
    }
    try {
      const rows = await apiFetchJson<ProductRow[]>(`/api/v1/products?search=${encodeURIComponent(term)}&take=15`, {
        accessToken: token,
      });
      const active = rows.filter((p) => p.isActive !== false);
      const exactSku = active.find((p) => p.sku === term);
      const hit = exactSku ?? active[0];
      if (hit) {
        addProduct(hit);
        setSearch("");
        if (active.length > 1 && !exactSku) {
          toast.message("Plusieurs articles trouvés", {
            description: "Le premier a été ajouté au ticket. Affinez la recherche si besoin.",
          });
        }
      } else {
        toast.error("Article introuvable", { description: `Aucun résultat pour « ${term} ».` });
      }
    } catch (e) {
      toast.error("Recherche", { description: e instanceof Error ? e.message : "Erreur réseau." });
    }
  }, [addProduct, products, search, token]);

  const filteredGrid = useMemo(() => {
    const q = search.trim().toLowerCase();
    return products.filter((p) => {
      if (categoryId !== "all" && p.category?.id !== categoryId) {
        return false;
      }
      if (!q) {
        return true;
      }
      return p.name.toLowerCase().includes(q) || p.sku.toLowerCase().includes(q);
    });
  }, [products, categoryId, search]);

  const grandTotal = useMemo(() => {
    let sum = 0;
    for (const line of cart) {
      sum += Number(
        estimateLineGrandTotal({
          quantity: line.quantity,
          unitPrice: line.unitPrice,
          discount: "0",
          taxRatePercent: line.taxRate,
        }),
      );
    }
    if (!Number.isFinite(sum)) {
      return "0.00";
    }
    return sum.toFixed(2);
  }, [cart]);

  const setQty = (key: string, nextQty: string) => {
    setCart((prev) => prev.map((l) => (l.key === key ? { ...l, quantity: nextQty } : l)));
  };

  const bumpQty = (key: string, delta: number) => {
    setCart((prev) =>
      prev.map((l) => {
        if (l.key !== key) {
          return l;
        }
        const q = Number(l.quantity);
        const base = Number.isFinite(q) ? q : 0;
        const n = Math.max(0.001, base + delta);
        return { ...l, quantity: String(n) };
      }),
    );
  };

  const removeLine = (key: string) => {
    setCart((prev) => prev.filter((l) => l.key !== key));
  };

  const holdSale = () => {
    if (!cart.length) {
      toast.message("Ticket vide", { description: "Ajoutez des articles avant de mettre en pause." });
      return;
    }
    const entry: HeldSale = {
      id: newLineKey(),
      savedAt: new Date().toISOString(),
      label: `Attente ${new Date().toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" })}`,
      clientId,
      warehouseId,
      lines: cart,
    };
    const next = [...readHeld(), entry];
    writeHeld(next);
    setCart([]);
    toast.success("Vente mise en attente", { description: "Ouvrez « Reprendre » pour la remettre sur l’écran." });
  };

  const openHeldPanel = () => {
    setHeldList(readHeld());
    setHeldPanelOpen((v) => !v);
  };

  const resumeHeld = (h: HeldSale) => {
    setCart(h.lines);
    setClientId(h.clientId);
    setWarehouseId(h.warehouseId);
    const next = readHeld().filter((x) => x.id !== h.id);
    writeHeld(next);
    setHeldPanelOpen(false);
    toast.success("Vente reprise", { description: "Le ticket est de nouveau sur la caisse." });
  };

  const confirmDeleteHeld = () => {
    if (!heldDeleteTarget) {
      return;
    }
    const next = readHeld().filter((x) => x.id !== heldDeleteTarget.id);
    writeHeld(next);
    setHeldList(readHeld());
    setHeldDeleteTarget(null);
    toast.success("Attente supprimée");
  };

  const validateSale = async () => {
    if (!token || !companyId || !warehouseId) {
      toast.error("Caisse indisponible", { description: "Reconnectez-vous ou contactez le gérant." });
      return;
    }
    if (!cart.length) {
      toast.error("Ticket vide", { description: "Ajoutez au moins un article avant de valider." });
      return;
    }
    if (payment === "CREDIT" && !clientId) {
      toast.error("Client obligatoire", { description: "Choisissez le client pour une vente à crédit." });
      return;
    }
    const bad = cart.some((l) => Number(l.quantity) <= 0 || Number(l.unitPrice) < 0);
    if (bad) {
      toast.error("Quantité ou prix incorrect", { description: "Corrigez les lignes en rouge ou invalides." });
      return;
    }
    setSubmitting(true);
    try {
      const items = cart.map((l) => ({
        productId: l.productId,
        quantity: l.quantity,
        unitPrice: l.unitPrice,
        discount: "0",
        taxRate: l.taxRate,
      }));
      const body = {
        companyId,
        warehouseId,
        clientId: clientId || null,
        documentType: "POS_TICKET",
        items,
        payments: [{ method: payment, amount: grandTotal }],
      };
      const sale = await apiFetchJson<{ id: string }>("/api/v1/sales", {
        method: "POST",
        accessToken: token,
        body: JSON.stringify(body),
      });
      await apiFetchJson(`/api/v1/sales/${sale.id}/validate`, {
        method: "POST",
        accessToken: token,
        body: JSON.stringify({ companyId }),
      });
      const detail = await apiFetchJson<SaleDetail>(`/api/v1/sales/${sale.id}`, { accessToken: token });
      printPosTicket80mm(saleTicketPrintPayload(detail, company));
      setLastTicket(detail);
      setCart([]);
      toast.success("Vente enregistrée — ticket envoyé à l’impression", {
        description: "Si rien ne sort, vérifiez l’imprimante (papier, marche/arrêt).",
        duration: 6500,
        id: "pos-sale-ok",
      });
    } catch (e) {
      toast.error("Impossible d’enregistrer la vente", {
        description: e instanceof Error ? e.message : "Vérifiez la connexion ou appelez le gérant.",
        duration: 9000,
        id: "pos-sale-err",
      });
    } finally {
      setSubmitting(false);
    }
  };

  if (bootErr) {
    return (
      <div className="text-destructive p-6 text-center text-base">
        <p className="font-medium">La caisse ne peut pas démarrer</p>
        <p className="text-destructive/90 mt-1 text-sm">{bootErr}</p>
      </div>
    );
  }
  if (bootLoading || !companyId) {
    return <p className="text-muted-foreground p-6 text-center text-base">Ouverture de la caisse…</p>;
  }

  const payClass = (active: boolean) =>
    cn(
      "flex h-12 touch-manipulation items-center justify-center gap-2 rounded-lg border-2 text-sm font-extrabold shadow-sm sm:h-[3.25rem] sm:text-base",
      active
        ? "border-amber-300 bg-amber-400 text-zinc-950 shadow-md ring-2 ring-amber-300/80 ring-offset-1 ring-offset-zinc-950"
        : "border-zinc-600 bg-zinc-800 text-zinc-100 hover:bg-zinc-700",
    );

  return (
    <div className="bg-muted/30 flex h-full min-h-0 min-w-0 flex-1 flex-col overflow-hidden lg:flex-row">
      {/* Colonne articles */}
      <div className="flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden border-b lg:border-b-0 lg:border-r">
        <div className="bg-background/95 flex shrink-0 flex-wrap items-stretch gap-1.5 border-b p-1.5 sm:gap-2 sm:p-2">
          <Button
            type="button"
            variant="secondary"
            size="default"
            className="h-9 min-w-0 flex-1 touch-manipulation gap-2 px-2 text-xs font-semibold sm:h-10 sm:min-w-[8.5rem] sm:flex-none sm:text-sm"
            onClick={holdSale}
          >
            <Pause className={POS_ICON} aria-hidden />
            Mettre en attente
          </Button>
          <Button
            type="button"
            variant={heldPanelOpen ? "secondary" : "outline"}
            size="default"
            className="h-9 min-w-0 flex-1 touch-manipulation gap-2 px-2 text-xs font-semibold sm:h-10 sm:min-w-[8.5rem] sm:flex-none sm:text-sm"
            onClick={openHeldPanel}
          >
            <ListRestart className={POS_ICON} aria-hidden />
            {heldPanelOpen ? "Fermer les pauses" : "Reprendre"}
          </Button>
          <Button
            type="button"
            variant="outline"
            size="default"
            className="text-destructive hover:text-destructive h-9 min-w-0 flex-1 touch-manipulation gap-2 px-2 text-xs sm:h-10 sm:min-w-[8.5rem] sm:flex-none sm:text-sm"
            disabled={!cart.length}
            onClick={() => setClearOpen(true)}
          >
            <XCircle className={POS_ICON} aria-hidden />
            Annuler
          </Button>
        </div>

        {heldPanelOpen ? (
          <div className="bg-muted/80 max-h-[32dvh] shrink-0 overflow-y-auto border-b px-2 py-2 sm:max-h-[30dvh] sm:px-3 sm:py-2.5">
            <div className="mb-1.5 flex items-center justify-between gap-2">
              <p className="text-sm font-bold sm:text-base">Ventes en attente</p>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                className="h-8 shrink-0 touch-manipulation px-2 text-xs"
                onClick={() => setHeldPanelOpen(false)}
              >
                Fermer
              </Button>
            </div>
            {!heldList.length ? (
              <p className="text-muted-foreground text-xs sm:text-sm">
                Aucune vente en attente. Utilisez « Mettre en attente » pour garder un ticket de côté.
              </p>
            ) : (
              <ul className="space-y-1.5">
                {heldList.map((h) => (
                  <li
                    key={h.id}
                    className="bg-card flex flex-col gap-1.5 rounded-lg border p-2 sm:flex-row sm:items-center sm:justify-between sm:p-2.5"
                  >
                    <div>
                      <div className="text-sm font-semibold">{h.label}</div>
                      <div className="text-muted-foreground text-xs tabular-nums">
                        {h.lines.length} article(s) · {new Date(h.savedAt).toLocaleString("fr-FR")}
                      </div>
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      <Button
                        type="button"
                        size="sm"
                        className="h-8 touch-manipulation gap-2 px-2 text-xs"
                        onClick={() => resumeHeld(h)}
                      >
                        <ListRestart className="size-3.5 shrink-0" aria-hidden />
                        Remettre sur la caisse
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        variant="destructive"
                        className="h-8 touch-manipulation gap-2 px-2 text-xs"
                        onClick={() => {
                          setHeldPanelOpen(false);
                          setHeldDeleteTarget(h);
                        }}
                      >
                        <Trash2 className="size-3.5 shrink-0" aria-hidden />
                        Supprimer
                      </Button>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>
        ) : null}

        <div className="bg-card shrink-0 border-b px-2 py-2 sm:px-3 sm:py-2.5">
          <div className="mb-1 flex items-center gap-1.5 text-sm font-semibold sm:text-[15px]">
            <ScanLine className="text-primary size-4 shrink-0" aria-hidden />
            Code-barres ou recherche
          </div>
          <Label htmlFor="pos-search" className="sr-only">
            Code-barres ou nom de produit
          </Label>
          <div className="flex flex-wrap items-end gap-2">
            <Input
              ref={searchRef}
              id="pos-search"
              className="border-input h-10 min-w-[12rem] flex-1 rounded-lg text-sm shadow-inner sm:h-11 sm:text-base"
              placeholder="Scanner, code ou nom…"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  void resolveBarcodeOrSearch();
                }
              }}
              autoComplete="off"
            />
            {productsLoading ? (
              <span className="text-muted-foreground pb-1.5 text-xs whitespace-nowrap">Chargement…</span>
            ) : null}
          </div>
          <p className="text-muted-foreground mt-1 text-[11px] leading-tight sm:text-xs">
            Entrée : ajouter le premier résultat · toucher un produit : ajouter aussi
          </p>
        </div>

        <div className="bg-muted/40 shrink-0 border-b px-1.5 py-1.5 sm:px-2">
          <div className="text-muted-foreground mb-1 px-0.5 text-[10px] font-medium tracking-wide uppercase sm:text-xs">
            Rayons
          </div>
          <ScrollArea className="w-full whitespace-nowrap pb-0.5">
            <div className="flex w-max gap-1.5 pr-2">
              <Button
                type="button"
                size="sm"
                variant={categoryId === "all" ? "default" : "secondary"}
                className="h-8 shrink-0 touch-manipulation gap-1.5 rounded-full px-3 text-xs sm:h-9 sm:px-3.5 sm:text-sm"
                onClick={() => setCategoryId("all")}
              >
                <LayoutGrid className="size-3.5 shrink-0 sm:size-4" aria-hidden />
                Tous
              </Button>
              {categories.map((c) => (
                <Button
                  key={c.id}
                  type="button"
                  size="sm"
                  variant={categoryId === c.id ? "default" : "secondary"}
                  className="h-8 max-w-[160px] shrink-0 touch-manipulation gap-1.5 truncate rounded-full px-3 text-xs sm:h-9 sm:max-w-[200px] sm:px-3.5 sm:text-sm"
                  onClick={() => setCategoryId(c.id)}
                  title={c.name}
                >
                  <Tag className="size-3.5 shrink-0 opacity-80 sm:size-4" aria-hidden />
                  {c.name}
                </Button>
              ))}
            </div>
          </ScrollArea>
        </div>

        <div className="flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden">
          <div className="text-muted-foreground shrink-0 px-2 py-1 text-[10px] font-medium tracking-wide uppercase sm:px-3 sm:text-xs">
            Produits — toucher pour ajouter
          </div>
          <ScrollArea className="min-h-0 min-w-0 flex-1">
            <div className="grid grid-cols-2 gap-1.5 p-1.5 sm:grid-cols-3 sm:gap-2 md:grid-cols-4 lg:grid-cols-4 xl:grid-cols-5 2xl:grid-cols-6">
              {filteredGrid.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => addProduct(p)}
                  className="border-border bg-card hover:border-primary/40 flex min-h-[76px] flex-col justify-between rounded-lg border p-2 text-left shadow-sm transition-colors select-none touch-manipulation sm:min-h-[84px] sm:p-2.5"
                >
                  <span className="line-clamp-2 text-[13px] font-semibold leading-snug sm:text-sm">{p.name}</span>
                  <div className="mt-1 flex items-end justify-between gap-1.5">
                    <span className="text-muted-foreground text-[10px] font-bold uppercase tracking-wide">Prix</span>
                    <div className="text-right">
                      <span className="text-primary block text-base font-black tabular-nums sm:text-lg">
                        {p.defaultSalePrice.toString()}
                      </span>
                      <MadDh className="text-muted-foreground mt-0 block" />
                    </div>
                  </div>
                </button>
              ))}
            </div>
            {!filteredGrid.length ? (
              <p className="text-muted-foreground p-8 text-center text-base">Aucun article dans ce rayon.</p>
            ) : null}
          </ScrollArea>
        </div>
      </div>

      {/* Colonne ticket / paiement — bloc bas collant pour total & encaissement toujours sous la main */}
      <aside className="bg-card flex min-h-0 min-w-0 w-full flex-1 flex-col overflow-hidden border-t text-sm lg:max-h-full lg:w-[min(100%,26rem)] lg:max-w-[30rem] lg:flex-none lg:shrink-0 lg:border-l lg:border-t-0">
        <div
          className={cn(
            "grid shrink-0 gap-2 border-b p-2 sm:p-2.5",
            isMultiWarehouses ? "sm:grid-cols-2" : "sm:grid-cols-1",
          )}
        >
          <ErpSearchableSelect
            label="Client"
            className="[&_button]:h-9 [&_button]:text-xs sm:[&_button]:h-10 sm:[&_button]:text-sm"
            options={clientOptions}
            value={clientId || null}
            onChange={(v) => setClientId(v ?? "")}
            placeholder="Choisir un client"
            searchPlaceholder="Code ou nom…"
            emptyText="Aucun client."
          />
          {isMultiWarehouses ? (
            <ErpSearchableSelect
              label="Dépôt (stock)"
              className="[&_button]:h-9 [&_button]:text-xs sm:[&_button]:h-10 sm:[&_button]:text-sm"
              options={warehouseOptions}
              value={warehouseId || null}
              onChange={(v) => setWarehouseId(v ?? "")}
              placeholder="Choisir un dépôt"
              searchPlaceholder="Code ou nom du dépôt…"
              emptyText="Aucun dépôt."
            />
          ) : null}
        </div>

        <div className="bg-muted/25 flex shrink-0 flex-wrap items-center gap-1.5 border-b px-2 py-1.5 sm:px-2.5">
          <ShoppingBag className="text-primary size-4 shrink-0" aria-hidden />
          <span className="text-sm font-bold sm:text-[15px]">Ticket</span>
          <span className="text-muted-foreground ml-auto text-xs font-medium tabular-nums">
            {cart.length} article(s)
          </span>
          {lastTicket ? (
            <div className="flex w-full basis-full gap-1 sm:basis-auto sm:justify-end">
              <Button
                type="button"
                size="sm"
                variant="outline"
                className="h-8 flex-1 touch-manipulation gap-1.5 px-2 text-xs sm:h-8 sm:flex-none"
                onClick={() => printPosTicket80mm(saleTicketPrintPayload(lastTicket, company))}
              >
                <PrinterIcon className="size-3.5 shrink-0" aria-hidden />
                Imprimer
              </Button>
              <ErpPdfDownloadButton
                className="h-8 min-h-8 flex-1 touch-manipulation sm:size-8 sm:flex-none"
                disabled={!erpPdfDownloadEnabled}
                title={
                  erpPdfDownloadEnabled
                    ? undefined
                    : "Téléchargement PDF désactivé — activez-le dans Paramètres (icône engrenage)."
                }
                onClick={() =>
                  void downloadSaleDocumentPdf(lastTicket, lastTicket.id).catch((e) =>
                    toast.error(t("pdfErrorTitle"), {
                      description: e instanceof Error ? e.message : t("errorGeneric"),
                    }),
                  )
                }
              />
              <ErpWhatsAppButton
                href={lastTicketWaHref}
                showWhenUnavailable
                className="h-8 flex-1 touch-manipulation sm:flex-none"
              />
            </div>
          ) : null}
        </div>

        <ScrollArea className="min-h-[140px] flex-1 lg:min-h-[180px]">
          {cart.length === 0 ? (
            <div className="flex flex-col items-center justify-center gap-2 px-3 py-6 text-center sm:py-8">
              <ShoppingBag className="text-muted-foreground/35 size-14 sm:size-16" strokeWidth={1.15} />
              <p className="text-base font-bold tracking-tight sm:text-lg">Ticket vide</p>
              <ol className="text-muted-foreground max-w-md list-decimal space-y-1 pl-4 text-left text-xs leading-relaxed sm:text-sm">
                <li>Touchez un produit ou validez la recherche (Entrée).</li>
                <li>Ajustez les quantités sur chaque ligne.</li>
                <li>Espèces, carte ou crédit en bas.</li>
                <li>
                  <span className="text-foreground font-semibold">Valider et imprimer</span> pour encaisser.
                </li>
              </ol>
            </div>
          ) : (
            <ul className="divide-y divide-border/80">
              {cart.map((line) => (
                <li
                  key={line.key}
                  className={cn(
                    "flex flex-col gap-2 px-2 py-2.5 transition-colors sm:flex-row sm:items-center sm:justify-between sm:px-2.5 sm:py-3",
                    highlightLineKey === line.key
                      ? "bg-primary/12 ring-primary/35 ring-2 ring-inset"
                      : "hover:bg-muted/40",
                  )}
                >
                  <div className="min-w-0 flex-1 pr-1">
                    <div className="text-sm font-bold leading-snug sm:text-base">{line.name}</div>
                    <div className="text-muted-foreground mt-0.5 font-mono text-[11px] sm:text-xs">Réf. {line.sku}</div>
                  </div>
                  <div className="flex flex-wrap items-center justify-end gap-1.5 sm:gap-2">
                    <div className="flex items-center gap-1">
                      <Button
                        type="button"
                        size="icon"
                        variant="outline"
                        className="size-10 shrink-0 touch-manipulation sm:size-11"
                        aria-label="Diminuer la quantité"
                        onClick={() => bumpQty(line.key, -1)}
                      >
                        <Minus className="size-5" />
                      </Button>
                      <div className="flex flex-col items-center">
                        <span className="text-muted-foreground mb-0.5 text-[10px] font-bold uppercase tracking-wide">
                          Qté
                        </span>
                        <Input
                          className="h-10 w-[3.75rem] border-2 text-center text-base font-black tabular-nums sm:h-11 sm:w-[4rem] sm:text-lg"
                          value={line.quantity}
                          inputMode="decimal"
                          onChange={(e) => setQty(line.key, e.target.value)}
                        />
                      </div>
                      <Button
                        type="button"
                        size="icon"
                        variant="outline"
                        className="size-10 shrink-0 touch-manipulation sm:size-11"
                        aria-label="Augmenter la quantité"
                        onClick={() => bumpQty(line.key, 1)}
                      >
                        <Plus className="size-5" />
                      </Button>
                    </div>
                    <Button
                      type="button"
                      size="icon"
                      variant="outline"
                      className="text-destructive hover:text-destructive size-10 touch-manipulation sm:size-11"
                      aria-label="Retirer du ticket"
                      onClick={() => removeLine(line.key)}
                    >
                      <Trash2 className="size-4" />
                    </Button>
                    <div className="flex w-full min-w-[5.5rem] flex-col items-end gap-0 sm:w-auto">
                      <span className="text-base font-black tabular-nums sm:text-lg">
                        {estimateLineGrandTotal({
                          quantity: line.quantity,
                          unitPrice: line.unitPrice,
                          discount: "0",
                          taxRatePercent: line.taxRate,
                        })}
                      </span>
                      <MadDh />
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </ScrollArea>

        <div className="sticky bottom-0 z-20 shrink-0 border-t-4 border-amber-400 bg-zinc-950 px-2 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] shadow-[0_-8px_28px_rgba(0,0,0,0.35)] sm:px-3 sm:pt-3.5">
          <div className="space-y-0.5 text-center">
            <p className="text-zinc-400 text-[10px] font-bold tracking-[0.18em] uppercase sm:text-xs">Total à payer</p>
            <p className="text-[clamp(1.85rem,9vw,3.75rem)] font-black leading-none tracking-tighter text-white tabular-nums sm:text-[clamp(2.1rem,7vw,3.85rem)]">
              {grandTotal}
            </p>
            <p className="text-zinc-400 pt-0.5 text-xs font-semibold sm:text-sm">
              MAD <span className="text-zinc-500">· dirhams (DH)</span>
            </p>
          </div>

          <div className="mt-3">
            <p className="text-zinc-500 mb-1.5 text-center text-[10px] font-bold uppercase tracking-wide sm:text-[11px]">
              Mode de paiement
            </p>
            <div className="grid grid-cols-3 gap-1.5 sm:gap-2">
              <button type="button" className={payClass(payment === "CASH")} onClick={() => setPayment("CASH")}>
                <Banknote className={POS_ICON} aria-hidden />
                Espèces
              </button>
              <button type="button" className={payClass(payment === "CARD")} onClick={() => setPayment("CARD")}>
                <CreditCard className={POS_ICON} aria-hidden />
                Carte
              </button>
              <button type="button" className={payClass(payment === "CREDIT")} onClick={() => setPayment("CREDIT")}>
                <FileText className={POS_ICON} aria-hidden />
                Crédit
              </button>
            </div>
          </div>

          <Button
            type="button"
            size="lg"
            className="mt-3 h-12 w-full touch-manipulation gap-2 rounded-xl border-2 border-emerald-400/80 bg-emerald-500 text-base font-black text-white shadow-md hover:bg-emerald-600 disabled:border-zinc-600 disabled:bg-zinc-700 disabled:text-zinc-400 sm:h-[3.35rem] sm:text-lg"
            disabled={submitting || !cart.length}
            onClick={() => void validateSale()}
          >
            <PrinterIcon className="size-5 shrink-0" aria-hidden />
            {submitting ? "Enregistrement…" : "Valider et imprimer"}
          </Button>
        </div>
      </aside>

      <AlertDialog open={clearOpen} onOpenChange={setClearOpen}>
        <AlertDialogContent className="max-w-md">
          <AlertDialogHeader>
            <AlertDialogTitle>Annuler tout le ticket ?</AlertDialogTitle>
            <AlertDialogDescription>
              Tous les articles seront retirés. Cette action ne supprime pas une vente déjà validée.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Non, continuer</AlertDialogCancel>
            <AlertDialogAction
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              onClick={() => {
                setCart([]);
                setClearOpen(false);
                toast.success("Ticket annulé", { description: "Vous pouvez recommencer une nouvelle vente." });
              }}
            >
              Oui, vider le ticket
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <AlertDialog open={!!heldDeleteTarget} onOpenChange={(o) => !o && setHeldDeleteTarget(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Supprimer cette attente ?</AlertDialogTitle>
            <AlertDialogDescription>
              Les articles enregistrés seront effacés. Cette action est définitive.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Retour</AlertDialogCancel>
            <AlertDialogAction className="bg-destructive text-destructive-foreground" onClick={confirmDeleteHeld}>
              Supprimer
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
