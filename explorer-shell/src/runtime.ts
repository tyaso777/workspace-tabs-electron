export type WorkspaceRuntime = "desktop" | "local-web";
export type LocalWebConnectionState = "connected" | "disconnected";

type FolderChangedPayload = { folder_path: string };

export type WorkspaceTabsBridge = {
  invoke<T>(command: string, args?: Record<string, unknown>): Promise<T>;
  chooseDirectory(defaultPath?: string): Promise<string | null>;
  onFolderChanged(listener: (payload: FolderChangedPayload) => void): () => void;
  close(): Promise<void>;
};

declare global {
  interface Window {
    workspaceTabs: WorkspaceTabsBridge;
  }
}

export function detectRuntime(_runtimeMarker: string | null): WorkspaceRuntime {
  return "desktop";
}

export function currentRuntime(): WorkspaceRuntime {
  return "desktop";
}

export function runtimeDisplayName(_runtime: WorkspaceRuntime): string {
  return "Desktop";
}

export function runtimeCloseCopy(_runtime: WorkspaceRuntime): {
  buttonLabel: string;
  title: string;
  detail: string;
} {
  return {
    buttonLabel: "Close Desktop",
    title: "Close WorkspaceTabs Desktop?",
    detail: "The WorkspaceTabs Desktop window will close.",
  };
}

export function invoke<T>(
  command: string,
  args: Record<string, unknown> = {},
): Promise<T> {
  return bridge().invoke<T>(command, args);
}

export function chooseDirectory(defaultPath?: string): Promise<string | null> {
  return bridge().chooseDirectory(defaultPath);
}

export async function listenFolderChanged<T>(
  listener: (payload: T) => void,
  connectionListener?: (state: LocalWebConnectionState) => void,
): Promise<() => void> {
  connectionListener?.("connected");
  return bridge().onFolderChanged(listener as (payload: FolderChangedPayload) => void);
}

export function notifyLocalWebPageClosing(): void {
  // Electron owns the renderer lifecycle.
}

export async function localWebHealthAvailable(): Promise<boolean> {
  return true;
}

export function closeWorkspaceRuntime(): Promise<void> {
  return bridge().close();
}

function bridge(): WorkspaceTabsBridge {
  if (!window.workspaceTabs) {
    throw new Error("WorkspaceTabs Electron bridge is unavailable.");
  }
  return window.workspaceTabs;
}
