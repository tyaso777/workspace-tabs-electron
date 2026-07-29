export const allowedRendererCommands = new Set([
  "workspace_snapshot",
  "storage_info",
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
  "undo_last",
  "list_folder",
  "open_file",
  "open_folder",
  "open_url",
  "open_storage_folder",
  "preview_file",
  "watch_folder",
  "load_project_sort_mode",
  "save_project_sort_mode",
  "load_project_custom_order",
  "save_project_custom_order",
  "load_sidebar_collapsed",
  "save_sidebar_collapsed",
  "load_notes_custom_height",
  "save_notes_custom_height",
  "load_notes_maximized",
  "save_notes_maximized",
]);

type FolderChangedPayload = { folder_path: string };

type IpcRendererAdapter = {
  invoke(channel: string, payload?: unknown): Promise<unknown>;
  on(channel: string, listener: (event: unknown, payload: FolderChangedPayload) => void): void;
  removeListener(
    channel: string,
    listener: (event: unknown, payload: FolderChangedPayload) => void,
  ): void;
};

export function createPreloadBridge(ipc: IpcRendererAdapter) {
  return {
    async invoke<T>(
      command: string,
      args: Record<string, unknown> = {},
    ): Promise<T> {
      if (!allowedRendererCommands.has(command)) {
        throw new Error(`Unsupported renderer command: ${command}`);
      }
      return ipc.invoke("workspace:invoke", { command, args }) as Promise<T>;
    },

    chooseDirectory(defaultPath?: string): Promise<string | null> {
      return ipc.invoke("workspace:choose-directory", { defaultPath }) as Promise<string | null>;
    },

    onFolderChanged(listener: (payload: FolderChangedPayload) => void): () => void {
      const forward = (_event: unknown, payload: FolderChangedPayload) => listener(payload);
      ipc.on("workspace:folder-changed", forward);
      return () => ipc.removeListener("workspace:folder-changed", forward);
    },

    async close(): Promise<void> {
      await ipc.invoke("workspace:close");
    },
  };
}
