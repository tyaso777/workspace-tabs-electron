import { describe, expect, it } from "vitest";

import { WorkspaceStore } from "./workspaceStore";

describe("WorkspaceStore", () => {
  it("starts with an empty workspace", () => {
    const store = new WorkspaceStore();

    expect(store.snapshot()).toEqual({
      projects: [],
      tabs: [],
      notes: [],
      links: [],
      recent_files: [],
      restored_session: null,
      can_undo: false,
      undo_kind: null,
    });
  });

  it("creates a project with an active default folder tab", () => {
    const store = new WorkspaceStore();

    const snapshot = store.invoke("create_project", {
      name: "Electron",
      summary: "Desktop work",
    });

    expect(snapshot.projects).toEqual([
      {
        id: 1,
        name: "Electron",
        summary: "Desktop work",
        active_tab_id: 1,
        active_note_id: null,
      },
    ]);
    expect(snapshot.tabs).toEqual([
      {
        id: 1,
        project_id: 1,
        name: "Folder",
        position: 0,
        kind: "folder",
        folder_path: "",
        selected_path: null,
        checked_paths: [],
      },
    ]);
    expect(snapshot.restored_session?.project.id).toBe(1);
  });
});
