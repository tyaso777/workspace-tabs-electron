# Electron migration test list

The implementation follows small Red-Green-Refactor cycles. Completed items remain
as regression tests.

## Workspace domain

- [x] An empty store exposes an empty workspace snapshot.
- [x] Creating a project also creates and activates its default Folder tab.
- [ ] Projects can be edited, activated, reordered, deleted in bulk, and restored.
- [ ] Folder and Links tabs can be added, edited, activated, reordered, deleted, and restored.
- [ ] Notes can be added, edited, activated, deleted in bulk, and restored.
- [ ] Links can be added, edited, selected, checked, reordered, deleted, and restored.
- [ ] File selection, checked paths, and recently opened files are restored.

## Persistence and settings

- [ ] Workspace and UI settings survive a store reload.
- [ ] Corrupt state is rejected without overwriting the source file.
- [ ] Portable mode stores data beside the executable.
- [ ] AppData mode stores data below Electron's user-data directory.

## Electron boundary

- [ ] Only the allow-listed preload API is exposed to the renderer.
- [ ] Renderer commands are dispatched to the workspace service.
- [ ] Directory selection, opening files/folders/URLs, and previews are validated.
- [ ] Folder changes are forwarded to the renderer and obsolete watchers are closed.
- [ ] External navigation and new windows are blocked except for validated HTTP(S) URLs.

## Packaging

- [ ] Renderer unit tests pass.
- [ ] Electron main/preload TypeScript builds.
- [ ] Production renderer builds.
- [ ] A Windows x64 portable EXE is produced.
- [ ] The packaged application starts and exposes its main window.
