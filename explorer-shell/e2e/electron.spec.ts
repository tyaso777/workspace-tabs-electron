import { expect, test, _electron as electron, type ElectronApplication } from "@playwright/test";
import { mkdir, mkdtemp, readFile, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

test("creates a project and restores it after an Electron restart", async () => {
  const portableDirectory = await mkdtemp(join(tmpdir(), "workspace-tabs-electron-e2e-"));
  let application = await launch(portableDirectory);
  let page = await application.firstWindow();

  await expect(page.locator("#storage-mode")).toContainText("Portable");
  await page.locator("#project-name").fill("Electron Project");
  await page.locator("#project-summary").fill("Persisted by E2E");
  await page.getByRole("button", { name: "Add Project" }).click();
  await expect(page.locator("#active-project-name")).toHaveText("Electron Project");
  await application.close();

  application = await launch(portableDirectory);
  page = await application.firstWindow();
  await expect(page.locator("#active-project-name")).toHaveText("Electron Project");
  await expect(page.locator(".project-item")).toContainText("Persisted by E2E");
  await application.close();
});

test("lists, previews, and watches a folder through Electron IPC", async () => {
  const portableDirectory = await mkdtemp(join(tmpdir(), "workspace-tabs-electron-e2e-"));
  const fixture = join(portableDirectory, "fixture");
  await mkdir(join(fixture, "Folder"), { recursive: true });
  await writeFile(join(fixture, "alpha.txt"), "Alpha preview content", "utf8");
  await writeFile(join(fixture, "beta.md"), "Beta content", "utf8");
  const application = await launch(portableDirectory);
  const page = await application.firstWindow();

  await page.locator("#project-name").fill("Folder Project");
  await page.getByRole("button", { name: "Add Project" }).click();
  await page.locator("#active-tab-path").dblclick();
  const folderEditor = page.locator('input[data-inline-field="tabFolder"]');
  await folderEditor.fill(fixture);
  await folderEditor.press("Enter");

  await expect(page.locator(".file-row")).toHaveCount(3);
  await page.locator(".file-row").filter({ hasText: "alpha.txt" }).click();
  await expect(page.locator("#preview-content")).toContainText("Alpha preview content");

  await writeFile(join(fixture, "gamma.txt"), "Created outside the renderer", "utf8");
  await expect(page.locator(".file-row").filter({ hasText: "gamma.txt" })).toBeVisible();
  await application.close();
});

test("stores workspace data in the configured custom directory", async () => {
  const portableDirectory = await mkdtemp(join(tmpdir(), "workspace-tabs-custom-e2e-"));
  const customDirectory = join(portableDirectory, "oa-data");
  await writeFile(
    join(portableDirectory, "workspace-tabs.config.json"),
    JSON.stringify({ dataDirectory: customDirectory }),
    "utf8",
  );
  const application = await launch(portableDirectory);
  const page = await application.firstWindow();

  await expect(page.locator("#storage-mode")).toContainText("Custom");
  await expect(page.locator("#storage-path")).toHaveText(
    join(customDirectory, "workspace.json"),
  );
  await page.locator("#project-name").fill("Custom Storage Project");
  await page.getByRole("button", { name: "Add Project" }).click();
  await application.close();

  const persisted = JSON.parse(
    await readFile(join(customDirectory, "workspace.json"), "utf8"),
  ) as { workspace: { projects: Array<{ name: string }> } };
  expect(persisted.workspace.projects[0].name).toBe("Custom Storage Project");
});

test("starts the packaged Windows application", async () => {
  const executablePath = process.env.WORKSPACE_TABS_PACKAGED_EXE;
  test.skip(!executablePath, "Run after npm run dist with WORKSPACE_TABS_PACKAGED_EXE set.");
  const portableDirectory = await mkdtemp(join(tmpdir(), "workspace-tabs-packaged-e2e-"));
  const customDirectory = join(portableDirectory, "packaged-custom-data");
  await writeFile(
    join(portableDirectory, "workspace-tabs.config.json"),
    JSON.stringify({ dataDirectory: customDirectory }),
    "utf8",
  );
  const application = await electron.launch({
    executablePath,
    env: {
      ...process.env,
      PORTABLE_EXECUTABLE_DIR: portableDirectory,
    },
  });
  const page = await application.firstWindow();

  await expect(page).toHaveTitle("WorkspaceTabs");
  await expect(page.locator("#storage-mode")).toContainText("Custom");
  await expect(page.locator("#storage-path")).toHaveText(
    join(customDirectory, "workspace.json"),
  );
  await expect(page.getByRole("button", { name: "Add Project" })).toBeVisible();
  await application.close();
});

function launch(portableDirectory: string): Promise<ElectronApplication> {
  return electron.launch({
    args: ["."],
    cwd: process.cwd(),
    env: {
      ...process.env,
      WORKSPACE_TABS_TEST_DIST: "1",
      PORTABLE_EXECUTABLE_DIR: portableDirectory,
    },
  });
}
