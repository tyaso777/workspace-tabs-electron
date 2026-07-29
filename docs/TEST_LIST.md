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
- [x] A portable configuration can select an absolute or relative custom data directory.
- [x] Invalid custom storage configuration fails without silently changing location.

## Electron boundary

- [x] Only the allow-listed preload API is exposed to the renderer.
- [x] Renderer commands are dispatched to the workspace service.
- [x] Directory selection, opening files/folders/URLs, and previews are validated.
- [x] Folder changes are forwarded to the renderer and obsolete watchers are closed.
- [x] External navigation and new windows are blocked; validated HTTP(S) URLs use the OS.

## Packaging

- [x] Renderer and Electron unit tests pass.
- [x] Electron main/preload TypeScript builds.
- [x] Production renderer builds.
- [x] A Windows x64 portable EXE is produced.
- [x] The Electron application and packaged Windows build start and expose the main window.
