const trimSlash = (s: string) => s.replace(/\/+$/, "");

export function getApiBase(): string {
  const raw = process.env.NEXT_PUBLIC_API_URL?.trim() ?? "";
  return trimSlash(raw);
}

export function getApiUrl(path: string): string {
  const base = getApiBase();
  const p = path.startsWith("/") ? path : `/${path}`;
  if (!base) {
    return p;
  }
  return `${base}${p}`;
}

/** Absolute URL for product/category images (uploaded paths or legacy https). */
export function resolveMediaUrl(imageUrl: string | null | undefined): string {
  const t = imageUrl?.trim() ?? "";
  if (!t) {
    return "";
  }
  if (/^https?:\/\//i.test(t)) {
    return t;
  }
  if (t.startsWith("/api/")) {
    return getApiUrl(t);
  }
  return t;
}

export async function apiFetchJson<T>(
  path: string,
  init: RequestInit & { accessToken?: string | null } = {},
): Promise<T> {
  const { accessToken, headers: hdr, ...rest } = init;
  const headers = new Headers(hdr);
  if (!headers.has("Content-Type") && rest.body && !(rest.body instanceof FormData)) {
    headers.set("Content-Type", "application/json");
  }
  if (accessToken) {
    headers.set("Authorization", `Bearer ${accessToken}`);
  }
  const url = getApiUrl(path);
  let res: Response;
  try {
    res = await fetch(url, { ...rest, headers, cache: "no-store" });
  } catch (e) {
    const base = getApiBase();
    if (e instanceof TypeError && (e.message === "Failed to fetch" || e.message.includes("fetch"))) {
      throw new Error(
        base
          ? `API injoignable (${base}). Lancez le backend sur ce port (ex. à la racine : pnpm dev:api ou pnpm start).`
          : "NEXT_PUBLIC_API_URL manquant dans apps/frontend/.env.local",
      );
    }
    throw new Error(e instanceof Error ? e.message : "Erreur réseau");
  }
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
  return data as T;
}
