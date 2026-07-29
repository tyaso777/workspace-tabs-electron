import { mkdir, mkdtemp, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { describe, expect, it } from "vitest";

import {
  listFolder,
  previewFile,
  validateExternalUrl,
} from "./systemCommands";

describe("system commands", () => {
  it("lists folders before files with renderer-compatible fields", async () => {
    const directory = await mkdtemp(join(tmpdir(), "workspace-tabs-system-"));
    await mkdir(join(directory, "Folder"));
    await writeFile(join(directory, "zeta.txt"), "z", "utf8");
    await writeFile(join(directory, "alpha.txt"), "a", "utf8");

    expect(await listFolder(directory)).toEqual([
      { name: "Folder", path: join(directory, "Folder"), is_dir: true },
      { name: "alpha.txt", path: join(directory, "alpha.txt"), is_dir: false },
      { name: "zeta.txt", path: join(directory, "zeta.txt"), is_dir: false },
    ]);
  });

  it("previews text and marks large files as truncated", async () => {
    const directory = await mkdtemp(join(tmpdir(), "workspace-tabs-system-"));
    const filePath = join(directory, "large.txt");
    await writeFile(filePath, "a".repeat(70_000), "utf8");

    const preview = await previewFile(filePath);

    expect(preview).toMatchObject({
      path: filePath,
      truncated: true,
      message: null,
    });
    expect(preview.content).toHaveLength(65_536);
  });

  it("does not interpret binary files as text", async () => {
    const directory = await mkdtemp(join(tmpdir(), "workspace-tabs-system-"));
    const filePath = join(directory, "binary.dat");
    await writeFile(filePath, Buffer.from([1, 2, 0, 4]));

    await expect(previewFile(filePath)).resolves.toEqual({
      path: filePath,
      content: null,
      truncated: false,
      message: "Binary preview is not supported.",
    });
  });

  it("allows only complete HTTP and HTTPS URLs", () => {
    expect(validateExternalUrl("https://example.com/path").href).toBe(
      "https://example.com/path",
    );
    expect(() => validateExternalUrl("file:///C:/secret.txt")).toThrow(
      "URL must start with http:// or https://",
    );
    expect(() => validateExternalUrl("https://")).toThrow("Invalid URL");
  });
});
