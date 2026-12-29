# sheep.exe 🐑

Desktop-Schaf für macOS, Windows und Linux: läuft, frisst, pupst, kackt und chillt auf Fenstern.
Mit der Maus anfassen und woanders fallen lassen; es klettert an Fensterseiten und am
Bildschirmrand, und ab und zu schubst es der kieks.me-Finger runter.

Befehle und Beenden: Tray- bzw. Menüleisten-Icon.

## Installieren

Pakete liegen auf der [Release-Seite](https://github.com/kieksme/kieks.me.sheep/releases).
Sie sind noch nicht mit einem Herausgeber-Zertifikat signiert:

- **macOS:** DMG öffnen, nach „Programme“ ziehen, einmal starten, dann unter
  Systemeinstellungen → Datenschutz & Sicherheit „Dennoch öffnen“.
- **Windows:** Installer starten, bei SmartScreen „Weitere Informationen → Trotzdem ausführen“.
- **Linux:** `.deb` installieren oder AppImage ausführbar machen. Fenster werden nur unter X11
  erkannt (unter Wayland nur XWayland-Fenster). Transparenz braucht einen Compositor.

## Entwickeln

Voraussetzungen: Node 22, pnpm, [Rust und die Tauri-Systempakete](https://v2.tauri.app/start/prerequisites/).

    pnpm install
    pnpm start      # Entwicklungsmodus
    pnpm build      # Pakete für die eigene Plattform

## Checks

    pnpm test && pnpm lint && pnpm typecheck && pnpm build:web && pnpm lint:rust && pnpm test:rust

Commits nach Conventional Commits (Release Please).

## Datenschutz und Sicherheit

Von anderen Fenstern werden nur Position, Größe und Sichtbarkeit gelesen, nie Titel oder Inhalte.
Die Oberfläche hat eine strikte CSP und darf nur Events nutzen.
