import { mkdir, readFile, rename, writeFile } from "node:fs/promises";
import { dirname, join, resolve } from "node:path";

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
  mode: "portable" | "appdata" | "custom";
  filePath: string;
};

type StorageLocationOptions = {
  portableExecutableDirectory?: string;
  userDataDirectory: string;
  dataDirectory?: string;
};

export function resolveStorageLocation(options: StorageLocationOptions): StorageLocation {
  if (options.dataDirectory) {
    return {
      mode: "custom",
      filePath: join(options.dataDirectory, "workspace.json"),
    };
  }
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

export async function loadStorageLocation(
  options: Omit<StorageLocationOptions, "dataDirectory">,
): Promise<StorageLocation> {
  if (!options.portableExecutableDirectory) {
    return resolveStorageLocation(options);
  }

  const configPath = join(
    options.portableExecutableDirectory,
    "workspace-tabs.config.json",
  );
  let source: string;
  try {
    source = await readFile(configPath, "utf8");
  } catch (error) {
    if (isNodeError(error) && error.code === "ENOENT") {
      return resolveStorageLocation(options);
    }
    throw error;
  }

  let config: unknown;
  try {
    config = JSON.parse(source);
  } catch (error) {
    throw new Error(`invalid storage configuration at '${configPath}'`, {
      cause: error,
    });
  }
  if (
    !isRecord(config)
    || typeof config.dataDirectory !== "string"
    || config.dataDirectory.trim() === ""
  ) {
    throw new Error("dataDirectory must be a non-empty string");
  }
  return resolveStorageLocation({
    ...options,
    dataDirectory: resolve(
      options.portableExecutableDirectory,
      config.dataDirectory.trim(),
    ),
  });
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
