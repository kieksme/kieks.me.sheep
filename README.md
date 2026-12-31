# sheep.exe 🐑

Desktop sheep for macOS, Windows and Linux: it walks, eats, farts, poops and chills on your windows.
Grab it with the mouse and drop it somewhere else. It climbs window sides and screen edges,
and every now and then the kieks.me finger pushes it off.

Commands and quitting: tray or menu bar icon.

## Installation

Packages are available on the [releases page](https://github.com/kieksme/kieks.me.sheep/releases).
They are not signed with a publisher certificate yet:

- **macOS:** open the DMG, drag the app to "Applications", start it once, then choose "Open Anyway"
  under System Settings → Privacy & Security.
- **Windows:** run the installer; in SmartScreen choose "More info → Run anyway".
- **Linux:** install the `.deb` or make the AppImage executable. Windows are only detected on X11
  (on Wayland only XWayland windows). Transparency needs a compositor.

Only download from the releases page above, since unsigned builds cannot prove their origin.

## Development

Requirements: Node 22, pnpm, [Rust and the Tauri system packages](https://v2.tauri.app/start/prerequisites/).

    pnpm install
    pnpm start      # development mode
    pnpm build      # packages for your own platform

## Checks

    pnpm test && pnpm lint && pnpm typecheck && pnpm build:web && pnpm lint:rust && pnpm test:rust

Commit messages, branch names and documentation are written in English.
Commits follow Conventional Commits (Release Please).

## Browser extension

`packages/extension` puts the same sheep on web pages in Chrome, Edge and Safari. See its [README](packages/extension/README.md).

    pnpm build:extension && pnpm test:extension

## TypeScript SDK

`packages/sdk` (`@kieksme/sheep-sdk`) is a typed client for the local API. See its [README](packages/sdk/README.md).

    pnpm build:sdk && pnpm test:sdk

Use `readConnection()` from `@kieksme/sheep-sdk/node` to read `url` and `token` from `api.json`, or pass them yourself.

## Privacy and security

Only the position, size and visibility of other windows are read, never titles or contents.
The UI has a strict CSP and may only use events.

### Developer access (local API)

Off by default. Turn it on in the tray with **Developer access**, or start sheep.exe with `--developer-access`. Then sheep.exe listens on
`127.0.0.1` only, on a free port, and writes its URL and a bearer token to `api.json` in the app
config folder (owner-only on Unix). Turning it off stops the listener and deletes that file.

- Every request needs `Authorization: Bearer <token>` and a `Host` header that names this port.
- Requests with an `Origin` header are refused, so web pages cannot call the API from a browser.
- Bodies are capped at 4 KiB. Commands time out after 2 seconds.
- Treat the token like a password. Anyone who reads `api.json` can control the sheep while it runs.

The same server also has an MCP endpoint at `http://127.0.0.1:<port>/mcp` (Streamable HTTP, stateless).
It has the same protections. Connect an agent with:

    claude mcp add --transport http sheep http://127.0.0.1:<port>/mcp --header "Authorization: Bearer <token>"

Tools: `sheep_join`, `sheep_leave`, `sheep_list`, `sheep_add`, `sheep_remove`, `sheep_act`, `sheep_say`, `sheep_status`.

An agent calls `sheep_join` with its own label and gets one sheep for it. A sheep leaves after 30 minutes without activity from its agent (a join, or `sheep_act`, `sheep_say` or `sheep_status` on that sheep), or at once on `sheep_leave`.

The API spec is in [`docs/api/openapi.yaml`](docs/api/openapi.yaml). It does not yet include rate
limits, and it does not read anything from your desktop beyond what the sheep already uses.
