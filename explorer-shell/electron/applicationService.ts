import {
  JsonStateRepository,
  type ApplicationSettings,
  type StorageLocation,
} from "./stateRepository";
import { WorkspaceStore } from "./workspaceStore";

const defaultSettings = (): ApplicationSettings => ({
  projectSortMode: "custom",
  projectCustomOrder: [],
  sidebarCollapsed: false,
  notesCustomHeight: null,
  notesMaximized: false,
  windowWidth: null,
  windowHeight: null,
});

const workspaceCommands = new Set([
  "workspace_snapshot",
  "create_project",
  "update_project",
  "delete_projects",
  "add_note",
  "update_note",
  "activate_note",
  "delete_notes",
  "add_tab",
  "add_links_tab",
  "update_tab_name",
  "update_tab",
  "delete_tabs",
  "move_tabs",
  "activate_tab",
  "add_links",
  "update_link",
  "select_link",
  "update_checked_links",
  "delete_links",
  "move_link",
  "select_path",
  "clear_selected_path",
  "update_checked_paths",
  "record_opened_file",
  "undo_last",
]);

export class WorkspaceApplicationService {
  private persistenceQueue: Promise<void> = Promise.resolve();

  private constructor(
    private readonly repository: JsonStateRepository,
    private readonly location: StorageLocation,
    private readonly store: WorkspaceStore,
    private readonly settings: ApplicationSettings,
  ) {}

  static async open(
    repository: JsonStateRepository,
    location: StorageLocation,
  ): Promise<WorkspaceApplicationService> {
    const persisted = await repository.load();
    return new WorkspaceApplicationService(
      repository,
      location,
      new WorkspaceStore(persisted?.workspace),
      persisted?.settings ?? defaultSettings(),
    );
  }

  async invoke(command: string, args: Record<string, unknown> = {}): Promise<unknown> {
    if (workspaceCommands.has(command)) {
      const snapshot = this.store.invoke(command, args);
      if (command !== "workspace_snapshot") await this.persist();
      return snapshot;
    }

    switch (command) {
      case "storage_info":
        return {
          mode: this.location.mode,
          database_path: this.location.filePath,
        };
      case "load_project_sort_mode":
        return this.settings.projectSortMode;
      case "save_project_sort_mode":
        this.settings.projectSortMode = sortMode(args.mode);
        break;
      case "load_project_custom_order":
        return [...this.settings.projectCustomOrder];
      case "save_project_custom_order":
        this.settings.projectCustomOrder = numberArray(args.projectIds);
        break;
      case "load_sidebar_collapsed":
        return this.settings.sidebarCollapsed;
      case "save_sidebar_collapsed":
        this.settings.sidebarCollapsed = Boolean(args.collapsed);
        break;
      case "load_notes_custom_height":
        return this.settings.notesCustomHeight;
      case "save_notes_custom_height":
        this.settings.notesCustomHeight = nullableNumber(args.height);
        break;
      case "load_notes_maximized":
        return this.settings.notesMaximized;
      case "save_notes_maximized":
        this.settings.notesMaximized = Boolean(args.maximized);
        break;
      case "load_window_width":
        return this.settings.windowWidth;
      case "save_window_width":
        this.settings.windowWidth = clampedNumber(args.width, 640, 3840);
        break;
      case "load_window_height":
        return this.settings.windowHeight;
      case "save_window_height":
        this.settings.windowHeight = clampedNumber(args.height, 560, 2160);
        break;
      default:
        throw new Error(`Unsupported application command: ${command}`);
    }

    await this.persist();
    return null;
  }

  private persist() {
    const write = this.persistenceQueue
      .catch(() => undefined)
      .then(() => this.repository.save({
        version: 1,
        workspace: this.store.snapshot(),
        settings: structuredClone(this.settings),
      }));
    this.persistenceQueue = write;
    return write;
  }
}

function sortMode(value: unknown): ApplicationSettings["projectSortMode"] {
  if (value === "custom" || value === "created" || value === "name") return value;
  throw new Error("Invalid project sort mode");
}

function numberArray(value: unknown): number[] {
  if (!Array.isArray(value) || value.some((item) => typeof item !== "number")) {
    throw new Error("Expected an array of numbers");
  }
  return [...value] as number[];
}

function nullableNumber(value: unknown): number | null {
  if (value === null || value === undefined) return null;
  if (typeof value !== "number" || !Number.isFinite(value)) {
    throw new Error("Expected a number or null");
  }
  return value;
}

function clampedNumber(value: unknown, minimum: number, maximum: number): number {
  if (typeof value !== "number" || !Number.isFinite(value)) {
    throw new Error("Expected a number");
  }
  return Math.round(Math.max(minimum, Math.min(maximum, value)));
}
