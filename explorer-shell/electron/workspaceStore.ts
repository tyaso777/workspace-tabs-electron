export type Project = {
  id: number;
  name: string;
  summary: string;
  active_tab_id: number | null;
  active_note_id: number | null;
};

export type FolderTab = {
  id: number;
  project_id: number;
  name: string;
  position: number;
  kind: "folder";
  folder_path: string;
  selected_path: string | null;
  checked_paths: string[];
};

export type LinksTab = {
  id: number;
  project_id: number;
  name: string;
  position: number;
  kind: "links";
  selected_link_id: number | null;
  checked_link_ids: number[];
};

export type WorkspaceTab = FolderTab | LinksTab;

export type WorkspaceSnapshot = {
  projects: Project[];
  tabs: WorkspaceTab[];
  notes: Array<{
    id: number;
    project_id: number;
    title: string;
    content: string;
    position: number;
  }>;
  links: Array<{
    id: number;
    tab_id: number;
    name: string;
    url: string;
    position: number;
  }>;
  recent_files: Array<{ project_id: number; path: string }>;
  restored_session: {
    project: Project;
    active_tab: WorkspaceTab | null;
    selected_path: string | null;
  } | null;
  can_undo: boolean;
  undo_kind: "delete_project" | "delete_tab" | "delete_note" | "delete_link" | null;
};

type CommandArguments = Record<string, unknown>;

const emptySnapshot = (): WorkspaceSnapshot => ({
  projects: [],
  tabs: [],
  notes: [],
  links: [],
  recent_files: [],
  restored_session: null,
  can_undo: false,
  undo_kind: null,
});

export class WorkspaceStore {
  private state = emptySnapshot();
  private nextProjectId = 1;
  private nextTabId = 1;

  snapshot(): WorkspaceSnapshot {
    return structuredClone(this.state);
  }

  invoke(command: string, args: CommandArguments = {}): WorkspaceSnapshot {
    if (command !== "create_project") {
      throw new Error(`Unsupported workspace command: ${command}`);
    }

    const project: Project = {
      id: this.nextProjectId++,
      name: String(args.name ?? ""),
      summary: String(args.summary ?? ""),
      active_tab_id: this.nextTabId,
      active_note_id: null,
    };
    const tab: FolderTab = {
      id: this.nextTabId++,
      project_id: project.id,
      name: "Folder",
      position: 0,
      kind: "folder",
      folder_path: "",
      selected_path: null,
      checked_paths: [],
    };
    this.state.projects.push(project);
    this.state.tabs.push(tab);
    this.state.restored_session = {
      project,
      active_tab: tab,
      selected_path: null,
    };
    return this.snapshot();
  }
}
