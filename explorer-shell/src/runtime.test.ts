// @vitest-environment jsdom

import { beforeEach, describe, expect, it, vi } from "vitest";

import {
  chooseDirectory,
  closeWorkspaceRuntime,
  currentRuntime,
  invoke,
  listenFolderChanged,
  runtimeCloseCopy,
  runtimeDisplayName,
} from "./runtime";

describe("Electron runtime adapter", () => {
  const bridge = {
    invoke: vi.fn(),
    chooseDirectory: vi.fn(),
    onFolderChanged: vi.fn(),
    close: vi.fn(),
  };

  beforeEach(() => {
    vi.clearAllMocks();
    Object.defineProperty(window, "workspaceTabs", {
      configurable: true,
      value: bridge,
    });
  });

  it("is always the Electron desktop runtime", () => {
    expect(currentRuntime()).toBe("desktop");
    expect(runtimeDisplayName("desktop")).toBe("Desktop");
    expect(runtimeCloseCopy("desktop")).toEqual({
      buttonLabel: "Close Desktop",
      title: "Close WorkspaceTabs Desktop?",
      detail: "The WorkspaceTabs Desktop window will close.",
    });
  });

  it("forwards allow-listed command calls through the preload bridge", async () => {
    bridge.invoke.mockResolvedValue({ projects: [] });

    await expect(invoke("workspace_snapshot", {})).resolves.toEqual({ projects: [] });
    expect(bridge.invoke).toHaveBeenCalledWith("workspace_snapshot", {});
  });

  it("uses the native directory picker through preload", async () => {
    bridge.chooseDirectory.mockResolvedValue("C:\\work");

    await expect(chooseDirectory("C:\\default")).resolves.toBe("C:\\work");
    expect(bridge.chooseDirectory).toHaveBeenCalledWith("C:\\default");
  });

  it("subscribes to folder changes and reports an active connection", async () => {
    const unsubscribe = vi.fn();
    bridge.onFolderChanged.mockReturnValue(unsubscribe);
    const listener = vi.fn();
    const connectionListener = vi.fn();

    await expect(listenFolderChanged(listener, connectionListener)).resolves.toBe(unsubscribe);
    expect(bridge.onFolderChanged).toHaveBeenCalledWith(listener);
    expect(connectionListener).toHaveBeenCalledWith("connected");
  });

  it("closes the Electron window through preload", async () => {
    bridge.close.mockResolvedValue(undefined);

    await closeWorkspaceRuntime();

    expect(bridge.close).toHaveBeenCalledOnce();
  });
});
