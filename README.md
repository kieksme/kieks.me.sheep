<p align="center">
  <a href="http://sheep.kieks.me/en/">
    <picture>
      <source media="(prefers-color-scheme: dark)" srcset="docs/readme/hero-dark.svg">
      <img src="docs/readme/hero-light.svg" width="100%" alt="sheep.exe: your desktop, but with a sheep. It strolls along a window until the pink kieks.me finger pokes it off.">
    </picture>
  </a>
</p>

<p align="center">
  <a href="https://github.com/kieksme/kieks.me.sheep/releases/latest"><img src="https://img.shields.io/github/v/release/kieksme/kieks.me.sheep?label=sheep.exe&color=ff008f&labelColor=1e2a45&style=flat-square" alt="Latest release"></a>
  <img src="https://img.shields.io/badge/macOS%20%C2%B7%20Windows%20%C2%B7%20Linux-00ffdc?style=flat-square" alt="Runs on macOS, Windows and Linux">
  <img src="https://img.shields.io/badge/productivity-0%25-3fbf5a?labelColor=1e2a45&style=flat-square" alt="Productivity: 0%">
</p>

<p align="center">
  <b><a href="https://github.com/kieksme/kieks.me.sheep/releases/latest">🐑 Adopt a sheep</a></b> ·
  <a href="http://sheep.kieks.me/en/">👉 Poke one in your browser</a> ·
  <a href="#-for-shepherds-development">🌾 Become a shepherd</a>
</p>

Meet your new coworker. It strolls along your window edges, grazes, naps and misbehaves.
It farts. It poops. It has never once answered an email.

## 🌼 What the sheep gets up to

<table>
  <tr>
    <td width="33%" valign="top"><img src="docs/readme/parkour.svg" width="100%" alt="A sheep walks along the top of a window while another climbs up its side"><br><b>Window parkour</b><br>Walks along window edges, climbs up the sides and drops down when you close the window.</td>
    <td width="33%" valign="top"><img src="docs/readme/finger.svg" width="100%" alt="The pink kieks.me finger pokes a surprised sheep"><br><b>The kieks finger</b><br>Every now and then the finger from the logo pokes the sheep off its window. Rude, but funny.</td>
    <td width="33%" valign="top"><img src="docs/readme/drag.svg" width="100%" alt="A mouse pointer carries a dangling sheep"><br><b>Drag &amp; drop</b><br>Pick it up, let go somewhere else, and it flops onto the next window below.</td>
  </tr>
  <tr>
    <td width="33%" valign="top"><img src="docs/readme/dock.svg" width="100%" alt="A sheep bounces on the Dock"><br><b>Dock bounce</b><br>When your macOS Dock slides up, it shoves the sheep upwards. A little hop, then it lands again.</td>
    <td width="33%" valign="top"><img src="docs/readme/life.svg" width="100%" alt="A sheep munches a flower"><br><b>Sheep life</b><br>Grazing, sleeping, farting, pooping, and a bath afterwards. The droppings disappear again, promise.</td>
    <td width="33%" valign="top"><img src="docs/readme/flock.svg" width="100%" alt="A pink sheep rides on a blue one next to a football"><br><b>Bring the flock</b><br>Up to 10 sheep in several wool colors. They ride on each other and play football. One may be a duck.</td>
  </tr>
</table>

You boss it around from the tray or menu bar icon. That is also where you quit, if you really have the heart to.

## 🏡 Give a sheep a home

Grab the package for your computer from the [releases page](https://github.com/kieksme/kieks.me.sheep/releases/latest):

| Your meadow | Take this | First launch |
| --- | --- | --- |
| 🍎 **macOS** | `.dmg` | Drag the app to "Applications", start it once, then choose "Open Anyway" under System Settings → Privacy & Security. |
| 🪟 **Windows** | `-setup.exe` | Run the installer. In SmartScreen choose "More info → Run anyway". |
| 🐧 **Linux** | `.deb` or `.AppImage` | Install the `.deb` or make the AppImage executable. |

> [!IMPORTANT]
> The sheep has no papers yet: packages are not signed with a publisher certificate, so they cannot prove
> their origin. Only download from the releases page above.

> [!NOTE]
> On Linux, windows are only detected on X11 (on Wayland only XWayland windows). Transparency needs a compositor.

## 🙈 Not nosy

The sheep only reads the position, size and visibility of other windows, never titles or contents.
The UI has a strict CSP and may only use events.

## 🌍 More meadows

| Where | What |
| --- | --- |
| 🧩 [Browser extension](packages/extension/README.md) | The same sheep on web pages in Chrome, Edge and Safari. |
| 📦 [TypeScript SDK](packages/sdk/README.md) | `@kieksme/sheep-sdk`, a typed client for the local API. |
| 🤖 [Local API and MCP](#-sheep-whispering-local-api-and-mcp) | Let your scripts and AI agents herd the sheep. |
| 🌐 [Landing page](website/README.md) | The source of [sheep.kieks.me](http://sheep.kieks.me/en/). |

## 🤖 Sheep whispering: local API and MCP

Off by default. Turn it on in the tray with **Developer access**, or start sheep.exe with `--developer-access`.
Then sheep.exe listens on `127.0.0.1` only, on a free port, and writes its URL and a bearer token to `api.json`
in the app config folder (owner-only on Unix). Turning it off stops the listener and deletes that file.

> [!WARNING]
> Treat the token like a password. Anyone who reads `api.json` can control the sheep while it runs.

**From TypeScript:** use `readConnection()` from `@kieksme/sheep-sdk/node` to read `url` and `token` from `api.json`,
or pass them yourself.

**From an AI agent:** the same server has an MCP endpoint at `http://127.0.0.1:<port>/mcp` (Streamable HTTP,
stateless) with the same protections:

```sh
claude mcp add --transport http sheep http://127.0.0.1:<port>/mcp --header "Authorization: Bearer <token>"
```

An agent calls `sheep_join` with its own label and gets one sheep for it. A sheep leaves after 30 minutes without
activity from its agent (a join, or `sheep_act`, `sheep_say` or `sheep_status` on that sheep), or at once on `sheep_leave`.

<details>
<summary><b>All tools and the fence around them</b></summary>

Tools: `sheep_join`, `sheep_leave`, `sheep_list`, `sheep_add`, `sheep_remove`, `sheep_act`, `sheep_say`, `sheep_status`.

- Every request needs `Authorization: Bearer <token>` and a `Host` header that names this port.
- Requests with an `Origin` header are refused, so web pages cannot call the API from a browser.
- Bodies are capped at 4 KiB. Commands time out after 2 seconds.

The API spec is in [`docs/api/openapi.yaml`](docs/api/openapi.yaml). It does not yet include rate limits, and it does
not read anything from your desktop beyond what the sheep already uses.

</details>

## 🌾 For shepherds: development

You need Node 22, pnpm, and [Rust with the Tauri system packages](https://v2.tauri.app/start/prerequisites/).

```sh
pnpm install
pnpm start      # let the sheep out (development mode)
pnpm build      # packages for your own platform
```

Count the sheep before you push:

```sh
pnpm test && pnpm lint && pnpm typecheck && pnpm build:web && pnpm lint:rust && pnpm test:rust
pnpm build:extension && pnpm test:extension   # browser extension
pnpm build:sdk && pnpm test:sdk               # TypeScript SDK
```

Commit messages, branch names and documentation are written in English.
Commits follow Conventional Commits (Release Please).

<p align="center">
  <img src="docs/readme/meadow.svg" width="100%" alt="A sheep sleeps on a flower meadow">
</p>

<p align="center">
  Inspired by the old eSheep, but drawn and built from scratch.<br>
  Made with 💖 and very little productivity by <a href="https://kieks.me/en">kieks.me</a>.
</p>
