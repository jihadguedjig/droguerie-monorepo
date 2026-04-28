"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import {
  Banknote,
  FileText,
  Package,
  Search,
  ShoppingCart,
  Tag,
  Ticket,
  Truck,
  Users,
} from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import {
  Command,
  CommandDialog,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command";
import { useBootstrapCompanyId } from "@/hooks/use-bootstrap-company";
import { apiFetchJson } from "@/lib/api";
import { useAuthStore } from "@/stores/auth-store";

type SearchHit = {
  type: string;
  id: string;
  title: string;
  subtitle: string | null;
  href: string;
};

const TYPE_LABEL: Record<string, string> = {
  PRODUCT: "Produit",
  CLIENT: "Client",
  SUPPLIER: "Fournisseur",
  SALE: "Vente",
  PURCHASE: "Achat",
  CHEQUE: "Chèque",
  CATEGORY: "Catégorie",
};

function hitIcon(type: string) {
  switch (type) {
    case "PRODUCT":
      return Package;
    case "CLIENT":
      return Users;
    case "SUPPLIER":
      return Truck;
    case "SALE":
      return Ticket;
    case "PURCHASE":
      return ShoppingCart;
    case "CHEQUE":
      return Banknote;
    case "CATEGORY":
      return Tag;
    default:
      return FileText;
  }
}

export function SearchDialog() {
  const router = useRouter();
  const token = useAuthStore((s) => s.token);
  const { companyId } = useBootstrapCompanyId();
  const [open, setOpen] = React.useState(false);
  const [query, setQuery] = React.useState("");
  const [debounced, setDebounced] = React.useState("");
  const [hits, setHits] = React.useState<SearchHit[]>([]);
  const [loading, setLoading] = React.useState(false);

  React.useEffect(() => {
    const t = setTimeout(() => setDebounced(query.trim()), 280);
    return () => clearTimeout(t);
  }, [query]);

  React.useEffect(() => {
    if (!open || !token) {
      return;
    }
    if (debounced.length < 2) {
      setHits([]);
      return;
    }
    let cancelled = false;
    setLoading(true);
    const q = new URLSearchParams();
    q.set("q", debounced);
    if (companyId) {
      q.set("companyId", companyId);
    }
    void apiFetchJson<{ hits: SearchHit[] }>(`/api/v1/meta/search?${q.toString()}`, { accessToken: token })
      .then((res) => {
        if (!cancelled) {
          setHits(res.hits ?? []);
        }
      })
      .catch((e) => {
        if (!cancelled) {
          toast.error("Recherche", { description: e instanceof Error ? e.message : "Erreur" });
          setHits([]);
        }
      })
      .finally(() => {
        if (!cancelled) {
          setLoading(false);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [open, token, debounced, companyId]);

  React.useEffect(() => {
    const down = (e: KeyboardEvent) => {
      if (e.key === "j" && (e.metaKey || e.ctrlKey)) {
        e.preventDefault();
        setOpen((v) => !v);
      }
      if (e.key === "k" && (e.metaKey || e.ctrlKey)) {
        e.preventDefault();
        setOpen(true);
      }
    };
    document.addEventListener("keydown", down);
    return () => document.removeEventListener("keydown", down);
  }, []);

  const grouped = React.useMemo(() => {
    const m = new Map<string, SearchHit[]>();
    for (const h of hits) {
      const label = TYPE_LABEL[h.type] ?? h.type;
      const arr = m.get(label) ?? [];
      arr.push(h);
      m.set(label, arr);
    }
    return [...m.entries()];
  }, [hits]);

  return (
    <>
      <Button
        onClick={() => setOpen(true)}
        variant="link"
        className="px-0! font-normal text-muted-foreground hover:no-underline"
      >
        <Search data-icon="inline-start" />
        Recherche
        <kbd className="pointer-events-none ml-1 inline-flex h-5 select-none items-center gap-1 rounded border bg-muted px-1.5 font-medium text-[10px]">
          <span className="text-xs">Ctrl</span>
          <span className="text-xs">K</span>
        </kbd>
      </Button>
      <CommandDialog open={open} onOpenChange={setOpen} title="Recherche globale" description="Produits, clients, ventes, achats…">
        <Command shouldFilter={false}>
          <CommandInput
            placeholder="Au moins 2 caractères (SKU, nom, n° document…)"
            value={query}
            onValueChange={setQuery}
          />
          <CommandList>
            <CommandEmpty>{loading ? "Recherche…" : debounced.length < 2 ? "Saisissez 2 caractères minimum." : "Aucun résultat."}</CommandEmpty>
            {grouped.map(([groupLabel, items]) => (
              <CommandGroup key={groupLabel} heading={groupLabel}>
                {items.map((item) => {
                  const Icon = hitIcon(item.type);
                  return (
                    <CommandItem
                      key={`${item.type}-${item.id}`}
                      value={`${item.type}-${item.id}-${item.title}`}
                      onSelect={() => {
                        setOpen(false);
                        router.push(item.href);
                      }}
                    >
                      <Icon className="size-4 shrink-0 opacity-70" />
                      <div className="flex min-w-0 flex-col">
                        <span className="truncate">{item.title}</span>
                        {item.subtitle ? (
                          <span className="truncate text-muted-foreground text-xs">{item.subtitle}</span>
                        ) : null}
                      </div>
                    </CommandItem>
                  );
                })}
              </CommandGroup>
            ))}
          </CommandList>
        </Command>
      </CommandDialog>
    </>
  );
}
