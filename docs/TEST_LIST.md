# Electron migration test list

The implementation follows small Red-Green-Refactor cycles. Completed items remain
as regression tests.

## Workspace domain

- [x] An empty store exposes an empty workspace snapshot.
- [x] Creating a project also creates and activates its default Folder tab.
- [x] Projects can be edited, activated, deleted in bulk, and restored.
- [x] Folder and Links tabs can be added, edited, activated, reordered, deleted, and restored.
- [x] Notes can be added, edited, activated, deleted in bulk, and restored.
- [x] Links can be added, edited, selected, checked, reordered, deleted, and restored.
- [x] File selection, checked paths, and recently opened files are restored.

## Persistence and settings

- [x] Workspace and UI settings survive a repository reload.
- [x] Corrupt state is rejected without overwriting the source file.
- [x] Portable mode stores data beside the executable.
- [x] AppData mode stores data below Electron's user-data directory.

## Electron boundary

- [x] Only the allow-listed preload API is exposed to the renderer.
- [x] Renderer commands are dispatched to the workspace service.
- [x] Directory selection, opening files/folders/URLs, and previews are validated.
- [ ] Folder changes are forwarded to the renderer and obsolete watchers are closed.
- [x] External navigation and new windows are blocked; validated HTTP(S) URLs use the OS.

## Packaging

- [ ] Renderer unit tests pass.
- [ ] Electron main/preload TypeScript builds.
- [ ] Production renderer builds.
- [ ] A Windows x64 portable EXE is produced.
- [ ] The packaged application starts and exposes its main window.
