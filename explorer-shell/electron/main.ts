import { watch, type FSWatcher } from "node:fs";
import { dirname, join } from "node:path";

import {
  app,
  BrowserWindow,
  dialog,
  ipcMain,
  Menu,
  shell,
  type IpcMainInvokeEvent,
} from "electron";

import { WorkspaceApplicationService } from "./applicationService";
import { allowedRendererCommands } from "./preloadBridge";
import {
  JsonStateRepository,
  loadStorageLocation,
} from "./stateRepository";
import { secureWebPreferences } from "./securityPolicy";
import {
  ensureDirectory,
  ensureFile,
  listFolder,
  previewFile,
  validateExternalUrl,
} from "./systemCommands";

type InvokeRequest = {
  command: string;
  args?: Record<string, unknown>;
};

class FolderWatcher {
  private watcher: FSWatcher | null = null;
  private folderPath = "";

  update(folderPath: string, window: BrowserWindow): void {
    if (folderPath === this.folderPath) return;
    this.close();
    this.folderPath = folderPath;
    if (!folderPath) return;
    this.watcher = watch(folderPath, () => {
      if (!window.isDestroyed()) {
        window.webContents.send("workspace:folder-changed", {
          folder_path: folderPath,
        });
      }
    });
    this.watcher.on("error", () => this.close());
  }

  close(): void {
    this.watcher?.close();
    this.watcher = null;
    this.folderPath = "";
  }
}

let mainWindow: BrowserWindow | null = null;
const folderWatcher = new FolderWatcher();

if (!app.requestSingleInstanceLock()) {
  app.quit();
} else {
  app.on("second-instance", () => {
    if (!mainWindow) return;
    if (mainWindow.isMinimized()) mainWindow.restore();
    mainWindow.show();
    mainWindow.focus();
  });

  app.whenReady().then(start).catch((error: unknown) => {
    const message = error instanceof Error ? error.stack ?? error.message : String(error);
    dialog.showErrorBox("WorkspaceTabs failed to start", message);
    app.quit();
  });
}

async function start(): Promise<void> {
  Menu.setApplicationMenu(null);
  const location = await loadStorageLocation({
    portableExecutableDirectory: process.env.PORTABLE_EXECUTABLE_DIR,
    userDataDirectory: app.getPath("userData"),
  });
  const repository = new JsonStateRepository(location.filePath);
  const service = await WorkspaceApplicationService.open(repository, location);
  registerIpc(service, location.filePath);

  const savedWidth = await service.invoke("load_window_width");
  const savedHeight = await service.invoke("load_window_height");
  mainWindow = createWindow(
    typeof savedWidth === "number" ? savedWidth : 1180,
    typeof savedHeight === "number" ? savedHeight : 800,
  );

  let closeReady = false;
  let closeInProgress = false;
  mainWindow.on("close", (event) => {
    if (closeReady || !mainWindow || mainWindow.isDestroyed()) return;
    event.preventDefault();
    if (closeInProgress) return;
    closeInProgress = true;
    const window = mainWindow;
    const [width, height] = window.getSize();
    Promise.all([
      service.invoke("save_window_width", { width }),
      service.invoke("save_window_height", { height }),
    ]).catch((error: unknown) => {
      const message = error instanceof Error ? error.message : String(error);
      dialog.showErrorBox("WorkspaceTabs could not save the window size", message);
    }).finally(() => {
      closeReady = true;
      if (!window.isDestroyed()) window.close();
    });
  });
  mainWindow.on("closed", () => {
    folderWatcher.close();
    mainWindow = null;
  });

  if (app.isPackaged || process.env.WORKSPACE_TABS_TEST_DIST === "1") {
    await mainWindow.loadFile(join(__dirname, "..", "dist", "index.html"));
  } else {
    await mainWindow.loadURL("http://127.0.0.1:1420");
  }

  app.on("activate", () => {
    if (BrowserWindow.getAllWindows().length === 0) void start();
  });
}

function createWindow(width: number, height: number): BrowserWindow {
  const window = new BrowserWindow({
    title: "WorkspaceTabs",
    width,
    height,
    minWidth: 640,
    minHeight: 560,
    show: false,
    webPreferences: secureWebPreferences(join(__dirname, "preload.js")),
  });

  window.once("ready-to-show", () => window.show());
  window.webContents.setWindowOpenHandler(() => ({ action: "deny" }));
  window.webContents.on("will-navigate", (event) => event.preventDefault());
  return window;
}

function registerIpc(
  service: WorkspaceApplicationService,
  storageFilePath: string,
): void {
  ipcMain.handle(
    "workspace:invoke",
    async (event: IpcMainInvokeEvent, request: InvokeRequest) => {
      const window = BrowserWindow.fromWebContents(event.sender);
      if (!window) throw new Error("Workspace window was not found");
      return dispatchCommand(request, service, storageFilePath, window);
    },
  );

  ipcMain.handle(
    "workspace:choose-directory",
    async (event: IpcMainInvokeEvent, payload: { defaultPath?: string }) => {
      const window = BrowserWindow.fromWebContents(event.sender);
      if (!window) throw new Error("Workspace window was not found");
      const result = await dialog.showOpenDialog(window, {
        properties: ["openDirectory"],
        defaultPath: payload?.defaultPath,
      });
      return result.canceled ? null : result.filePaths[0] ?? null;
    },
  );

  ipcMain.handle("workspace:close", (event: IpcMainInvokeEvent) => {
    BrowserWindow.fromWebContents(event.sender)?.close();
  });
}

async function dispatchCommand(
  request: InvokeRequest,
  service: WorkspaceApplicationService,
  storageFilePath: string,
  window: BrowserWindow,
): Promise<unknown> {
  const command = request?.command;
  const args = request?.args ?? {};
  if (!allowedRendererCommands.has(command)) {
    throw new Error(`Unsupported renderer command: ${command}`);
  }

  switch (command) {
    case "list_folder":
      return listFolder(stringArgument(args, "folderPath"));
    case "preview_file":
      return previewFile(stringArgument(args, "path"));
    case "open_file": {
      const path = stringArgument(args, "path");
      await ensureFile(path);
      await openPath(path);
      return service.invoke("record_opened_file", {
        projectId: args.projectId,
        path,
      });
    }
    case "open_folder": {
      const path = stringArgument(args, "folderPath");
      await ensureDirectory(path);
      await openPath(path);
      return null;
    }
    case "open_url":
      await shell.openExternal(validateExternalUrl(stringArgument(args, "url")).href);
      return null;
    case "open_storage_folder":
      await ensureDirectory(dirname(storageFilePath));
      await openPath(dirname(storageFilePath));
      return null;
    case "watch_folder":
      folderWatcher.update(stringArgument(args, "folderPath"), window);
      return null;
    default:
      return service.invoke(command, args);
  }
}

async function openPath(path: string): Promise<void> {
  const error = await shell.openPath(path);
  if (error) throw new Error(error);
}

function stringArgument(args: Record<string, unknown>, name: string): string {
  const value = args[name];
  if (typeof value !== "string") throw new Error(`${name} must be a string`);
  return value;
}

app.on("window-all-closed", () => {
  folderWatcher.close();
  app.quit();
});
