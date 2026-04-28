import { resolveMediaUrl } from "@/lib/api";

type Money = { toString: () => string };

export type SalePrintPayload = {
  documentType: string;
  documentNumber: string | null;
  status: string;
  issuedAt: string;
  grandTotal: Money;
  subtotal?: Money;
  taxTotal?: Money;
  client: { code: string; name: string } | null;
  warehouse: { code: string; name: string };
  items: Array<{
    quantity: Money;
    unitPrice: Money;
    lineTotal: Money;
    product: { sku: string; name: string };
  }>;
  payments?: Array<{ method: string; amount: Money }>;
  /** Logo société (URL stockée côté API) — ticket caisse 80 mm. */
  companyLogoUrl?: string | null;
  /** Raison sociale / nom affiché sous le logo sur le ticket. */
  companyDisplayName?: string | null;
};

export type PurchasePrintPayload = {
  documentNumber: string | null;
  status: string;
  orderedAt: string;
  grandTotal: Money;
  subtotal?: Money;
  taxTotal?: Money;
  supplier: { code: string; name: string };
  warehouse: { code: string; name: string };
  items: Array<{
    quantity: Money;
    unitCost: Money;
    lineTotal: Money;
    product: { sku: string; name: string };
  }>;
};

function esc(s: string) {
  return s.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");
}

/** Prisma Decimal JSON peut arriver comme string ou nombre selon la sérialisation. */
export function fmtMoney(v: unknown): string {
  if (v == null) {
    return "";
  }
  if (typeof v === "string" || typeof v === "number" || typeof v === "bigint") {
    return String(v);
  }
  if (typeof v === "object" && "toString" in v && typeof (v as { toString: () => string }).toString === "function") {
    return (v as { toString: () => string }).toString();
  }
  return String(v);
}

/**
 * Impression fiable : `window.open` + `document.write` donne souvent une page blanche
 * (bloqueurs, noopener, timing). On charge le HTML dans une iframe cachée puis `print()`.
 */
export function printHtmlDocument(html: string) {
  const iframe = document.createElement("iframe");
  iframe.style.cssText = "position:fixed;right:0;bottom:0;width:0;height:0;border:0;opacity:0;pointer-events:none;";
  iframe.setAttribute("title", "print");
  iframe.setAttribute("aria-hidden", "true");
  document.body.appendChild(iframe);
  const doc = iframe.contentDocument;
  const win = iframe.contentWindow;
  if (!doc || !win) {
    document.body.removeChild(iframe);
    const blob = new Blob([html], { type: "text/html;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const w = window.open(url, "_blank", "noopener,noreferrer");
    if (w) {
      const run = () => {
        try {
          w.focus();
          w.print();
        } finally {
          setTimeout(() => URL.revokeObjectURL(url), 2000);
        }
      };
      w.addEventListener("load", () => setTimeout(run, 150), { once: true });
    } else {
      URL.revokeObjectURL(url);
    }
    return;
  }
  doc.open();
  doc.write(html);
  doc.close();
  setTimeout(() => {
    try {
      win.focus();
      win.print();
    } finally {
      setTimeout(() => {
        iframe.remove();
      }, 800);
    }
  }, 150);
}

function pdfFileBase(raw: string): string {
  const s = raw
    .replace(/[^a-zA-Z0-9-_.]+/g, "_")
    .replace(/_+/g, "_")
    .replace(/^_|_$/g, "");
  return s.slice(0, 120) || "document";
}

/**
 * html2canvas (via html2pdf.js) only parses rgb/rgba/hsl/hsl — not `lab()`, `oklch()`, etc.
 * Browsers may serialize *computed* colors as `lab(...)`, so sanitizing `<style>` text is not enough.
 */
const PDF_HTML2CANVAS_UNSUPPORTED_COLOR_FN = /\b(?:lab|oklab|oklch|lch|hwb|color-mix|light-dark|device-cmyk|color)\(/i;

function isHtml2CanvasSafeColorValue(value: string): boolean {
  const v = value.trim();
  if (!v || v === "transparent") return true;
  if (PDF_HTML2CANVAS_UNSUPPORTED_COLOR_FN.test(v)) return false;
  return /^#[0-9a-f]{3,8}$/i.test(v) || /^rgba?\(/i.test(v) || /^hsla?\(/i.test(v) || /^[a-z]+$/i.test(v); // named colors (e.g. white) are supported by html2canvas
}

function fallbackColorForCssProperty(propLower: string): string {
  if (propLower === "background-color") return "#ffffff";
  if (propLower.includes("border") && propLower.includes("color")) return "#cccccc";
  return "#111111";
}

/**
 * html2canvas (via html2pdf.js) can throw on CSS Color 4 functions in some environments.
 * We replace unsupported color functions with safe sRGB fallbacks before rendering.
 */
function sanitizeCssForPdf(css: string): string {
  return css
    .replace(/\boklch\([^)]*\)/gi, "#111111")
    .replace(/\boklab\([^)]*\)/gi, "#111111")
    .replace(/\blch\([^)]*\)/gi, "#111111")
    .replace(/\blab\([^)]*\)/gi, "#111111")
    .replace(/\bcolor\([^)]*\)/gi, "#111111");
}

function sanitizeHtmlForPdf(html: string): string {
  return sanitizeCssForPdf(html);
}

/**
 * After html2canvas clones the DOM, `copyCSSStyles` copies *computed* values onto inline `style`.
 * Those strings can contain `lab(...)` which html2canvas cannot parse.
 * `ElementContainer` also calls the *global* `window.getComputedStyle`, so we must scrub inline
 * declarations and force safe colors using the clone document's own `defaultView`.
 */
function coerceClonedDomColorsForHtml2canvas(clonedDoc: Document): void {
  const win = clonedDoc.defaultView;
  if (!win) return;

  const probe = clonedDoc.createElement("canvas");
  probe.width = 1;
  probe.height = 1;
  const ctx = probe.getContext("2d");
  if (!ctx) return;

  const toCanvasRgb = (cssColor: string): string | null => {
    const v = cssColor.trim();
    if (!v) return null;
    if (v === "transparent") return "transparent";
    if (v === "inherit" || v === "initial" || v === "unset" || v === "revert" || v === "revert-layer") {
      return null;
    }
    try {
      ctx.fillStyle = "#000000";
      ctx.fillStyle = v;
      const out = ctx.fillStyle;
      return typeof out === "string" ? out : null;
    } catch {
      return "#111111";
    }
  };

  const resolveToSafeColor = (propCss: string, raw: string): string => {
    const normalized = toCanvasRgb(raw);
    if (normalized && isHtml2CanvasSafeColorValue(normalized)) return normalized;
    if (raw.trim() === "transparent") return "transparent";
    return fallbackColorForCssProperty(propCss.toLowerCase());
  };

  /**
   * html2canvas copies every longhand onto `element.style`; some values serialize as `lab(...)`.
   */
  const scrubStyleAttribute = (el: HTMLElement | SVGElement) => {
    const st = el.style;
    const props: string[] = [];
    for (let i = 0; i < st.length; i++) {
      const name = st.item(i);
      if (name) props.push(name);
    }
    for (const prop of props) {
      const val = st.getPropertyValue(prop);
      if (!val || !PDF_HTML2CANVAS_UNSUPPORTED_COLOR_FN.test(val)) continue;
      const p = prop.toLowerCase();
      if (p === "filter" || p === "backdrop-filter" || p.includes("shadow")) {
        st.setProperty(prop, "none", "important");
      } else if (p === "background-image") {
        st.setProperty(prop, "none", "important");
      } else if (p === "background") {
        st.setProperty("background", "none", "important");
        st.setProperty("background-color", "#ffffff", "important");
      } else if (p === "-webkit-text-stroke" || p === "-webkit-text-stroke-color") {
        st.setProperty("-webkit-text-stroke-color", "#111111", "important");
        st.setProperty("-webkit-text-stroke-width", "0px", "important");
      } else if (p === "color" || p.endsWith("color") || p === "fill" || p === "stroke" || p === "caret-color") {
        st.setProperty(prop, resolveToSafeColor(p, val), "important");
      } else {
        st.removeProperty(prop);
      }
    }
  };

  const colorLonghands = [
    "color",
    "background-color",
    "border-top-color",
    "border-right-color",
    "border-bottom-color",
    "border-left-color",
    "outline-color",
    "text-decoration-color",
    "column-rule-color",
    "caret-color",
    "fill",
    "stroke",
    "stop-color",
    "-webkit-text-fill-color",
    "-webkit-text-stroke-color",
  ] as const;

  const stripIfBadColor = (el: HTMLElement | SVGElement, prop: string, raw: string, fallback: string) => {
    const v = raw.trim();
    if (!v || v === "none") return;
    if (!PDF_HTML2CANVAS_UNSUPPORTED_COLOR_FN.test(v)) return;
    el.style.setProperty(prop, fallback, "important");
  };

  const walk = (el: Element) => {
    if (el instanceof HTMLElement || el instanceof SVGElement) {
      const view = el.ownerDocument?.defaultView ?? win;

      scrubStyleAttribute(el);
      const cs = view.getComputedStyle(el);

      for (const prop of colorLonghands) {
        const raw = cs.getPropertyValue(prop).trim();
        if (!raw) continue;
        if (raw === "rgba(0, 0, 0, 0)" || raw === "transparent") continue;
        if ((prop === "fill" || prop === "stroke") && raw === "none") continue;

        if (isHtml2CanvasSafeColorValue(raw)) continue;

        const out = resolveToSafeColor(prop, raw);
        el.style.setProperty(prop, out, "important");
      }

      stripIfBadColor(el, "text-shadow", cs.getPropertyValue("text-shadow"), "none");
      stripIfBadColor(el, "box-shadow", cs.getPropertyValue("box-shadow"), "none");
      stripIfBadColor(el, "background-image", cs.getPropertyValue("background-image"), "none");
      stripIfBadColor(el, "filter", cs.getPropertyValue("filter"), "none");
      stripIfBadColor(el, "backdrop-filter", cs.getPropertyValue("backdrop-filter"), "none");
      stripIfBadColor(el, "border-image", cs.getPropertyValue("border-image"), "none");
      stripIfBadColor(el, "border-image-source", cs.getPropertyValue("border-image-source"), "none");
    }

    for (const c of el.children) walk(c);
  };

  walk(clonedDoc.documentElement);

  const root = clonedDoc.documentElement;
  if (root instanceof HTMLElement) {
    root.style.setProperty("background-color", "#ffffff", "important");
  }
  const body = clonedDoc.body;
  if (body) {
    body.style.setProperty("background-color", "#ffffff", "important");
    body.style.setProperty("color", "#111111", "important");
  }

  void clonedDoc.documentElement?.offsetHeight;

  for (const node of clonedDoc.querySelectorAll("style")) {
    const t = node.textContent ?? "";
    if (PDF_HTML2CANVAS_UNSUPPORTED_COLOR_FN.test(t)) {
      node.textContent = sanitizeCssForPdf(t);
    }
  }
}

export type PdfPageFormat = "a4" | "a5";

/**
 * Télécharge un PDF via un service tiers (PHP/TCPDF) :
 * JSON en entrée, fichier PDF en sortie.
 */
export async function downloadHtmlAsPdf(
  html: string,
  filenameBase: string,
  opts?: { pageFormat?: PdfPageFormat },
): Promise<void> {
  const safe = pdfFileBase(filenameBase);
  const pageFormat = opts?.pageFormat ?? "a4";
  await downloadPdfFromRemoteService(
    {
      template: "raw-html",
      filename: safe,
      pageFormat,
      payload: { html },
    },
    `${safe}.pdf`,
  );
}

type PdfServiceRequest = {
  template: "raw-html" | "sale-document" | "purchase-document" | "formal-invoice" | "erp-overview";
  filename: string;
  pageFormat?: string;
  payload: unknown;
};

function getPdfServiceUrl(): string {
  const raw = process.env.NEXT_PUBLIC_PDF_SERVICE_URL?.trim() ?? "";
  if (!raw) {
    throw new Error("NEXT_PUBLIC_PDF_SERVICE_URL est manquant");
  }
  return raw;
}

function extractPdfFilenameFromHeader(contentDisposition: string | null): string | null {
  const raw = contentDisposition?.trim() ?? "";
  if (!raw) return null;
  const star = raw.match(/filename\*=UTF-8''([^;]+)/i);
  if (star?.[1]) {
    try {
      return decodeURIComponent(star[1].replaceAll('"', "").trim());
    } catch {
      return star[1].replaceAll('"', "").trim();
    }
  }
  const basic = raw.match(/filename="?([^";]+)"?/i);
  return basic?.[1]?.trim() ?? null;
}

async function readPdfServiceError(res: Response): Promise<string> {
  const text = await res.text();
  if (!text) return `HTTP ${res.status}`;
  try {
    const parsed = JSON.parse(text) as { message?: unknown };
    if (typeof parsed.message === "string" && parsed.message.trim()) return parsed.message.trim();
  } catch {
    // ignore non-JSON responses
  }
  return text.slice(0, 300);
}

async function downloadPdfFromRemoteService(req: PdfServiceRequest, fallbackFilename: string): Promise<void> {
  const endpoint = getPdfServiceUrl();
  const res = await fetch(endpoint, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Accept: "application/pdf, application/octet-stream",
    },
    body: JSON.stringify(req),
    cache: "no-store",
    mode: "cors",
    credentials: "omit",
  });

  if (!res.ok) {
    const msg = await readPdfServiceError(res);
    throw new Error(`PDF distant: ${msg}`);
  }

  const buf = await res.arrayBuffer();
  if (!buf.byteLength) {
    throw new Error("PDF distant: réponse vide");
  }
  const bytes = new Uint8Array(buf);
  const hasPdfSignature =
    bytes.length >= 5 &&
    bytes[0] === 0x25 && // %
    bytes[1] === 0x50 && // P
    bytes[2] === 0x44 && // D
    bytes[3] === 0x46 && // F
    bytes[4] === 0x2d; // -
  if (!hasPdfSignature) {
    const asText = new TextDecoder("utf-8").decode(bytes).trim();
    try {
      const parsed = JSON.parse(asText) as { message?: unknown };
      if (typeof parsed.message === "string" && parsed.message.trim()) {
        throw new Error(`PDF distant: ${parsed.message.trim()}`);
      }
    } catch {
      // non-JSON text response
    }
    const ct = res.headers.get("content-type") ?? "inconnu";
    throw new Error(`PDF distant invalide (content-type: ${ct})`);
  }
  const blob = new Blob([buf], { type: "application/pdf" });

  const suggested = extractPdfFilenameFromHeader(res.headers.get("content-disposition")) ?? fallbackFilename;
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = suggested.endsWith(".pdf") ? suggested : `${suggested}.pdf`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}

function buildSaleDocumentHtml(payload: SalePrintPayload): string {
  const title = payload.documentNumber ? `Document ${esc(payload.documentNumber)}` : `Vente ${esc(payload.status)}`;
  const items = payload.items ?? [];
  const rows = items
    .map(
      (it) => `<tr>
        <td>${esc(String(it.product?.sku ?? ""))}</td>
        <td>${esc(String(it.product?.name ?? ""))}</td>
        <td class="num">${esc(fmtMoney(it.quantity))}</td>
        <td class="num">${esc(fmtMoney(it.unitPrice))}</td>
        <td class="num">${esc(fmtMoney(it.lineTotal))}</td>
      </tr>`,
    )
    .join("");
  const payRows =
    payload.payments?.map(
      (p) => `<tr><td colspan="4">${esc(String(p.method))}</td><td class="num">${esc(fmtMoney(p.amount))}</td></tr>`,
    ) ?? [];
  return `<!DOCTYPE html><html><head><meta charset="utf-8"/><title>${title}</title>
  <style>
    body{font-family:Arial,Helvetica,sans-serif;padding:24px;max-width:720px;margin:0 auto;}
    h1{font-size:1.25rem;margin:0 0 8px;}
    .muted{color:#555;font-size:0.875rem;}
    table{width:100%;border-collapse:collapse;margin-top:16px;font-size:0.875rem;}
    th,td{border:1px solid #ccc;padding:6px 8px;text-align:left;}
    th{background:#f5f5f5;}
    .num{text-align:right;}
    .tot{font-weight:600;margin-top:12px;text-align:right;}
  </style></head><body>
    <h1>${title}</h1>
    <div class="muted">Type: ${esc(payload.documentType)} · Statut: ${esc(payload.status)} · ${esc(
      new Date(payload.issuedAt).toLocaleString(),
    )}</div>
    <div class="muted">Client: ${payload.client ? esc(`${payload.client.code} — ${payload.client.name}`) : "—"}</div>
    <div class="muted">Entrepôt: ${esc(`${payload.warehouse.code} — ${payload.warehouse.name}`)}</div>
    <table><thead><tr><th>SKU</th><th>Article</th><th class="num">Qté</th><th class="num">P.U.</th><th class="num">Ligne</th></tr></thead>
    <tbody>${rows}</tbody></table>
    ${payRows.length ? `<table><tbody>${payRows.join("")}</tbody></table>` : ""}
    <div class="tot">Total TTC: ${esc(fmtMoney(payload.grandTotal))}</div>
  </body></html>`;
}

export function printSaleDocument(payload: SalePrintPayload) {
  printHtmlDocument(buildSaleDocumentHtml(payload));
}

function buildPosTicket80mmHtml(payload: SalePrintPayload): string {
  const title = payload.documentNumber ? `Ticket ${esc(payload.documentNumber)}` : "Ticket caisse";
  const logoSrc = payload.companyLogoUrl ? resolveMediaUrl(payload.companyLogoUrl) : null;
  const companyLine = (payload.companyDisplayName ?? "").trim();
  const items = payload.items ?? [];
  const issued = new Date(payload.issuedAt).toLocaleString("fr-FR");
  const rows = items
    .map((it) => {
      const name = esc(String(it.product?.name ?? ""));
      const qty = esc(fmtMoney(it.quantity));
      const unit = esc(fmtMoney(it.unitPrice));
      const line = esc(fmtMoney(it.lineTotal));
      return `<div class="line">
        <div class="name">${name}</div>
        <div class="meta">${qty} x ${unit}</div>
        <div class="amt">${line}</div>
      </div>`;
    })
    .join("");
  const payRows =
    payload.payments?.map(
      (p) =>
        `<div class="payrow"><span>${esc(String(p.method))}</span><strong>${esc(fmtMoney(p.amount))}</strong></div>`,
    ) ?? [];
  return `<!DOCTYPE html><html><head><meta charset="utf-8"/><title>${title}</title>
  <style>
    @page{size:80mm auto;margin:4mm;}
    html,body{margin:0;padding:0;background:#fff;}
    body{font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;font-size:11px;line-height:1.25;color:#000;width:72mm;margin:0 auto;padding:0;}
    .center{text-align:center;}
    .muted{color:#222;}
    .sep{border-top:1px dashed #000;margin:6px 0;}
    .logo{margin:0 0 4px;}
    .logo img{max-height:20mm;width:auto;max-width:70mm;object-fit:contain;display:inline-block;vertical-align:top;}
    .co{font-size:11px;font-weight:700;margin:0 0 6px;line-height:1.2;}
    .hdr h1{font-size:13px;line-height:1.2;margin:0 0 2px;font-weight:700;}
    .hdr p{margin:1px 0;}
    .line{padding:3px 0;border-bottom:1px dotted #000;}
    .name{font-weight:700;word-break:break-word;}
    .meta{font-size:10px;}
    .amt{font-weight:700;text-align:right;}
    .payrow,.tot{display:flex;justify-content:space-between;gap:8px;}
    .tot{font-size:13px;font-weight:800;}
    .foot{margin-top:8px;text-align:center;font-size:10px;}
  </style></head><body>
    ${
      logoSrc
        ? `<div class="logo center"><img src="${esc(logoSrc)}" alt="" crossorigin="anonymous"/></div>`
        : ""
    }
    ${companyLine ? `<div class="co center">${esc(companyLine)}</div>` : ""}
    <div class="hdr center">
      <h1>TICKET DE CAISSE</h1>
      <p>${payload.documentNumber ? `N° ${esc(payload.documentNumber)}` : "N° —"}</p>
      <p>${esc(issued)}</p>
      <p class="muted">${esc(payload.warehouse.code)} — ${esc(payload.warehouse.name)}</p>
      <p class="muted">Client: ${payload.client ? esc(`${payload.client.code} — ${payload.client.name}`) : "—"}</p>
    </div>
    <div class="sep"></div>
    ${rows || `<p class="center muted">Aucune ligne</p>`}
    <div class="sep"></div>
    ${payRows.length ? `<div>${payRows.join("")}</div><div class="sep"></div>` : ""}
    <div class="tot"><span>TOTAL TTC</span><span>${esc(fmtMoney(payload.grandTotal))} MAD</span></div>
    <div class="foot">
      <div>Merci pour votre visite</div>
      <div class="muted">${esc(payload.status)}</div>
    </div>
  </body></html>`;
}

export function printPosTicket80mm(payload: SalePrintPayload) {
  printHtmlDocument(buildPosTicket80mmHtml(payload));
}

/** Logo + raison sociale sur ticket 80 mm (même logique que la caisse POS). */
export function saleTicketPrintPayload(
  payload: SalePrintPayload,
  company: { name?: string | null; legalName?: string | null; logoUrl?: string | null } | null,
): SalePrintPayload {
  const name = (company?.legalName?.trim() || company?.name?.trim() || "") || null;
  return {
    ...payload,
    companyLogoUrl: company?.logoUrl ?? null,
    companyDisplayName: name,
  };
}

export async function downloadSaleDocumentPdf(payload: SalePrintPayload, idHint?: string): Promise<void> {
  const raw = payload.documentNumber ?? idHint ?? "sans-numero";
  const safe = pdfFileBase(`vente-${raw}`);
  await downloadPdfFromRemoteService(
    {
      template: "sale-document",
      filename: safe,
      payload,
    },
    `${safe}.pdf`,
  );
}

function buildPurchaseDocumentHtml(payload: PurchasePrintPayload): string {
  const title = payload.documentNumber ? `Bon d'achat ${esc(payload.documentNumber)}` : `Achat ${esc(payload.status)}`;
  const items = payload.items ?? [];
  const rows = items
    .map(
      (it) => `<tr>
        <td>${esc(String(it.product?.sku ?? ""))}</td>
        <td>${esc(String(it.product?.name ?? ""))}</td>
        <td class="num">${esc(fmtMoney(it.quantity))}</td>
        <td class="num">${esc(fmtMoney(it.unitCost))}</td>
        <td class="num">${esc(fmtMoney(it.lineTotal))}</td>
      </tr>`,
    )
    .join("");
  return `<!DOCTYPE html><html><head><meta charset="utf-8"/><title>${title}</title>
  <style>
    body{font-family:Arial,Helvetica,sans-serif;padding:24px;max-width:720px;margin:0 auto;}
    h1{font-size:1.25rem;margin:0 0 8px;}
    .muted{color:#555;font-size:0.875rem;}
    table{width:100%;border-collapse:collapse;margin-top:16px;font-size:0.875rem;}
    th,td{border:1px solid #ccc;padding:6px 8px;text-align:left;}
    th{background:#f5f5f5;}
    .num{text-align:right;}
    .tot{font-weight:600;margin-top:12px;text-align:right;}
  </style></head><body>
    <h1>${title}</h1>
    <div class="muted">Statut: ${esc(payload.status)} · ${esc(new Date(payload.orderedAt).toLocaleString())}</div>
    <div class="muted">Fournisseur: ${esc(`${payload.supplier.code} — ${payload.supplier.name}`)}</div>
    <div class="muted">Entrepôt: ${esc(`${payload.warehouse.code} — ${payload.warehouse.name}`)}</div>
    <table><thead><tr><th>SKU</th><th>Article</th><th class="num">Qté</th><th class="num">Coût</th><th class="num">Ligne</th></tr></thead>
    <tbody>${rows}</tbody></table>
    <div class="tot">Total TTC: ${esc(fmtMoney(payload.grandTotal))}</div>
  </body></html>`;
}

export function printPurchaseDocument(payload: PurchasePrintPayload) {
  printHtmlDocument(buildPurchaseDocumentHtml(payload));
}

export async function downloadPurchaseDocumentPdf(payload: PurchasePrintPayload, idHint?: string): Promise<void> {
  const raw = payload.documentNumber ?? idHint ?? "sans-numero";
  const safe = pdfFileBase(`achat-${raw}`);
  await downloadPdfFromRemoteService(
    {
      template: "purchase-document",
      filename: safe,
      payload,
    },
    `${safe}.pdf`,
  );
}

export type FormalInvoicePrintPageSize = "A4" | "A5";

export type FormalInvoicePrintPayload = {
  documentNumber: string | null;
  issuedAt: string;
  company: {
    name: string;
    legalName?: string | null;
    taxId?: string | null;
    rc?: string | null;
    fiscalIf?: string | null;
    patent?: string | null;
    address?: string | null;
    phone?: string | null;
    website?: string | null;
    logoUrl?: string | null;
  };
  client: {
    code: string;
    name: string;
    address?: string | null;
    ice?: string | null;
  };
  lines: Array<{
    sku: string;
    label: string;
    quantity: Money;
    unitPriceHt: Money;
    discount: Money;
    taxRate: Money;
    lineHt: Money;
    lineTax: Money;
    lineTtc: Money;
  }>;
  subtotalHt: Money;
  taxTotal: Money;
  grandTotalTtc: Money;
  notes?: string | null;
  sourceSales?: Array<{ sale: { documentNumber: string | null; documentType: string } }>;
};

function vatRecapRows(lines: FormalInvoicePrintPayload["lines"]) {
  const map = new Map<string, { ht: number; tax: number }>();
  for (const ln of lines) {
    const rate = fmtMoney(ln.taxRate);
    const ht = Number(fmtMoney(ln.lineHt));
    const tx = Number(fmtMoney(ln.lineTax));
    const cur = map.get(rate) ?? { ht: 0, tax: 0 };
    cur.ht += Number.isFinite(ht) ? ht : 0;
    cur.tax += Number.isFinite(tx) ? tx : 0;
    map.set(rate, cur);
  }
  return [...map.entries()].sort((a, b) => Number(a[0]) - Number(b[0]));
}

export type FormalInvoiceHtmlBuildOptions = {
  pageSize?: FormalInvoicePrintPageSize;
  /** browser = en-tête/pied répétés à l’impression. pdf-body = corps seul pour PDF + surcouche jsPDF. */
  variant?: "browser" | "pdf-body";
};

function companyIssuerLine(c: FormalInvoicePrintPayload["company"]): string {
  return (c.legalName?.trim() || c.name || "").trim();
}

function companyLogoSrcForPrint(c: FormalInvoicePrintPayload["company"]): string | null {
  const u = c.logoUrl?.trim();
  if (!u) {
    return null;
  }
  return resolveMediaUrl(u) || null;
}

function companyAddressLinesHtml(c: FormalInvoicePrintPayload["company"]): string {
  const a = c.address?.trim();
  if (!a) {
    return "";
  }
  return a
    .split(/\r?\n/)
    .map((ln) => esc(ln))
    .join("<br/>");
}

function companyFooterMentionsPlain(c: FormalInvoicePrintPayload["company"]): string {
  const parts: string[] = [];
  if (c.taxId?.trim()) {
    parts.push(`ICE : ${c.taxId.trim()}`);
  }
  if (c.rc?.trim()) {
    parts.push(`RC : ${c.rc.trim()}`);
  }
  if (c.fiscalIf?.trim()) {
    parts.push(`IF : ${c.fiscalIf.trim()}`);
  }
  if (c.patent?.trim()) {
    parts.push(`Patente : ${c.patent.trim()}`);
  }
  if (c.phone?.trim()) {
    parts.push(`Tél. : ${c.phone.trim()}`);
  }
  if (c.website?.trim()) {
    parts.push(c.website.trim());
  }
  return parts.join(" · ");
}

async function loadLogoJpegDataUrlForPdf(logoUrl: string | null | undefined): Promise<string | null> {
  const raw = logoUrl?.trim();
  if (!raw) {
    return null;
  }
  const abs = resolveMediaUrl(raw);
  if (!abs) {
    return null;
  }
  try {
    const res = await fetch(abs, { mode: "cors", credentials: "omit", cache: "no-store" });
    if (!res.ok) {
      return null;
    }
    const blob = await res.blob();
    const bmp = await createImageBitmap(blob);
    const maxSide = 640;
    const sc = Math.min(1, maxSide / Math.max(bmp.width, bmp.height));
    const w = Math.max(1, Math.round(bmp.width * sc));
    const h = Math.max(1, Math.round(bmp.height * sc));
    const cvs = document.createElement("canvas");
    cvs.width = w;
    cvs.height = h;
    const ctx = cvs.getContext("2d");
    if (!ctx) {
      return null;
    }
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, w, h);
    ctx.drawImage(bmp, 0, 0, w, h);
    return cvs.toDataURL("image/jpeg", 0.9);
  } catch {
    return null;
  }
}

function decorateFormalInvoicePdfPages(
  pdf: {
    internal: {
      getNumberOfPages: () => number;
      pageSize: { getWidth: () => number; getHeight: () => number };
    };
    setPage: (n: number) => void;
    setFontSize: (n: number) => void;
    setTextColor: (r: number, g: number, b: number) => void;
    splitTextToSize: (text: string, maxWidth: number) => string[];
    text: (text: string | string[], x: number, y: number, options?: { maxWidth?: number; align?: string }) => void;
    setDrawColor: (r: number, g?: number, b?: number) => void;
    setLineWidth: (w: number) => void;
    line: (x1: number, y1: number, x2: number, y2: number) => void;
    addImage: (data: string, format: string, x: number, y: number, w: number, h: number) => void;
    setFillColor: (r: number, g?: number, b?: number) => void;
    rect: (x: number, y: number, w: number, h: number, style?: string) => void;
  },
  payload: FormalInvoicePrintPayload,
  logoJpegDataUrl: string | null,
  margins: { topMm: number; bottomMm: number },
): void {
  const c = payload.company;
  const issuer = companyIssuerLine(c);
  const addr = (c.address ?? "").trim();
  const foot = companyFooterMentionsPlain(c);
  const n = pdf.internal.getNumberOfPages();
  const pageW = pdf.internal.pageSize.getWidth();
  const pageH = pdf.internal.pageSize.getHeight();
  const m = 6;
  const logoWmm = 24;
  const logoHmm = 12;
  const { topMm, bottomMm } = margins;
  /** Début du bloc image html2pdf — l’en-tête PDF doit rester ENTIÈREMENT au-dessus pour ne pas masquer le tableau. */
  const imgTopY = topMm;
  const innerBottomY = pageH - bottomMm;
  for (let i = 1; i <= n; i++) {
    pdf.setPage(i);
    const yStart = 5;
    let txtX = m;
    if (logoJpegDataUrl) {
      txtX = m + logoWmm + 4;
    }
    const addrLines = addr ? pdf.splitTextToSize(addr, pageW - txtX - m) : [];
    let headerBottom = yStart + 10;
    if (addrLines.length) {
      headerBottom = Math.max(
        yStart + 11 + addrLines.length * 3.55 + 1,
        logoJpegDataUrl ? yStart + logoHmm + 2 : headerBottom,
      );
    } else {
      headerBottom = logoJpegDataUrl ? yStart + logoHmm + 2 : yStart + 14;
    }
    const headerBandBottom = Math.min(imgTopY - 0.8, Math.max(headerBottom + 2, yStart + 16));

    pdf.setFillColor(255, 255, 255);
    pdf.rect(0, 0, pageW, headerBandBottom, "F");

    if (logoJpegDataUrl) {
      pdf.addImage(logoJpegDataUrl, "JPEG", m, yStart, logoWmm, logoHmm);
    }
    pdf.setFontSize(11);
    pdf.setTextColor(17, 17, 17);
    pdf.text(issuer, txtX, yStart + 6);
    pdf.setFontSize(8.3);
    if (addrLines.length) {
      pdf.text(addrLines, txtX, yStart + 11);
    }

    pdf.setDrawColor(0, 0, 0);
    pdf.setLineWidth(0.55);
    pdf.line(m, headerBandBottom, pageW - m, headerBandBottom);
    pdf.setLineWidth(0.45);
    pdf.line(m, imgTopY - 0.15, pageW - m, imgTopY - 0.15);

    const ySepFoot = innerBottomY + 0.5;
    pdf.setDrawColor(0, 0, 0);
    pdf.setLineWidth(0.5);
    pdf.line(m, ySepFoot, pageW - m, ySepFoot);
    pdf.setFontSize(7.5);
    pdf.setTextColor(45, 45, 45);
    let yFoot = ySepFoot + 4;
    if (foot) {
      const fl = pdf.splitTextToSize(foot, pageW - 2 * m);
      pdf.text(fl, m, yFoot);
      yFoot += fl.length * 3.55 + 1;
    }
    if (n > 1) {
      pdf.setFontSize(8);
      pdf.setTextColor(30, 30, 30);
      const label = `Page ${i} / ${n}`;
      pdf.text(label, pageW - m, pageH - m - 1, { align: "right" });
    }
  }
}

function buildFormalInvoiceHtml(payload: FormalInvoicePrintPayload, options?: FormalInvoiceHtmlBuildOptions): string {
  const pageSize = options?.pageSize ?? "A4";
  const variant = options?.variant ?? "browser";
  const title = payload.documentNumber ? `Facture ${esc(payload.documentNumber)}` : "Facture";
  const issuer = companyIssuerLine(payload.company);
  const logoAbs = companyLogoSrcForPrint(payload.company);
  const logoImg = logoAbs ? `<img src="${esc(logoAbs)}" alt="" class="inv-logo" crossorigin="anonymous"/>` : "";
  const addrHtml = companyAddressLinesHtml(payload.company);
  const footerPlain = companyFooterMentionsPlain(payload.company);
  const lines = payload.lines ?? [];
  const lineRows = lines
    .map(
      (it) => `<tr>
        <td>${esc(String(it.sku))}</td>
        <td>${esc(String(it.label))}</td>
        <td class="num">${esc(fmtMoney(it.quantity))}</td>
        <td class="num">${esc(fmtMoney(it.unitPriceHt))}</td>
        <td class="num">${esc(fmtMoney(it.discount))}</td>
        <td class="num">${esc(fmtMoney(it.taxRate))}%</td>
        <td class="num">${esc(fmtMoney(it.lineHt))}</td>
        <td class="num">${esc(fmtMoney(it.lineTax))}</td>
        <td class="num">${esc(fmtMoney(it.lineTtc))}</td>
      </tr>`,
    )
    .join("");
  const recap = vatRecapRows(lines)
    .map(
      ([rate, v]) =>
        `<tr><td class="num">${esc(rate)}%</td><td class="num">${esc(String(v.ht.toFixed(2)))}</td><td class="num">${esc(
          String(v.tax.toFixed(2)),
        )}</td></tr>`,
    )
    .join("");
  const refs =
    payload.sourceSales
      ?.map((s) => s.sale.documentNumber ?? s.sale.documentType)
      .filter(Boolean)
      .join(", ") ?? "";

  const pageCssBase =
    pageSize === "A5"
      ? `@page{size:A5 portrait;margin:10mm 10mm 14mm 10mm;}body{font-size:9pt;}.inv-grid th,.inv-grid td{padding:3px 5px;}`
      : `@page{size:A4 portrait;margin:11mm 11mm 15mm 11mm;}body{font-size:10pt;}.inv-grid th,.inv-grid td{padding:5px 7px;}`;

  const sharedCss = `
    body{font-family:Arial,Helvetica,sans-serif;color:#111111;margin:0;}
    .wrap{max-width:100%;}
    .inv-logo{max-height:18mm;width:auto;max-width:42mm;object-fit:contain;display:block;}
    .inv-title-row h1{margin:0;font-size:1.35rem;letter-spacing:0.04em;text-transform:uppercase;}
    .box{border:1px solid #333;padding:10px 12px;}
    .box h2{margin:0 0 6px;font-size:0.75rem;text-transform:uppercase;letter-spacing:0.06em;color:#333;}
    .box p{margin:2px 0;font-size:0.9rem;line-height:1.35;}
    .meta{margin:8px 0;font-size:0.85rem;}
    .inv-grid{width:100%;border-collapse:collapse;border-spacing:0;margin-top:10px;border:2px solid #333333;box-sizing:border-box;}
    .inv-grid th,.inv-grid td{border:1px solid #333333;text-align:left;vertical-align:top;}
    .inv-grid th{background:#f0f0f0;font-weight:600;font-size:0.78rem;text-transform:uppercase;letter-spacing:0.03em;}
    .inv-grid--sm{margin-top:12px;max-width:360px;}
    .num{text-align:right;font-variant-numeric:tabular-nums;}
    .totwrap{display:flex;justify-content:flex-end;margin-top:14px;}
    .tottbl{width:280px;}
    .tottbl td{padding:6px 8px;}
    .tottbl .lbl{font-weight:600;background:#fafafa;}
    .notes{margin-top:14px;font-size:0.82rem;color:#333;}
    .muted{color:#444;}
  `;

  const mainInner = `
      <div class="inv-title-row" style="display:flex;justify-content:space-between;align-items:flex-start;gap:14px;margin-bottom:12px;border-bottom:2px solid #111;padding-bottom:10px;">
        <div style="flex:1;min-width:0;"></div>
        <div style="text-align:right;">
          <h1>Facture</h1>
          <div class="meta">
            ${payload.documentNumber ? `<div><strong>N°</strong> ${esc(payload.documentNumber)}</div>` : ""}
            <div><strong>Date de facturation</strong> — ${esc(new Date(payload.issuedAt).toLocaleDateString("fr-FR"))}</div>
          </div>
        </div>
      </div>
      <div class="box" style="margin-bottom:12px;">
        <h2>Client</h2>
        <p><strong>${esc(payload.client.name)}</strong> <span class="muted">(${esc(payload.client.code)})</span></p>
        ${payload.client.ice ? `<p>ICE : ${esc(payload.client.ice)}</p>` : ""}
        ${payload.client.address ? `<p>${esc(payload.client.address)}</p>` : ""}
      </div>
      ${refs ? `<p class="meta muted">Ventes sources : ${esc(refs)}</p>` : ""}
      <table class="inv-grid">
        <thead><tr>
          <th>SKU</th><th>Désignation</th><th class="num">Qté</th><th class="num">P.U. HT</th><th class="num">Rem.</th>
          <th class="num">TVA</th><th class="num">Montant HT</th><th class="num">TVA</th><th class="num">TTC</th>
        </tr></thead>
        <tbody>${lineRows}</tbody>
      </table>
      <table class="inv-grid inv-grid--sm">
        <thead><tr><th colspan="3">Récapitulatif TVA</th></tr>
        <tr><th class="num">Taux</th><th class="num">Base HT</th><th class="num">Montant TVA</th></tr></thead>
        <tbody>${recap || `<tr><td colspan="3" class="muted">—</td></tr>`}</tbody>
      </table>
      <div class="totwrap">
        <table class="inv-grid tottbl">
          <tr><td class="lbl">Total HT</td><td class="num">${esc(fmtMoney(payload.subtotalHt))}</td></tr>
          <tr><td class="lbl">Total TVA</td><td class="num">${esc(fmtMoney(payload.taxTotal))}</td></tr>
          <tr><td class="lbl">Total TTC</td><td class="num"><strong>${esc(fmtMoney(payload.grandTotalTtc))}</strong></td></tr>
        </table>
      </div>
      ${payload.notes?.trim() ? `<div class="notes"><strong>Notes</strong><br/>${esc(payload.notes.trim())}</div>` : ""}`;

  if (variant === "pdf-body") {
    const pdfPadBottom = pageSize === "A5" ? "8mm" : "10mm";
    const pdfBodyExtra = `.inv-pdf-body{padding-top:8mm;padding-bottom:${pdfPadBottom};}
    .inv-pdf-body .inv-grid,.inv-pdf-body .inv-grid th,.inv-pdf-body .inv-grid td{border-color:#000000!important;}
    .inv-pdf-body .inv-grid{border-width:2px!important;}
    .inv-pdf-body .inv-grid th,.inv-pdf-body .inv-grid td{border-width:1px!important;}`;
    const css = `${pageCssBase}${sharedCss}${pdfBodyExtra}`;
    return `<!DOCTYPE html><html lang="fr"><head><meta charset="utf-8"/><title>${title}</title>
  <style>${css}</style></head><body>
    <div class="wrap inv-pdf-body">${mainInner}</div>
  </body></html>`;
  }

  const printChrome = `
    @media print{
      .inv-h-screen{display:none!important;}
      .inv-h-print,.inv-f-print{display:block!important;}
      .inv-h-print{
        position:fixed;top:0;left:0;right:0;z-index:100;
        display:flex;align-items:flex-start;gap:10px;
        padding:5mm 10mm 4mm;background:#fff;border-bottom:1px solid #000;
      }
      .inv-f-print{
        position:fixed;bottom:0;left:0;right:0;z-index:100;
        padding:3mm 10mm;background:#fff;border-top:1px solid #888;
        font-size:8pt;line-height:1.35;
      }
      .inv-f-print .inv-page-num::after{content:" · p. " counter(page) " / " counter(pages);font-weight:600;}
      .wrap-main{padding-top:32mm;padding-bottom:22mm;}
    }
    @media screen{
      .inv-h-print,.inv-f-print{display:none!important;}
      .inv-h-screen{display:flex;align-items:flex-start;gap:14px;border-bottom:2px solid #111;padding-bottom:10px;margin-bottom:12px;}
    }
  `;

  const css = `${pageCssBase}${sharedCss}${printChrome}`;
  return `<!DOCTYPE html><html lang="fr"><head><meta charset="utf-8"/><title>${title}</title>
  <style>${css}</style></head><body>
    <div class="wrap">
      <header class="inv-h-screen">
        ${logoImg ? `<div class="inv-logo-wrap">${logoImg}</div>` : ""}
        <div style="flex:1;min-width:0;">
          <div style="font-size:1.05rem;font-weight:800;line-height:1.2;">${esc(issuer)}</div>
          ${addrHtml ? `<div style="font-size:0.88rem;line-height:1.35;color:#333;margin-top:4px;">${addrHtml}</div>` : ""}
        </div>
      </header>
      <header class="inv-h-print" aria-hidden="true">
        ${logoImg ? `<div class="inv-logo-wrap">${logoImg}</div>` : ""}
        <div style="flex:1;min-width:0;">
          <div style="font-size:10pt;font-weight:bold;line-height:1.2;">${esc(issuer)}</div>
          ${addrHtml ? `<div style="font-size:8.5pt;line-height:1.35;margin-top:2px;">${addrHtml}</div>` : ""}
        </div>
      </header>
      <footer class="inv-f-print">
        <div class="muted">${footerPlain ? esc(footerPlain) : "—"}<span class="inv-page-num"></span></div>
      </footer>
      <div class="wrap-main">${mainInner}</div>
    </div>
  </body></html>`;
}

export function printFormalInvoice(
  payload: FormalInvoicePrintPayload,
  options?: { pageSize?: FormalInvoicePrintPageSize },
) {
  printHtmlDocument(buildFormalInvoiceHtml(payload, { pageSize: options?.pageSize, variant: "browser" }));
}

export async function downloadFormalInvoicePdf(
  payload: FormalInvoicePrintPayload,
  options?: { pageSize?: FormalInvoicePrintPageSize },
): Promise<void> {
  const safe = pdfFileBase(payload.documentNumber ?? "sans-numero");
  const pageFormat = options?.pageSize ?? "A4";
  await downloadPdfFromRemoteService(
    {
      template: "formal-invoice",
      filename: safe,
      pageFormat,
      payload,
    },
    `${safe}.pdf`,
  );
}

export function buildErpOverviewReportHtml(rows: Array<{ label: string; value: string }>): string {
  const bodyRows = rows.map((r) => `<tr><td>${esc(r.label)}</td><td class="num">${esc(r.value)}</td></tr>`).join("");
  return `<!DOCTYPE html><html lang="fr"><head><meta charset="utf-8"/><title>Rapport synthèse</title>
  <style>
    body{font-family:Arial,Helvetica,sans-serif;padding:24px;max-width:640px;margin:0 auto;color:#111;}
    h1{font-size:1.2rem;margin:0 0 8px;}
    table{width:100%;border-collapse:collapse;margin-top:16px;font-size:0.9rem;}
    th,td{border:1px solid #ccc;padding:8px 10px;text-align:left;}
    th{background:#f5f5f5;}
    .num{text-align:right;font-variant-numeric:tabular-nums;}
    .muted{color:#555;font-size:0.85rem;margin-top:8px;}
  </style></head><body>
    <h1>Rapport — synthèse</h1>
    <p class="muted">Généré le ${esc(new Date().toLocaleString("fr-FR"))}</p>
    <table><thead><tr><th>Indicateur</th><th class="num">Valeur</th></tr></thead>
    <tbody>${bodyRows}</tbody></table>
  </body></html>`;
}

export async function downloadErpOverviewReportPdf(rows: Array<{ label: string; value: string }>): Promise<void> {
  const safe = pdfFileBase("rapport-synthese");
  await downloadPdfFromRemoteService(
    {
      template: "erp-overview",
      filename: safe,
      payload: { rows },
    },
    `${safe}.pdf`,
  );
}
