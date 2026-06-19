/**
 * Local file storage for uploaded CVs.
 * Files are stored under UPLOAD_DIR (default ./uploads) outside of /public
 * so they are not publicly served; access goes through authenticated routes.
 */
import { promises as fs } from "fs";
import path from "path";
import crypto from "crypto";

const UPLOAD_DIR = process.env.UPLOAD_DIR || "uploads";

export function uploadRoot(): string {
  return path.isAbsolute(UPLOAD_DIR)
    ? UPLOAD_DIR
    : path.join(process.cwd(), UPLOAD_DIR);
}

export async function ensureUploadDir(userId: string): Promise<string> {
  const dir = path.join(uploadRoot(), userId);
  await fs.mkdir(dir, { recursive: true });
  return dir;
}

export async function saveFile(
  userId: string,
  originalName: string,
  buffer: Buffer,
): Promise<{ filePath: string; storedName: string }> {
  const dir = await ensureUploadDir(userId);
  const ext = path.extname(originalName) || "";
  const storedName = `${crypto.randomUUID()}${ext}`;
  const filePath = path.join(dir, storedName);
  await fs.writeFile(filePath, buffer);
  return { filePath, storedName };
}

export async function deleteFile(filePath: string): Promise<void> {
  try {
    await fs.unlink(filePath);
  } catch {
    // best-effort
  }
}

export async function readFile(filePath: string): Promise<Buffer> {
  return fs.readFile(filePath);
}
