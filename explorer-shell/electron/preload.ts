import { contextBridge, ipcRenderer } from "electron";

// A sandboxed preload cannot require local modules, so this entrypoint is deliberately
// self-contained. The same contract is exercised through preloadBridge.test.ts.
const allowedCommands = new Set([
  "workspace_snapshot", "storage_info", "create_project", "update_project",
  "delete_projects", "add_note", "update_note", "activate_note", "delete_notes",
  "add_tab", "add_links_tab", "update_tab_name", "update_tab", "delete_tabs",
  "move_tabs", "activate_tab", "add_links", "update_link", "select_link",
  "update_checked_links", "delete_links", "move_link", "select_path",
  "clear_selected_path", "update_checked_paths", "undo_last", "list_folder",
  "open_file", "open_folder", "open_url", "open_storage_folder", "preview_file",
  "watch_folder", "load_project_sort_mode", "save_project_sort_mode",
  "load_project_custom_order", "save_project_custom_order",
  "load_sidebar_collapsed", "save_sidebar_collapsed", "load_notes_custom_height",
  "save_notes_custom_height", "load_notes_maximized", "save_notes_maximized",
]);

contextBridge.exposeInMainWorld("workspaceTabs", {
  async invoke<T>(
    command: string,
    args: Record<string, unknown> = {},
  ): Promise<T> {
    if (!allowedCommands.has(command)) {
      throw new Error(`Unsupported renderer command: ${command}`);
    }
    return ipcRenderer.invoke("workspace:invoke", { command, args }) as Promise<T>;
  },
  chooseDirectory(defaultPath?: string): Promise<string | null> {
    return ipcRenderer.invoke("workspace:choose-directory", { defaultPath });
  },
  onFolderChanged(listener: (payload: { folder_path: string }) => void): () => void {
    const forward = (_event: Electron.IpcRendererEvent, payload: { folder_path: string }) => {
      listener(payload);
    };
    ipcRenderer.on("workspace:folder-changed", forward);
    return () => ipcRenderer.removeListener("workspace:folder-changed", forward);
  },
  async close(): Promise<void> {
    await ipcRenderer.invoke("workspace:close");
  },
});
