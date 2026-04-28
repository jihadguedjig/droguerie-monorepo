import { createReadStream, existsSync, mkdirSync } from "node:fs";
import { writeFile } from "node:fs/promises";
import { join } from "node:path";
import { randomUUID } from "node:crypto";
import { BadRequestException, Injectable, NotFoundException } from "@nestjs/common";

export type MediaScope = "products" | "categories" | "payment-proofs" | "company";

const MIME_TO_EXT = new Map<string, string>([
  ["image/jpeg", ".jpg"],
  ["image/png", ".png"],
  ["image/webp", ".webp"],
  ["image/gif", ".gif"],
]);

const EXT_TO_MIME: Record<string, string> = {
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".png": "image/png",
  ".webp": "image/webp",
  ".gif": "image/gif",
};

/** UUID v4 + allowed extension (files are saved as .jpg / .png / .webp / .gif only). */
const FILENAME_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}\.(jpg|png|gif|webp)$/;

@Injectable()
export class MediaService {
  private readonly root: string;

  constructor() {
    this.root = process.env.UPLOAD_DIR?.trim() || join(process.cwd(), "uploads");
    for (const d of ["products", "categories", "payment-proofs", "company"] as const) {
      const p = join(this.root, d);
      if (!existsSync(p)) {
        mkdirSync(p, { recursive: true });
      }
    }
  }

  parseScope(raw: string | undefined): MediaScope {
    const s = raw?.trim();
    if (s === "products" || s === "categories" || s === "payment-proofs" || s === "company") {
      return s;
    }
    throw new BadRequestException('Paramètre scope requis : "products", "categories", "payment-proofs" ou "company"');
  }

  async saveUploaded(scope: MediaScope, file: Express.Multer.File): Promise<string> {
    const ext = MIME_TO_EXT.get(file.mimetype);
    if (!ext) {
      throw new BadRequestException("Format image non autorisé (JPEG, PNG, WebP, GIF)");
    }
    const id = randomUUID();
    const filename = `${id}${ext}`;
    const dir = join(this.root, scope);
    const fullPath = join(dir, filename);
    await writeFile(fullPath, file.buffer);
    return `/api/v1/media/${scope}/${filename}`;
  }

  getFileStream(scopeRaw: string, filenameRaw: string): { stream: ReturnType<typeof createReadStream>; mime: string } {
    const s = scopeRaw?.trim();
    if (s !== "products" && s !== "categories" && s !== "payment-proofs" && s !== "company") {
      throw new NotFoundException();
    }
    const scope = s as MediaScope;
    const filename = filenameRaw.trim().toLowerCase();
    if (!FILENAME_RE.test(filename)) {
      throw new NotFoundException();
    }
    const fullPath = join(this.root, scope, filename);
    if (!existsSync(fullPath)) {
      throw new NotFoundException();
    }
    const ext = filename.slice(filename.lastIndexOf("."));
    const mime = EXT_TO_MIME[ext] ?? "application/octet-stream";
    return { stream: createReadStream(fullPath), mime };
  }
}
