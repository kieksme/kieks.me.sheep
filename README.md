# sheep.exe 🐑

Desktop sheep for macOS, Windows and Linux: it walks, eats, farts, poops and chills on your windows.
Grab it with the mouse and drop it somewhere else. It climbs window sides and screen edges,
and every now and then the kieks.me finger pushes it off.

Commands and quitting: tray or menu bar icon (menu labels are currently in German).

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

## Privacy and security

Only the position, size and visibility of other windows are read, never titles or contents.
The UI has a strict CSP and may only use events.
