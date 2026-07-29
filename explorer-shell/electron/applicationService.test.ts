import { mkdtemp } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { describe, expect, it } from "vitest";

import { WorkspaceApplicationService } from "./applicationService";
import { JsonStateRepository } from "./stateRepository";

describe("WorkspaceApplicationService", () => {
  it("persists workspace mutations and UI settings", async () => {
    const directory = await mkdtemp(join(tmpdir(), "workspace-tabs-service-"));
    const repository = new JsonStateRepository(join(directory, "workspace.json"));
    const service = await WorkspaceApplicationService.open(repository, {
      mode: "portable",
      filePath: repository.filePath,
    });

    await service.invoke("create_project", { name: "Persisted", summary: "yes" });
    await service.invoke("save_sidebar_collapsed", { collapsed: true });
    await service.invoke("save_project_sort_mode", { mode: "name" });
    await service.invoke("save_notes_custom_height", { height: 360 });

    const reloaded = await WorkspaceApplicationService.open(repository, {
      mode: "portable",
      filePath: repository.filePath,
    });

    expect(await reloaded.invoke("workspace_snapshot")).toMatchObject({
      projects: [{ name: "Persisted", summary: "yes" }],
      can_undo: false,
    });
    expect(await reloaded.invoke("load_sidebar_collapsed")).toBe(true);
    expect(await reloaded.invoke("load_project_sort_mode")).toBe("name");
    expect(await reloaded.invoke("load_notes_custom_height")).toBe(360);
  });

  it("reports its storage location using the renderer-compatible shape", async () => {
    const directory = await mkdtemp(join(tmpdir(), "workspace-tabs-service-"));
    const repository = new JsonStateRepository(join(directory, "workspace.json"));
    const service = await WorkspaceApplicationService.open(repository, {
      mode: "appdata",
      filePath: repository.filePath,
    });

    expect(await service.invoke("storage_info")).toEqual({
      mode: "appdata",
      database_path: repository.filePath,
    });
  });

  it("serializes concurrent state writes", async () => {
    const directory = await mkdtemp(join(tmpdir(), "workspace-tabs-service-"));
    const repository = new SlowRepository(join(directory, "workspace.json"));
    const service = await WorkspaceApplicationService.open(repository, {
      mode: "portable",
      filePath: repository.filePath,
    });

    await Promise.all([
      service.invoke("save_window_width", { width: 1300 }),
      service.invoke("save_window_height", { height: 900 }),
    ]);

    expect(repository.maximumConcurrentSaves).toBe(1);
    const reloaded = await WorkspaceApplicationService.open(repository, {
      mode: "portable",
      filePath: repository.filePath,
    });
    expect(await reloaded.invoke("load_window_width")).toBe(1300);
    expect(await reloaded.invoke("load_window_height")).toBe(900);
  });
});

class SlowRepository extends JsonStateRepository {
  concurrentSaves = 0;
  maximumConcurrentSaves = 0;

  override async save(state: Parameters<JsonStateRepository["save"]>[0]) {
    this.concurrentSaves += 1;
    this.maximumConcurrentSaves = Math.max(
      this.maximumConcurrentSaves,
      this.concurrentSaves,
    );
    await new Promise((resolve) => setTimeout(resolve, 20));
    try {
      await super.save(state);
    } finally {
      this.concurrentSaves -= 1;
    }
  }
}
