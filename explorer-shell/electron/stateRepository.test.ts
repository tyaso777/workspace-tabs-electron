import { mkdtemp, readFile, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { describe, expect, it } from "vitest";

import {
  JsonStateRepository,
  loadStorageLocation,
  resolveStorageLocation,
  type PersistedApplicationState,
} from "./stateRepository";

describe("resolveStorageLocation", () => {
  it("uses a data folder beside a portable executable", () => {
    expect(
      resolveStorageLocation({
        portableExecutableDirectory: "C:\\Apps\\WorkspaceTabs",
        userDataDirectory: "C:\\Users\\me\\AppData\\WorkspaceTabs",
      }),
    ).toEqual({
      mode: "portable",
      filePath: "C:\\Apps\\WorkspaceTabs\\data\\workspace.json",
    });
  });

  it("uses Electron userData when not running as a portable executable", () => {
    expect(
      resolveStorageLocation({
        userDataDirectory: "C:\\Users\\me\\AppData\\WorkspaceTabs",
      }),
    ).toEqual({
      mode: "appdata",
      filePath: "C:\\Users\\me\\AppData\\WorkspaceTabs\\workspace.json",
    });
  });

  it("uses an explicitly configured data directory", () => {
    expect(
      resolveStorageLocation({
        portableExecutableDirectory: "C:\\Apps\\WorkspaceTabs",
        userDataDirectory: "C:\\Users\\me\\AppData\\WorkspaceTabs",
        dataDirectory: "D:\\OA\\WorkspaceTabsData",
      }),
    ).toEqual({
      mode: "custom",
      filePath: "D:\\OA\\WorkspaceTabsData\\workspace.json",
    });
  });
});

describe("loadStorageLocation", () => {
  it("loads a relative data directory from the portable configuration", async () => {
    const executableDirectory = await mkdtemp(join(tmpdir(), "workspace-tabs-config-"));
    await writeFile(
      join(executableDirectory, "workspace-tabs.config.json"),
      JSON.stringify({ dataDirectory: "..\\shared-data" }),
      "utf8",
    );

    await expect(
      loadStorageLocation({
        portableExecutableDirectory: executableDirectory,
        userDataDirectory: join(executableDirectory, "appdata"),
      }),
    ).resolves.toEqual({
      mode: "custom",
      filePath: join(executableDirectory, "..", "shared-data", "workspace.json"),
    });
  });

  it("rejects an invalid configuration instead of silently using another location", async () => {
    const executableDirectory = await mkdtemp(join(tmpdir(), "workspace-tabs-config-"));
    await writeFile(
      join(executableDirectory, "workspace-tabs.config.json"),
      JSON.stringify({ dataDirectory: "" }),
      "utf8",
    );

    await expect(
      loadStorageLocation({
        portableExecutableDirectory: executableDirectory,
        userDataDirectory: join(executableDirectory, "appdata"),
      }),
    ).rejects.toThrow("dataDirectory must be a non-empty string");
  });
});

describe("JsonStateRepository", () => {
  it("round-trips application state", async () => {
    const directory = await mkdtemp(join(tmpdir(), "workspace-tabs-"));
    const filePath = join(directory, "nested", "workspace.json");
    const repository = new JsonStateRepository(filePath);
    const state: PersistedApplicationState = {
      version: 1,
      workspace: {
        projects: [],
        tabs: [],
        notes: [],
        links: [],
        recent_files: [],
        restored_session: null,
        can_undo: false,
        undo_kind: null,
      },
      settings: {
        projectSortMode: "created",
        projectCustomOrder: [],
        sidebarCollapsed: true,
        notesCustomHeight: 320,
        notesMaximized: false,
        windowWidth: 1200,
        windowHeight: 800,
      },
    };

    await repository.save(state);

    expect(await repository.load()).toEqual(state);
    expect(JSON.parse(await readFile(filePath, "utf8"))).toEqual(state);
  });

  it("rejects corrupt state without overwriting it", async () => {
    const directory = await mkdtemp(join(tmpdir(), "workspace-tabs-"));
    const filePath = join(directory, "workspace.json");
    const repository = new JsonStateRepository(filePath);
    await writeFile(filePath, "{broken", "utf8");

    await expect(repository.load()).rejects.toThrow("invalid workspace state");
    expect(await readFile(filePath, "utf8")).toBe("{broken");
  });
});
