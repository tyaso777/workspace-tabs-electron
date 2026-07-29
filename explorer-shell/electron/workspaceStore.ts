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

export type ProjectNote = {
  id: number;
  project_id: number;
  title: string;
  content: string;
  position: number;
};

export type ProjectLink = {
  id: number;
  tab_id: number;
  name: string;
  url: string;
  position: number;
};

export type WorkspaceSnapshot = {
  projects: Project[];
  tabs: WorkspaceTab[];
  notes: ProjectNote[];
  links: ProjectLink[];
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
  private state: WorkspaceSnapshot;
  private undoState: WorkspaceSnapshot | null = null;
  private nextProjectId = 1;
  private nextTabId = 1;
  private nextNoteId = 1;
  private nextLinkId = 1;

  constructor(initialState: WorkspaceSnapshot = emptySnapshot()) {
    this.state = structuredClone(initialState);
    this.state.can_undo = false;
    this.state.undo_kind = null;
    this.updateNextIds();
    this.syncSession();
  }

  snapshot(): WorkspaceSnapshot {
    return structuredClone(this.state);
  }

  invoke(command: string, args: CommandArguments = {}): WorkspaceSnapshot {
    switch (command) {
      case "workspace_snapshot":
        return this.snapshot();
      case "create_project":
        this.createProject(args);
        break;
      case "update_project":
        this.updateProject(args);
        break;
      case "delete_projects":
        this.deleteProjects(args);
        break;
      case "add_note":
        this.addNote(args);
        break;
      case "update_note":
        this.updateNote(args);
        break;
      case "activate_note":
        this.activateNote(args);
        break;
      case "delete_notes":
        this.deleteNotes(args);
        break;
      case "add_tab":
        this.addFolderTab(args);
        break;
      case "add_links_tab":
        this.addLinksTab(args);
        break;
      case "update_tab_name":
        this.updateTabName(args);
        break;
      case "update_tab":
        this.updateFolderTab(args);
        break;
      case "delete_tabs":
        this.deleteTabs(args);
        break;
      case "move_tabs":
        this.moveTabs(args);
        break;
      case "activate_tab":
        this.activateTab(args);
        break;
      case "add_links":
        this.addLinks(args);
        break;
      case "update_link":
        this.updateLink(args);
        break;
      case "select_link":
        this.selectLink(args);
        break;
      case "update_checked_links":
        this.updateCheckedLinks(args);
        break;
      case "delete_links":
        this.deleteLinks(args);
        break;
      case "move_link":
        this.moveLink(args);
        break;
      case "select_path":
        this.selectPath(args);
        break;
      case "clear_selected_path":
        this.clearSelectedPath(args);
        break;
      case "update_checked_paths":
        this.updateCheckedPaths(args);
        break;
      case "record_opened_file":
        this.recordOpenedFile(args);
        break;
      case "undo_last":
        this.undo();
        break;
      default:
        throw new Error(`Unsupported workspace command: ${command}`);
    }
    this.syncSession();
    return this.snapshot();
  }

  private createProject(args: CommandArguments) {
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
    this.state.restored_session = { project, active_tab: tab, selected_path: null };
  }

  private updateProject(args: CommandArguments) {
    const project = this.project(numberArg(args, "projectId"));
    project.name = String(args.name ?? "");
    project.summary = String(args.summary ?? "");
  }

  private deleteProjects(args: CommandArguments) {
    const ids = numberArrayArg(args, "projectIds");
    this.beginUndo("delete_project");
    const tabIds = this.state.tabs
      .filter((tab) => ids.includes(tab.project_id))
      .map((tab) => tab.id);
    this.state.projects = this.state.projects.filter((project) => !ids.includes(project.id));
    this.state.tabs = this.state.tabs.filter((tab) => !ids.includes(tab.project_id));
    this.state.notes = this.state.notes.filter((note) => !ids.includes(note.project_id));
    this.state.links = this.state.links.filter((link) => !tabIds.includes(link.tab_id));
    this.state.recent_files = this.state.recent_files.filter(
      (file) => !ids.includes(file.project_id),
    );
    if (ids.includes(this.state.restored_session?.project.id ?? -1)) {
      this.setActiveProject(this.state.projects[0]?.id ?? null);
    }
  }

  private addNote(args: CommandArguments) {
    const project = this.project(numberArg(args, "projectId"));
    const siblings = this.notesFor(project.id);
    const note: ProjectNote = {
      id: this.nextNoteId++,
      project_id: project.id,
      title: String(args.title ?? ""),
      content: String(args.content ?? ""),
      position: siblings.length,
    };
    this.state.notes.push(note);
    project.active_note_id = note.id;
  }

  private updateNote(args: CommandArguments) {
    const projectId = numberArg(args, "projectId");
    const note = this.note(projectId, numberArg(args, "noteId"));
    note.title = String(args.title ?? "");
    note.content = String(args.content ?? "");
  }

  private activateNote(args: CommandArguments) {
    const project = this.project(numberArg(args, "projectId"));
    const note = this.note(project.id, numberArg(args, "noteId"));
    project.active_note_id = note.id;
    this.setActiveProject(project.id);
  }

  private deleteNotes(args: CommandArguments) {
    const project = this.project(numberArg(args, "projectId"));
    const ids = numberArrayArg(args, "noteIds");
    this.beginUndo("delete_note");
    this.state.notes = this.state.notes.filter(
      (note) => note.project_id !== project.id || !ids.includes(note.id),
    );
    this.normalizePositions(this.notesFor(project.id));
    if (project.active_note_id !== null && ids.includes(project.active_note_id)) {
      project.active_note_id = this.notesFor(project.id)[0]?.id ?? null;
    }
  }

  private addFolderTab(args: CommandArguments) {
    const project = this.project(numberArg(args, "projectId"));
    const tab: FolderTab = {
      id: this.nextTabId++,
      project_id: project.id,
      name: String(args.name ?? ""),
      position: this.tabsFor(project.id).length,
      kind: "folder",
      folder_path: String(args.folderPath ?? ""),
      selected_path: null,
      checked_paths: [],
    };
    this.state.tabs.push(tab);
    project.active_tab_id = tab.id;
    this.setActiveProject(project.id);
  }

  private addLinksTab(args: CommandArguments) {
    const project = this.project(numberArg(args, "projectId"));
    const tab: LinksTab = {
      id: this.nextTabId++,
      project_id: project.id,
      name: String(args.name ?? ""),
      position: this.tabsFor(project.id).length,
      kind: "links",
      selected_link_id: null,
      checked_link_ids: [],
    };
    this.state.tabs.push(tab);
    project.active_tab_id = tab.id;
    this.setActiveProject(project.id);
  }

  private updateTabName(args: CommandArguments) {
    this.tab(numberArg(args, "projectId"), numberArg(args, "tabId")).name =
      String(args.name ?? "");
  }

  private updateFolderTab(args: CommandArguments) {
    const tab = this.tab(numberArg(args, "projectId"), numberArg(args, "tabId"));
    if (tab.kind !== "folder") throw new Error("Links tabs do not have a folder");
    tab.name = String(args.name ?? "");
    tab.folder_path = String(args.folderPath ?? "");
    tab.selected_path = null;
    tab.checked_paths = [];
  }

  private deleteTabs(args: CommandArguments) {
    const project = this.project(numberArg(args, "projectId"));
    const ids = numberArrayArg(args, "tabIds");
    this.beginUndo("delete_tab");
    this.state.tabs = this.state.tabs.filter(
      (tab) => tab.project_id !== project.id || !ids.includes(tab.id),
    );
    this.state.links = this.state.links.filter((link) => !ids.includes(link.tab_id));
    this.normalizePositions(this.tabsFor(project.id));
    if (project.active_tab_id !== null && ids.includes(project.active_tab_id)) {
      project.active_tab_id = this.tabsFor(project.id)[0]?.id ?? null;
    }
  }

  private moveTabs(args: CommandArguments) {
    const projectId = numberArg(args, "projectId");
    const ids = numberArrayArg(args, "tabIds");
    const siblings = this.tabsFor(projectId);
    const moving = siblings.filter((tab) => ids.includes(tab.id));
    const remaining = siblings.filter((tab) => !ids.includes(tab.id));
    remaining.splice(clampIndex(numberArg(args, "targetIndex"), remaining.length), 0, ...moving);
    this.replaceTabsFor(projectId, remaining);
  }

  private activateTab(args: CommandArguments) {
    const project = this.project(numberArg(args, "projectId"));
    const tab = this.tab(project.id, numberArg(args, "tabId"));
    project.active_tab_id = tab.id;
    this.setActiveProject(project.id);
  }

  private addLinks(args: CommandArguments) {
    const tab = this.linksTab(numberArg(args, "projectId"), numberArg(args, "tabId"));
    const inputs = Array.isArray(args.links) ? args.links : [];
    for (const input of inputs) {
      const value = input as Record<string, unknown>;
      this.state.links.push({
        id: this.nextLinkId++,
        tab_id: tab.id,
        name: String(value.name ?? ""),
        url: String(value.url ?? ""),
        position: this.linksFor(tab.id).length,
      });
    }
  }

  private updateLink(args: CommandArguments) {
    const tab = this.linksTab(numberArg(args, "projectId"), numberArg(args, "tabId"));
    const link = this.link(tab.id, numberArg(args, "linkId"));
    link.name = String(args.name ?? "");
    link.url = String(args.url ?? "");
  }

  private selectLink(args: CommandArguments) {
    const tab = this.linksTab(numberArg(args, "projectId"), numberArg(args, "tabId"));
    const linkId = optionalNumberArg(args, "linkId");
    if (linkId !== null) this.link(tab.id, linkId);
    tab.selected_link_id = linkId;
  }

  private updateCheckedLinks(args: CommandArguments) {
    const tab = this.linksTab(numberArg(args, "projectId"), numberArg(args, "tabId"));
    const ids = numberArrayArg(args, "linkIds");
    for (const id of ids) this.link(tab.id, id);
    tab.checked_link_ids = [...ids];
  }

  private deleteLinks(args: CommandArguments) {
    const tab = this.linksTab(numberArg(args, "projectId"), numberArg(args, "tabId"));
    const ids = numberArrayArg(args, "linkIds");
    this.beginUndo("delete_link");
    this.state.links = this.state.links.filter(
      (link) => link.tab_id !== tab.id || !ids.includes(link.id),
    );
    this.normalizePositions(this.linksFor(tab.id));
    tab.checked_link_ids = tab.checked_link_ids.filter((id) => !ids.includes(id));
    if (tab.selected_link_id !== null && ids.includes(tab.selected_link_id)) {
      tab.selected_link_id = null;
    }
  }

  private moveLink(args: CommandArguments) {
    const tab = this.linksTab(numberArg(args, "projectId"), numberArg(args, "tabId"));
    const linkId = numberArg(args, "linkId");
    const siblings = this.linksFor(tab.id);
    const moving = this.link(tab.id, linkId);
    const remaining = siblings.filter((link) => link.id !== linkId);
    remaining.splice(clampIndex(numberArg(args, "targetIndex"), remaining.length), 0, moving);
    this.replaceLinksFor(tab.id, remaining);
  }

  private selectPath(args: CommandArguments) {
    const tab = this.folderTab(numberArg(args, "projectId"), numberArg(args, "tabId"));
    tab.selected_path = String(args.path ?? "");
    this.activateTab(args);
  }

  private clearSelectedPath(args: CommandArguments) {
    this.folderTab(numberArg(args, "projectId"), numberArg(args, "tabId")).selected_path = null;
  }

  private updateCheckedPaths(args: CommandArguments) {
    const tab = this.folderTab(numberArg(args, "projectId"), numberArg(args, "tabId"));
    tab.checked_paths = stringArrayArg(args, "paths");
  }

  private recordOpenedFile(args: CommandArguments) {
    const projectId = numberArg(args, "projectId");
    this.project(projectId);
    const path = String(args.path ?? "");
    this.state.recent_files = [
      { project_id: projectId, path },
      ...this.state.recent_files.filter(
        (file) => file.project_id !== projectId || file.path !== path,
      ),
    ].slice(0, 20);
  }

  private beginUndo(kind: NonNullable<WorkspaceSnapshot["undo_kind"]>) {
    this.undoState = structuredClone(this.state);
    this.state.can_undo = true;
    this.state.undo_kind = kind;
  }

  private undo() {
    if (!this.undoState) throw new Error("nothing to undo");
    this.state = this.undoState;
    this.undoState = null;
    this.state.can_undo = false;
    this.state.undo_kind = null;
    this.updateNextIds();
  }

  private syncSession() {
    const activeId = this.state.restored_session?.project.id;
    const project = this.state.projects.find((candidate) => candidate.id === activeId)
      ?? this.state.projects[0];
    if (!project) {
      this.state.restored_session = null;
      return;
    }
    const activeTab = this.state.tabs.find((tab) => tab.id === project.active_tab_id) ?? null;
    this.state.restored_session = {
      project,
      active_tab: activeTab,
      selected_path: activeTab?.kind === "folder" ? activeTab.selected_path : null,
    };
  }

  private setActiveProject(projectId: number | null) {
    if (projectId === null) {
      this.state.restored_session = null;
      return;
    }
    const project = this.project(projectId);
    const tab = this.state.tabs.find((candidate) => candidate.id === project.active_tab_id) ?? null;
    this.state.restored_session = {
      project,
      active_tab: tab,
      selected_path: tab?.kind === "folder" ? tab.selected_path : null,
    };
  }

  private project(id: number) {
    const project = this.state.projects.find((candidate) => candidate.id === id);
    if (!project) throw new Error(`Project ${id} was not found`);
    return project;
  }

  private tab(projectId: number, id: number) {
    const tab = this.state.tabs.find(
      (candidate) => candidate.id === id && candidate.project_id === projectId,
    );
    if (!tab) throw new Error(`Tab ${id} was not found`);
    return tab;
  }

  private folderTab(projectId: number, id: number) {
    const tab = this.tab(projectId, id);
    if (tab.kind !== "folder") throw new Error(`Tab ${id} is not a folder tab`);
    return tab;
  }

  private linksTab(projectId: number, id: number) {
    const tab = this.tab(projectId, id);
    if (tab.kind !== "links") throw new Error(`Tab ${id} is not a links tab`);
    return tab;
  }

  private note(projectId: number, id: number) {
    const note = this.state.notes.find(
      (candidate) => candidate.id === id && candidate.project_id === projectId,
    );
    if (!note) throw new Error(`Note ${id} was not found`);
    return note;
  }

  private link(tabId: number, id: number) {
    const link = this.state.links.find(
      (candidate) => candidate.id === id && candidate.tab_id === tabId,
    );
    if (!link) throw new Error(`Link ${id} was not found`);
    return link;
  }

  private tabsFor(projectId: number) {
    return this.state.tabs
      .filter((tab) => tab.project_id === projectId)
      .sort((left, right) => left.position - right.position);
  }

  private notesFor(projectId: number) {
    return this.state.notes
      .filter((note) => note.project_id === projectId)
      .sort((left, right) => left.position - right.position);
  }

  private linksFor(tabId: number) {
    return this.state.links
      .filter((link) => link.tab_id === tabId)
      .sort((left, right) => left.position - right.position);
  }

  private replaceTabsFor(projectId: number, tabs: WorkspaceTab[]) {
    this.normalizePositions(tabs);
    const others = this.state.tabs.filter((tab) => tab.project_id !== projectId);
    this.state.tabs = [...others, ...tabs];
  }

  private replaceLinksFor(tabId: number, links: ProjectLink[]) {
    this.normalizePositions(links);
    const others = this.state.links.filter((link) => link.tab_id !== tabId);
    this.state.links = [...others, ...links];
  }

  private normalizePositions(items: Array<{ position: number }>) {
    items.forEach((item, index) => {
      item.position = index;
    });
  }

  private updateNextIds() {
    this.nextProjectId = nextId(this.state.projects);
    this.nextTabId = nextId(this.state.tabs);
    this.nextNoteId = nextId(this.state.notes);
    this.nextLinkId = nextId(this.state.links);
  }
}

function numberArg(args: CommandArguments, key: string): number {
  const value = args[key];
  if (typeof value !== "number" || !Number.isInteger(value)) {
    throw new Error(`${key} must be an integer`);
  }
  return value;
}

function optionalNumberArg(args: CommandArguments, key: string): number | null {
  const value = args[key];
  return value === null || value === undefined ? null : numberArg(args, key);
}

function numberArrayArg(args: CommandArguments, key: string): number[] {
  const value = args[key];
  if (!Array.isArray(value) || value.some((item) => typeof item !== "number")) {
    throw new Error(`${key} must be an array of numbers`);
  }
  return [...value] as number[];
}

function stringArrayArg(args: CommandArguments, key: string): string[] {
  const value = args[key];
  if (!Array.isArray(value) || value.some((item) => typeof item !== "string")) {
    throw new Error(`${key} must be an array of strings`);
  }
  return [...value] as string[];
}

function clampIndex(index: number, length: number) {
  return Math.max(0, Math.min(index, length));
}

function nextId(items: Array<{ id: number }>) {
  return Math.max(0, ...items.map((item) => item.id)) + 1;
}
