"use client";

import type { ChangeEvent, DragEvent, KeyboardEvent } from "react";
import { useCallback, useId, useRef, useState } from "react";

import { ImagePlus, Loader2, Trash2 } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { getApiUrl, resolveMediaUrl } from "@/lib/api";
import { cn } from "@/lib/utils";

export type ImageUploadScope = "products" | "categories" | "payment-proofs";

const ACCEPT = "image/jpeg,image/png,image/webp,image/gif";

function uploadedImageFilename(url: string): string | null {
  const trimmed = url.trim();
  if (!trimmed) {
    return null;
  }
  try {
    const path = /^https?:\/\//i.test(trimmed) ? new URL(trimmed).pathname : trimmed;
    const seg = path.split("/").filter(Boolean).pop();
    return seg || null;
  } catch {
    const seg = trimmed.split("/").filter(Boolean).pop();
    return seg ?? null;
  }
}

export function ImageUploadDropzone({
  label = "Image",
  scope,
  value,
  onChange,
  accessToken,
  disabled,
}: {
  readonly label?: string;
  readonly scope: ImageUploadScope;
  readonly value: string | null;
  readonly onChange: (url: string | null) => void;
  readonly accessToken: string | null;
  readonly disabled?: boolean;
}) {
  const inputId = useId();
  const inputRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [dragOver, setDragOver] = useState(false);

  const upload = useCallback(
    async (file: File) => {
      if (!accessToken || disabled) {
        return;
      }
      if (!file.type.startsWith("image/")) {
        return;
      }
      setBusy(true);
      try {
        const fd = new FormData();
        fd.append("file", file);
        const res = await fetch(getApiUrl(`/api/v1/media/upload?scope=${scope}`), {
          method: "POST",
          headers: { Authorization: `Bearer ${accessToken}` },
          body: fd,
        });
        const text = await res.text();
        let data: unknown = null;
        if (text) {
          try {
            data = JSON.parse(text) as unknown;
          } catch {
            data = text;
          }
        }
        if (!res.ok) {
          const msg =
            typeof data === "object" && data !== null && "message" in data
              ? String((data as { message: unknown }).message)
              : `HTTP ${res.status}`;
          throw new Error(msg);
        }
        const url =
          typeof data === "object" && data !== null && "imageUrl" in data
            ? String((data as { imageUrl: unknown }).imageUrl)
            : "";
        if (!url) {
          throw new Error("Réponse invalide");
        }
        onChange(url);
      } catch (e) {
        toast.error("Envoi d’image", { description: e instanceof Error ? e.message : "Erreur" });
      } finally {
        setBusy(false);
      }
    },
    [accessToken, disabled, onChange, scope],
  );

  const onPick = useCallback(
    async (e: ChangeEvent<HTMLInputElement>) => {
      const f = e.target.files?.[0];
      e.target.value = "";
      if (f) {
        await upload(f);
      }
    },
    [upload],
  );

  const onDrop = useCallback(
    async (e: DragEvent) => {
      e.preventDefault();
      setDragOver(false);
      if (disabled || busy) {
        return;
      }
      const f = Array.from(e.dataTransfer.files).find((x) => x.type.startsWith("image/"));
      if (f) {
        await upload(f);
      }
    },
    [disabled, busy, upload],
  );

  const preview = resolveMediaUrl(value);

  const onKeyDownZone = (e: KeyboardEvent) => {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      inputRef.current?.click();
    }
  };

  return (
    <div className="grid gap-1">
      {label ? <Label htmlFor={inputId}>{label}</Label> : null}
      <input
        ref={inputRef}
        id={inputId}
        type="file"
        accept={ACCEPT}
        className="sr-only"
        disabled={disabled || busy || !accessToken}
        onChange={(e) => void onPick(e)}
      />
      <div
        role="button"
        tabIndex={0}
        onKeyDown={onKeyDownZone}
        className={cn(
          "relative flex min-h-[120px] cursor-pointer flex-col items-center justify-center gap-2 rounded-lg border border-dashed px-3 py-4 text-center text-sm transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring",
          dragOver && "border-primary bg-primary/5",
          (disabled || busy || !accessToken) && "pointer-events-none opacity-60",
        )}
        onDragOver={(e) => {
          e.preventDefault();
          setDragOver(true);
        }}
        onDragLeave={() => setDragOver(false)}
        onDrop={(e) => void onDrop(e)}
        onClick={() => inputRef.current?.click()}
      >
        {busy ? (
          <Loader2 className="size-8 animate-spin text-muted-foreground" aria-hidden />
        ) : preview ? (
          <>
            <img src={preview} alt="" className="max-h-24 max-w-full rounded-md object-contain" />
            {value ? (
              <span
                className="text-muted-foreground max-w-full truncate px-1 font-mono text-xs"
                title={uploadedImageFilename(value) ?? undefined}
              >
                {uploadedImageFilename(value) ?? "Fichier joint"}
              </span>
            ) : null}
            <span className="text-muted-foreground text-xs">Cliquer ou glisser pour remplacer</span>
          </>
        ) : (
          <>
            <ImagePlus className="size-8 text-muted-foreground" aria-hidden />
            <span className="text-muted-foreground">Glisser-déposer une image ou cliquer pour parcourir</span>
            <span className="text-muted-foreground text-xs">JPEG, PNG, WebP, GIF — max 5 Mo</span>
          </>
        )}
      </div>
      {value ? (
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="self-start gap-1"
          disabled={disabled || busy}
          onClick={(e) => {
            e.stopPropagation();
            onChange(null);
          }}
        >
          <Trash2 className="size-3.5" aria-hidden />
          Retirer l’image
        </Button>
      ) : null}
    </div>
  );
}
