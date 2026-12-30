import "server-only";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { createHash, randomUUID } from "node:crypto";
import sharp from "sharp";
import { getEnv } from "@/config/env";

const ALLOWED = new Set(["image/jpeg", "image/png", "image/webp"]);
const KEY_PATTERN = /^[0-9a-f-]{36}(?:-(?:320|640|960|1440|og))?\.webp$/;
const VARIANTS = [320, 640, 960, 1440] as const;

export type StoredImage = {
  id: string;
  storageKey: string;
  mime: string;
  width: number;
  height: number;
  sha256: string;
  variants: Record<string, string>;
};

function detectMime(buffer: Buffer): string | null {
  if (buffer.length >= 3 && buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) return "image/jpeg";
  if (buffer.length >= 8 && buffer.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) {
    return "image/png";
  }
  if (buffer.length >= 12 && buffer.subarray(0, 4).toString() === "RIFF" && buffer.subarray(8, 12).toString() === "WEBP") {
    return "image/webp";
  }
  return null;
}

export async function storeImage(buffer: Buffer): Promise<StoredImage> {
  if (buffer.byteLength > 8 * 1024 * 1024) {
    throw Object.assign(new Error("FILE_TOO_LARGE"), { status: 413 });
  }
  const mime = detectMime(buffer);
  if (!mime || !ALLOWED.has(mime)) {
    throw Object.assign(new Error("UNSUPPORTED_MEDIA"), { status: 415 });
  }
  const image = sharp(buffer, { failOn: "error", limitInputPixels: 40_000_000 }).rotate();
  const meta = await image.metadata();
  if (!meta.width || !meta.height) {
    throw Object.assign(new Error("INVALID_IMAGE"), { status: 400 });
  }
  const id = randomUUID();
  const root = getEnv().MEDIA_ROOT;
  await mkdir(root, { recursive: true });
  const variants: Record<string, string> = {};
  for (const width of VARIANTS) {
    const key = `${id}-${width}.webp`;
    const output = await image.clone().resize({ width, withoutEnlargement: true }).webp({ quality: 78 }).toBuffer();
    await writeFile(path.join(root, key), output);
    variants[String(width)] = key;
  }
  const og = await image.clone().resize(1200, 630, { fit: "cover" }).jpeg({ quality: 82 }).toBuffer();
  await writeFile(path.join(root, `${id}-og.webp`), await sharp(og).webp().toBuffer());
  variants.og = `${id}-og.webp`;
  const storageKey = `${id}-1440.webp`;
  return {
    id,
    storageKey,
    mime: "image/webp",
    width: meta.width,
    height: meta.height,
    sha256: createHash("sha256").update(buffer).digest("hex"),
    variants,
  };
}

export function isSafeMediaKey(key: string): boolean {
  return KEY_PATTERN.test(key);
}

export async function readMedia(key: string): Promise<Buffer> {
  if (!isSafeMediaKey(key)) {
    throw Object.assign(new Error("NOT_FOUND"), { status: 404 });
  }
  return readFile(path.join(getEnv().MEDIA_ROOT, key));
}

export async function writeGeneratedImage(key: string, buffer: Buffer): Promise<void> {
  await mkdir(getEnv().MEDIA_ROOT, { recursive: true });
  await writeFile(path.join(getEnv().MEDIA_ROOT, key), buffer);
}
