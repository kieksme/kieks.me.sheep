# @kieksme/sheep-sdk

Typed TypeScript client for the local API of the desktop sheep (`sheep.exe`).
Use it to list, add, steer and watch the sheep from your own tools.

The API is off by default. Turn on **Developer access** in the sheep's tray menu first.

## Install

```sh
pnpm add @kieksme/sheep-sdk
```

## Use

```ts
import { SheepClient } from "@kieksme/sheep-sdk";
import { readConnection } from "@kieksme/sheep-sdk/node";

const api = new SheepClient(await readConnection());

const id = await api.add("Mara");
await api.say(id, "Tests are green");
await api.act(id, "poke");

for await (const event of api.events()) {
  console.log(event.type);
}
```

`readConnection()` reads `url` and `token` from `api.json` in the app config folder.
You can also pass them yourself: `new SheepClient({ url, token })`.

A refused request throws `SheepError` with a `reason` such as `not-found`, `busy` or `flock-full`.

## Scope

The SDK talks to the same local HTTP API as the MCP endpoint. It only reaches the machine it runs on.

## License

GPL-3.0-only. See [LICENSE](./LICENSE).
