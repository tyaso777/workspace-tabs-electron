import { mkdtemp, readFile, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { describe, expect, it } from "vitest";

import {
  JsonStateRepository,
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
