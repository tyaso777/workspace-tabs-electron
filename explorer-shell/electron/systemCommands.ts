import { open, readdir, stat } from "node:fs/promises";
import { join } from "node:path";

const PREVIEW_LIMIT = 65_536;

export type FileEntry = {
  name: string;
  path: string;
  is_dir: boolean;
};

export type FilePreview = {
  path: string;
  content: string | null;
  truncated: boolean;
  message: string | null;
};

export async function listFolder(folderPath: string): Promise<FileEntry[]> {
  await ensureDirectory(folderPath);
  const entries = await readdir(folderPath, { withFileTypes: true });
  return entries
    .filter((entry) => entry.isDirectory() || entry.isFile())
    .map((entry) => ({
      name: entry.name,
      path: join(folderPath, entry.name),
      is_dir: entry.isDirectory(),
    }))
    .sort((left, right) => {
      if (left.is_dir !== right.is_dir) return left.is_dir ? -1 : 1;
      return left.name.localeCompare(right.name, undefined, { sensitivity: "base" });
    });
}

export async function previewFile(filePath: string): Promise<FilePreview> {
  try {
    await ensureFile(filePath);
    const handle = await open(filePath, "r");
    try {
      const buffer = Buffer.alloc(PREVIEW_LIMIT + 1);
      const { bytesRead } = await handle.read(buffer, 0, buffer.length, 0);
      const sample = buffer.subarray(0, Math.min(bytesRead, PREVIEW_LIMIT));
      if (sample.includes(0)) {
        return {
          path: filePath,
          content: null,
          truncated: false,
          message: "Binary preview is not supported.",
        };
      }
      return {
        path: filePath,
        content: sample.toString("utf8"),
        truncated: bytesRead > PREVIEW_LIMIT,
        message: null,
      };
    } finally {
      await handle.close();
    }
  } catch (error) {
    return {
      path: filePath,
      content: null,
      truncated: false,
      message: error instanceof Error ? error.message : String(error),
    };
  }
}

export function validateExternalUrl(value: string): URL {
  if (!value.startsWith("http://") && !value.startsWith("https://")) {
    throw new Error("URL must start with http:// or https://");
  }
  const url = new URL(value);
  if (!url.hostname) throw new Error("Invalid URL");
  return url;
}

export async function ensureDirectory(folderPath: string): Promise<void> {
  const metadata = await stat(folderPath);
  if (!metadata.isDirectory()) throw new Error(`Not a folder: '${folderPath}'`);
}

export async function ensureFile(filePath: string): Promise<void> {
  const metadata = await stat(filePath);
  if (!metadata.isFile()) throw new Error(`Not a file: '${filePath}'`);
}
