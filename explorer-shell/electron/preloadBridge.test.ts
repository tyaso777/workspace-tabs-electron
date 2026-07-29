import { describe, expect, it, vi } from "vitest";

import { createPreloadBridge } from "./preloadBridge";

describe("preload bridge", () => {
  it("allows known commands and rejects unknown commands before IPC", async () => {
    const ipc = fakeIpc();
    ipc.invoke.mockResolvedValue({ projects: [] });
    const bridge = createPreloadBridge(ipc);

    await expect(bridge.invoke("workspace_snapshot", {})).resolves.toEqual({
      projects: [],
    });
    await expect(bridge.invoke("run_arbitrary_process", {})).rejects.toThrow(
      "Unsupported renderer command",
    );
    expect(ipc.invoke).toHaveBeenCalledTimes(1);
    expect(ipc.invoke).toHaveBeenCalledWith("workspace:invoke", {
      command: "workspace_snapshot",
      args: {},
    });
  });

  it("subscribes and unsubscribes only its own folder event listener", () => {
    const ipc = fakeIpc();
    const bridge = createPreloadBridge(ipc);
    const listener = vi.fn();

    const unsubscribe = bridge.onFolderChanged(listener);
    const forwardedListener = ipc.on.mock.calls[0][1];
    forwardedListener({}, { folder_path: "C:\\work" });
    unsubscribe();

    expect(listener).toHaveBeenCalledWith({ folder_path: "C:\\work" });
    expect(ipc.removeListener).toHaveBeenCalledWith(
      "workspace:folder-changed",
      forwardedListener,
    );
  });
});

function fakeIpc() {
  return {
    invoke: vi.fn(),
    on: vi.fn(),
    removeListener: vi.fn(),
  };
}
