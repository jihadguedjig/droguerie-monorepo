"use client";

import { useEffect, useMemo, useState } from "react";

import { Check, ChevronsUpDown } from "lucide-react";

import { Button } from "@/components/ui/button";
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command";
import { Label } from "@/components/ui/label";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { cn } from "@/lib/utils";

export type ErpSearchableOption = {
  value: string;
  label: string;
  keywords?: string[];
};

type ErpSearchableSelectProps = {
  readonly label?: string;
  readonly options: ErpSearchableOption[];
  readonly value: string | null;
  readonly onChange: (value: string | null) => void;
  readonly placeholder?: string;
  readonly searchPlaceholder?: string;
  readonly emptyText?: string;
  readonly clearLabel?: string;
  readonly allowClear?: boolean;
  readonly disabled?: boolean;
  readonly className?: string;
  readonly loading?: boolean;
};

export function ErpSearchableSelect({
  label,
  options,
  value,
  onChange,
  placeholder = "Choisir…",
  searchPlaceholder = "Rechercher…",
  emptyText = "Aucun résultat.",
  clearLabel = "— Tous —",
  allowClear = false,
  disabled,
  className,
  loading,
}: ErpSearchableSelectProps) {
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  const selected = useMemo(() => options.find((o) => o.value === value) ?? null, [options, value]);

  useEffect(() => {
    if (!open) {
      setQ("");
    }
  }, [open]);

  const filtered = useMemo(() => {
    const s = q.trim().toLowerCase();
    if (!s) {
      return options;
    }
    return options.filter((o) => {
      if (o.label.toLowerCase().includes(s)) {
        return true;
      }
      return o.keywords?.some((k) => k.toLowerCase().includes(s)) ?? false;
    });
  }, [options, q]);

  return (
    <div className={cn("grid gap-1.5", className)}>
      {label ? <Label className="text-xs font-medium">{label}</Label> : null}
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger asChild>
          <Button
            type="button"
            variant="outline"
            role="combobox"
            aria-expanded={open}
            disabled={disabled || loading}
            className="h-9 w-full justify-between font-normal"
          >
            <span className="truncate text-left">{loading ? "Chargement…" : (selected?.label ?? placeholder)}</span>
            <ChevronsUpDown className="ml-2 size-4 shrink-0 opacity-50" aria-hidden />
          </Button>
        </PopoverTrigger>
        <PopoverContent className="w-[var(--radix-popover-trigger-width)] p-0" align="start">
          <Command shouldFilter={false}>
            <CommandInput placeholder={searchPlaceholder} value={q} onValueChange={setQ} />
            <CommandList>
              <CommandEmpty>{emptyText}</CommandEmpty>
              <CommandGroup>
                {allowClear ? (
                  <CommandItem
                    value="__clear__"
                    onSelect={() => {
                      onChange(null);
                      setOpen(false);
                    }}
                  >
                    {clearLabel}
                  </CommandItem>
                ) : null}
                {filtered.map((o) => (
                  <CommandItem
                    key={o.value}
                    value={o.value}
                    keywords={o.keywords ?? [o.label]}
                    onSelect={() => {
                      onChange(o.value);
                      setOpen(false);
                    }}
                  >
                    <Check className={cn("mr-2 size-4", value === o.value ? "opacity-100" : "opacity-0")} aria-hidden />
                    {o.label}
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
