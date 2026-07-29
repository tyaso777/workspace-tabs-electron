import { mkdir, readFile, rename, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";

import type { WorkspaceSnapshot } from "./workspaceStore";

export type ApplicationSettings = {
  projectSortMode: "custom" | "created" | "name";
  projectCustomOrder: number[];
  sidebarCollapsed: boolean;
  notesCustomHeight: number | null;
  notesMaximized: boolean;
  windowWidth: number | null;
  windowHeight: number | null;
};

export type PersistedApplicationState = {
  version: 1;
  workspace: WorkspaceSnapshot;
  settings: ApplicationSettings;
};

export type StorageLocation = {
  mode: "portable" | "appdata";
  filePath: string;
};

export function resolveStorageLocation(options: {
  portableExecutableDirectory?: string;
  userDataDirectory: string;
}): StorageLocation {
  if (options.portableExecutableDirectory) {
    return {
      mode: "portable",
      filePath: join(
        options.portableExecutableDirectory,
        "data",
        "workspace.json",
      ),
    };
  }
  return {
    mode: "appdata",
    filePath: join(options.userDataDirectory, "workspace.json"),
  };
}

export class JsonStateRepository {
  constructor(readonly filePath: string) {}

  async load(): Promise<PersistedApplicationState | null> {
    let source: string;
    try {
      source = await readFile(this.filePath, "utf8");
    } catch (error) {
      if (isNodeError(error) && error.code === "ENOENT") return null;
      throw error;
    }

    try {
      const value: unknown = JSON.parse(source);
      assertApplicationState(value);
      return value;
    } catch (error) {
      throw new Error(`invalid workspace state at '${this.filePath}'`, {
        cause: error,
      });
    }
  }

  async save(state: PersistedApplicationState): Promise<void> {
    assertApplicationState(state);
    await mkdir(dirname(this.filePath), { recursive: true });
    const temporaryPath = `${this.filePath}.${process.pid}.${Date.now()}.tmp`;
    await writeFile(temporaryPath, `${JSON.stringify(state, null, 2)}\n`, "utf8");
    await rename(temporaryPath, this.filePath);
  }
}

function assertApplicationState(value: unknown): asserts value is PersistedApplicationState {
  if (!isRecord(value) || value.version !== 1) {
    throw new Error("unsupported state version");
  }
  if (!isRecord(value.workspace)) throw new Error("workspace is missing");
  for (const key of ["projects", "tabs", "notes", "links", "recent_files"]) {
    if (!Array.isArray(value.workspace[key])) {
      throw new Error(`workspace.${key} must be an array`);
    }
  }
  if (!isRecord(value.settings)) throw new Error("settings are missing");
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isNodeError(error: unknown): error is NodeJS.ErrnoException {
  return error instanceof Error && "code" in error;
}
