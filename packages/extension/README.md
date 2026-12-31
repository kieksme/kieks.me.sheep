# sheep.exe for the browser

The sheep walks on cards, images and other boxes of the web page you are looking at. You can grab and throw it,
and the popup has the same commands as the tray menu of the desktop app. It shares the simulation and
the drawings in `../../src` with the app, so new tricks show up in both.

One build runs in Chrome and Edge (102 or newer) and Safari (16.4 or newer).

## Try it

    pnpm install
    pnpm build:extension

- **Chrome:** open `chrome://extensions`, turn on "Developer mode", choose "Load unpacked" and pick `packages/extension/dist`.
- **Edge:** the same at `edge://extensions`.
- **Safari:** run `pnpm -C packages/extension run package:safari` on a Mac with Xcode, or download
  `sheep-safari-<version>.zip` from the [releases page](https://github.com/kieksme/kieks.me.sheep/releases).
  Open the app once. In Safari turn on "Show features for web developers" under Settings → Advanced, then
  "Allow unsigned extensions" under Settings → Developer, then enable the extension under Settings → Extensions.
  Safari forgets the permission for unsigned extensions when it quits.

Then click the extension's icon and choose "Let the sheep out".

## Mischief

- **Eating letters:** a grazing sheep eats letters near its mouth. Numbers, buttons, form fields and editable text are off limits.
- **Painting:** now and then a sheep takes a brush and paints a picture of sheep over an image near it.

Both only change what you see in this tab. "Tidy up" in the popup, "Send the sheep home" or a reload bring the page back.
The switch "Eat letters and paint over images" turns both off.

## Privacy and permissions

- At install time the extension has no access to any website. `activeTab` gives it the current tab when you open the popup.
- "Show on every website" is optional. Only then does the browser ask for access to all sites. Turning it off gives the access back.
- `scripting` puts the sheep on the page, `storage` remembers your settings locally.
- With mischief on, it reads the letters around a grazing sheep and changes them in the page. It never reads form values.
- Page contents are never stored or sent. The extension makes no network requests and collects no data.

With "Show on every website", the sheep stays away if your system asks for reduced motion. You can still let it out by hand.

## Publish

Every release has two files. The version is the one of the desktop app.

| File | For |
| --- | --- |
| `sheep-extension-<version>.zip` | Chrome Web Store, Edge Add-ons, and the Safari Web Extension Packager in App Store Connect |
| `sheep-safari-<version>.zip` | Local testing in Safari, signed ad hoc only |

Uploading to the stores is a manual step and needs a developer account at each store. For Safari, Apple's
[web packager](https://developer.apple.com/documentation/safariservices/packaging-and-distributing-safari-web-extensions-with-app-store-connect)
signs the extension and hands it to TestFlight or the App Store.
