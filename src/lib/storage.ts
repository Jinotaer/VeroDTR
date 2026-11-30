import fs from "fs/promises";
import path from "path";

const DEFAULT_BUCKET = "verodtr-uploads";

function getSupabaseStorageConfig() {
  const url = (process.env.NEXT_PUBLIC_SUPABASE_URL || process.env.SUPABASE_URL || "")
    .trim()
    .replace(/\/+$/, "");
  const serviceKey = (process.env.SUPABASE_SERVICE_ROLE_KEY || "").trim();
  const bucket = (process.env.SUPABASE_STORAGE_BUCKET || DEFAULT_BUCKET).trim();
  if (!url || !serviceKey) return null;
  return { url, serviceKey, bucket };
}

function normalizeRelativePath(relativePath: string): string {
  const cleaned = relativePath.replace(/\\/g, "/").replace(/^\/+/, "");
  if (!cleaned || cleaned.includes("..")) {
    throw new Error("Invalid storage path.");
  }
  return cleaned;
}

/**
 * Stores a binary file in Supabase Storage (private bucket) when configured,
 * or falls back to local disk (`./uploads/`) for offline/local development.
 */
export async function saveUploadedFile(
  relativePath: string,
  buffer: Buffer,
  contentType = "application/octet-stream"
): Promise<void> {
  const key = normalizeRelativePath(relativePath);
  const cfg = getSupabaseStorageConfig();

  if (cfg) {
    const endpoint = `${cfg.url}/storage/v1/object/${encodeURIComponent(cfg.bucket)}/${key
      .split("/")
      .map(encodeURIComponent)
      .join("/")}`;

    const res = await fetch(endpoint, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${cfg.serviceKey}`,
        apikey: cfg.serviceKey,
        "Content-Type": contentType || "application/octet-stream",
        "x-upsert": "true",
      },
      body: new Uint8Array(buffer),
    });

    if (!res.ok) {
      const detail = await res.text().catch(() => res.statusText);
      throw new Error(`Supabase Storage upload failed (${res.status}): ${detail}`);
    }
    return;
  }

  // Local disk fallback
  const uploadsRoot = path.resolve(process.cwd(), "uploads");
  const fullPath = path.resolve(uploadsRoot, key);
  if (!fullPath.startsWith(uploadsRoot)) {
    throw new Error("Invalid file path.");
  }
  await fs.mkdir(path.dirname(fullPath), { recursive: true });
  await fs.writeFile(fullPath, buffer);
}

/**
 * Reads a stored file from Supabase Storage when configured,
 * or from local disk (`./uploads/`) in local dev.
 */
export async function readUploadedFile(relativePath: string): Promise<Buffer> {
  const key = normalizeRelativePath(relativePath);
  const cfg = getSupabaseStorageConfig();

  if (cfg) {
    const endpoint = `${cfg.url}/storage/v1/object/authenticated/${encodeURIComponent(cfg.bucket)}/${key
      .split("/")
      .map(encodeURIComponent)
      .join("/")}`;

    const res = await fetch(endpoint, {
      method: "GET",
      headers: {
        Authorization: `Bearer ${cfg.serviceKey}`,
        apikey: cfg.serviceKey,
      },
      cache: "no-store",
    });

    if (!res.ok) {
      // Fallback to local disk in case older dev files exist locally
      try {
        const uploadsRoot = path.resolve(process.cwd(), "uploads");
        const fullPath = path.resolve(uploadsRoot, key);
        if (fullPath.startsWith(uploadsRoot)) {
          return await fs.readFile(fullPath);
        }
      } catch {
        // Ignore fallback failure
      }
      throw new Error(`File not found in Supabase Storage (${res.status}).`);
    }

    return Buffer.from(await res.arrayBuffer());
  }

  const uploadsRoot = path.resolve(process.cwd(), "uploads");
  const fullPath = path.resolve(uploadsRoot, key);
  if (!fullPath.startsWith(uploadsRoot)) {
    throw new Error("Invalid file path.");
  }
  return await fs.readFile(fullPath);
}
