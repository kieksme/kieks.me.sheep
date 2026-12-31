import { describe, expect, it } from "vitest";
import { parseEvents, SheepClient, SheepError } from "../src/index.js";

/** A fetch that answers with `status` and `body` and records each request. */
function fakeFetch(status: number, body: unknown) {
  const calls: { url: string; init: RequestInit }[] = [];
  const fetcher = (async (url: string | URL | Request, init?: RequestInit) => {
    calls.push({ url: String(url), init: init ?? {} });
    return new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });
  }) as typeof fetch;
  return { fetcher, calls };
}

const client = (fetcher: typeof fetch) => new SheepClient({ url: "http://127.0.0.1:4000/v1/", token: "secret", fetch: fetcher });

describe("SheepClient requests", () => {
  it("sends the token and lists the flock", async () => {
    const { fetcher, calls } = fakeFetch(200, { status: "roster", sheep: [{ id: "s1", name: "Sheep 1", status: null, say: null }] });
    const sheep = await client(fetcher).list();
    expect(sheep).toEqual([{ id: "s1", name: "Sheep 1", status: null, say: null }]);
    expect(calls[0]?.url).toBe("http://127.0.0.1:4000/v1/sheep");
    expect((calls[0]?.init.headers as Record<string, string>).Authorization).toBe("Bearer secret");
  });

  it("adds a sheep and returns its ID", async () => {
    const { fetcher, calls } = fakeFetch(201, { status: "done", id: "s2" });
    expect(await client(fetcher).add("Mara")).toBe("s2");
    expect(calls[0]?.init.method).toBe("POST");
    expect(calls[0]?.init.body).toBe(JSON.stringify({ name: "Mara" }));
  });

  it("steers one sheep with the right route and body", async () => {
    const { fetcher, calls } = fakeFetch(200, { status: "done" });
    const api = client(fetcher);
    await api.act("s2", "eat");
    await api.say("s2", "Tests are green");
    await api.setStatus("s2", "done");
    await api.remove("s2");
    expect(calls.map((c) => `${c.init.method} ${c.url}`)).toEqual([
      "POST http://127.0.0.1:4000/v1/sheep/s2/action",
      "PUT http://127.0.0.1:4000/v1/sheep/s2/say",
      "PUT http://127.0.0.1:4000/v1/sheep/s2/status",
      "DELETE http://127.0.0.1:4000/v1/sheep/s2",
    ]);
    expect(calls[0]?.init.body).toBe(JSON.stringify({ action: "eat" }));
  });

  it("throws a SheepError with the reason when the sheep refuses", async () => {
    const { fetcher } = fakeFetch(404, { status: "skipped", reason: "not-found" });
    const error = await client(fetcher).say("ghost", "hi").catch((e: unknown) => e);
    expect(error).toBeInstanceOf(SheepError);
    expect((error as SheepError).reason).toBe("not-found");
    expect((error as SheepError).status).toBe(404);
  });

  it("maps the API's own refusals to reasons", async () => {
    const unauthorized = await client(fakeFetch(401, { error: "token" }).fetcher).list().catch((e: unknown) => e);
    expect((unauthorized as SheepError).reason).toBe("unauthorized");
    const timeout = await client(fakeFetch(504, { error: "timeout" }).fetcher).list().catch((e: unknown) => e);
    expect((timeout as SheepError).reason).toBe("timeout");
  });
});

describe("parseEvents", () => {
  it("reads complete events and keeps the unfinished rest", () => {
    const first = parseEvents('data: {"type":"ball.kicked"}\n\ndata: {"type":"sheep.landed","sheep":"s1"}\n\ndata: {"ty');
    expect(first.events).toEqual([{ type: "ball.kicked" }, { type: "sheep.landed", sheep: "s1" }]);
    expect(first.rest).toBe('data: {"ty');
    const second = parseEvents(first.rest + 'pe":"flower.eaten","x":1,"y":2}\n\n');
    expect(second.events).toEqual([{ type: "flower.eaten", x: 1, y: 2 }]);
  });

  it("skips keep-alive comments", () => {
    expect(parseEvents(": keep-alive\n\n").events).toEqual([]);
  });
});
