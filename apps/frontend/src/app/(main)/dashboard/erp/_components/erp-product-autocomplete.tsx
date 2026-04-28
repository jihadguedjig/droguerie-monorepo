"use client";

import { useEffect, useState } from "react";
import { ChevronsUpDownIcon } from "lucide-react";

import { Button } from "@/components/ui/button";
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { cn } from "@/lib/utils";
import { getApiUrl } from "@/lib/api";

export type ErpProductHit = {
  id: string;
  sku: string;
  name: string;
  defaultSalePrice: { toString: () => string };
  taxRate: { toString: () => string };
};

type ErpProductAutocompleteProps = {
  readonly value: ErpProductHit | null;
  readonly onChange: (product: ErpProductHit | null) => void;
  readonly label?: string;
  readonly disabled?: boolean;
  readonly className?: string;
};

export function ErpProductAutocomplete({
  value,
  onChange,
  label = "Produit",
  disabled = false,
  className,
}: ErpProductAutocompleteProps) {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState("");
  const [hits, setHits] = useState<ErpProductHit[]>([]);

  useEffect(() => {
    const term = search.trim();
    if (term.length < 2) {
      setHits([]);
      return;
    }
    const t = setTimeout(() => {
      void (async () => {
        try {
          const res = await fetch(getApiUrl(`/api/v1/products/search?q=${encodeURIComponent(term)}`), {
            cache: "no-store",
          });
          const body = (await res.json()) as { items?: ErpProductHit[] };
          setHits(body.items ?? []);
        } catch {
          setHits([]);
        }
      })();
    }, 280);
    return () => clearTimeout(t);
  }, [search]);

  return (
    <div className={cn("grid gap-1.5", className)}>
      {label ? <span className="text-sm font-medium leading-none">{label}</span> : null}
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger asChild>
          <Button
            type="button"
            variant="outline"
            role="combobox"
            aria-expanded={open}
            disabled={disabled}
            className="h-9 w-full justify-between font-normal"
          >
            <span className="truncate text-left">
              {value ? `${value.sku} — ${value.name}` : "Rechercher (2+ caractères)…"}
            </span>
            <ChevronsUpDownIcon className="ml-2 size-4 shrink-0 opacity-50" />
          </Button>
        </PopoverTrigger>
        <PopoverContent className="w-[min(100vw-2rem,28rem)] p-0" align="start">
          <Command shouldFilter={false}>
            <CommandInput placeholder="SKU, nom, code-barres…" value={search} onValueChange={setSearch} />
            <CommandList>
              <CommandEmpty>{search.trim().length < 2 ? "Tapez au moins 2 caractères." : "Aucun résultat."}</CommandEmpty>
              <CommandGroup>
                {hits.map((h) => (
                  <CommandItem
                    key={h.id}
                    value={h.id}
                    keywords={[h.sku, h.name]}
                    onSelect={() => {
                      onChange(h);
                      setOpen(false);
                      setSearch("");
                    }}
                  >
                    <span className="font-mono text-xs">{h.sku}</span>
                    <span className="truncate">{h.name}</span>
                  </CommandItem>
                ))}
              </CommandGroup>
            </CommandList>
          </Command>
        </PopoverContent>
      </Popover>
    </div>
  );
}
