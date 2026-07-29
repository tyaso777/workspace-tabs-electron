# Security Policy

## Reporting a vulnerability

Please report vulnerabilities privately through GitHub Security Advisories instead
of opening a public issue.

## Electron security boundary

The renderer runs with context isolation, sandboxing, and without Node.js integration.
OS and filesystem operations are available only through an allow-listed preload API.
New renderer windows and renderer-initiated navigation are denied. External URLs are
accepted only when they are valid HTTP or HTTPS URLs and are opened by the operating
system rather than inside the application.

Dependency audits and Electron updates should be performed regularly. A passing audit
does not replace review of the IPC allow-list and main-process argument validation.
