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

  it("manages projects and restores a bulk deletion", () => {
    const store = new WorkspaceStore();
    store.invoke("create_project", { name: "First", summary: "" });
    store.invoke("create_project", { name: "Second", summary: "before" });

    let snapshot = store.invoke("update_project", {
      projectId: 2,
      name: "Updated",
      summary: "after",
    });
    expect(snapshot.projects[1]).toMatchObject({ name: "Updated", summary: "after" });

    snapshot = store.invoke("delete_projects", { projectIds: [1, 2] });
    expect(snapshot.projects).toEqual([]);
    expect(snapshot).toMatchObject({ can_undo: true, undo_kind: "delete_project" });

    snapshot = store.invoke("undo_last");
    expect(snapshot.projects.map((project) => project.name)).toEqual(["First", "Updated"]);
    expect(snapshot.can_undo).toBe(false);
  });

  it("manages folder and links tabs including ordering and undo", () => {
    const store = projectStore();

    store.invoke("update_tab", {
      projectId: 1,
      tabId: 1,
      name: "Source",
      folderPath: "C:\\source",
    });
    store.invoke("add_links_tab", { projectId: 1, name: "References" });
    store.invoke("add_tab", {
      projectId: 1,
      name: "Output",
      folderPath: "C:\\output",
    });

    let snapshot = store.invoke("move_tabs", {
      projectId: 1,
      tabIds: [3],
      targetIndex: 0,
    });
    expect(snapshot.tabs.map((tab) => tab.name)).toEqual(["Output", "Source", "References"]);

    snapshot = store.invoke("delete_tabs", { projectId: 1, tabIds: [1, 2] });
    expect(snapshot.tabs.map((tab) => tab.id)).toEqual([3]);
    expect(snapshot.undo_kind).toBe("delete_tab");

    snapshot = store.invoke("undo_last");
    expect(snapshot.tabs.map((tab) => tab.id).sort()).toEqual([1, 2, 3]);
  });

  it("manages notes and restores deleted notes", () => {
    const store = projectStore();
    store.invoke("add_note", { projectId: 1, title: "One", content: "first" });
    store.invoke("add_note", { projectId: 1, title: "Two", content: "second" });
    store.invoke("update_note", {
      projectId: 1,
      noteId: 1,
      title: "Updated",
      content: "body",
    });
    store.invoke("activate_note", { projectId: 1, noteId: 1 });

    let snapshot = store.invoke("delete_notes", { projectId: 1, noteIds: [1, 2] });
    expect(snapshot.notes).toEqual([]);
    expect(snapshot.undo_kind).toBe("delete_note");

    snapshot = store.invoke("undo_last");
    expect(snapshot.notes.map((note) => note.title)).toEqual(["Updated", "Two"]);
    expect(snapshot.projects[0].active_note_id).toBe(1);
  });

  it("manages links, selection, ordering, and undo", () => {
    const store = projectStore();
    store.invoke("add_links_tab", { projectId: 1, name: "Links" });
    store.invoke("add_links", {
      projectId: 1,
      tabId: 2,
      links: [
        { name: "OpenAI", url: "https://openai.com" },
        { name: "GitHub", url: "https://github.com" },
      ],
    });
    store.invoke("update_link", {
      projectId: 1,
      tabId: 2,
      linkId: 1,
      name: "OpenAI API",
      url: "https://platform.openai.com",
    });
    store.invoke("select_link", { projectId: 1, tabId: 2, linkId: 1 });
    store.invoke("update_checked_links", { projectId: 1, tabId: 2, linkIds: [1, 2] });

    let snapshot = store.invoke("move_link", {
      projectId: 1,
      tabId: 2,
      linkId: 2,
      targetIndex: 0,
    });
    expect(snapshot.links.map((link) => link.name)).toEqual(["GitHub", "OpenAI API"]);

    snapshot = store.invoke("delete_links", { projectId: 1, tabId: 2, linkIds: [1, 2] });
    expect(snapshot.links).toEqual([]);
    snapshot = store.invoke("undo_last");
    expect(snapshot.links).toHaveLength(2);
  });

  it("restores folder selection and recent files", () => {
    const store = projectStore();
    store.invoke("select_path", {
      projectId: 1,
      tabId: 1,
      path: "C:\\source\\one.txt",
    });
    store.invoke("update_checked_paths", {
      projectId: 1,
      tabId: 1,
      paths: ["C:\\source\\one.txt", "C:\\source\\two.txt"],
    });
    let snapshot = store.invoke("record_opened_file", {
      projectId: 1,
      path: "C:\\source\\one.txt",
    });

    expect(snapshot.tabs[0]).toMatchObject({
      selected_path: "C:\\source\\one.txt",
      checked_paths: ["C:\\source\\one.txt", "C:\\source\\two.txt"],
    });
    expect(snapshot.recent_files).toEqual([
      { project_id: 1, path: "C:\\source\\one.txt" },
    ]);

    snapshot = store.invoke("clear_selected_path", { projectId: 1, tabId: 1 });
    expect(snapshot.tabs[0]).toMatchObject({ selected_path: null });
  });
});

function projectStore() {
  const store = new WorkspaceStore();
  store.invoke("create_project", { name: "Project", summary: "" });
  return store;
}
