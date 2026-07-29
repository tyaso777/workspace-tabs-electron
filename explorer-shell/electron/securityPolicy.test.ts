import { describe, expect, it } from "vitest";

import { secureWebPreferences } from "./securityPolicy";

describe("Electron security policy", () => {
  it("isolates and sandboxes the renderer without Node.js integration", () => {
    expect(secureWebPreferences("C:\\app\\preload.cjs")).toEqual({
      preload: "C:\\app\\preload.cjs",
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      webSecurity: true,
      allowRunningInsecureContent: false,
    });
  });
});
