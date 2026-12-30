// node --experimental-strip-types handler_test.ts   (or: deno run handler_test.ts)
import { handle } from "./handler.ts";
let bad = 0; const check = (n: string, ok: boolean) => { if (!ok) bad++; console.log(ok ? "ok  " : "FAIL", n); };
const hits: unknown[] = []; const saved: unknown[] = [];
const deps: any = { staff: ["info@jaygptpro.com"], email: async (t: string) => ({ jay: "Info@jaygptpro.com", buyer: "a@b.com" } as any)[t] ?? null,
  hit: async (...a: unknown[]) => { hits.push(a); }, board: async () => ({ links: [], days: [] }),
  insert: async (r: any) => r.code === "used" ? "taken" : (saved.push(r), { id: "x", ...r }), update: async (id: string, r: any) => id.startsWith("0") ? null : (saved.push(r), { id, ...r }) };
const UA = "Mozilla/5.0 (iPhone) AppleWebKit Safari";
const post = (b: unknown, h: Record<string, string> = {}) => handle(new Request("https://x/f", { method: "POST", headers: { "user-agent": UA, ...h }, body: typeof b === "string" ? b : JSON.stringify(b) }), deps);
const as = (t: string) => ({ authorization: "Bearer " + t });
const id = "1b96a64c-c0db-407b-8ad3-66fb0504f0d6";
check("{} without sign-in is 401 (the deploy check needs it)", (await post({})).status === 401);
check("a buyer's token is 403", (await post({ action: "board" }, as("buyer"))).status === 403);
check("a wrong token is 401", (await post({ action: "board" }, as("nope"))).status === 401);
check("save without sign-in is 401 and saves nothing", (await post({ action: "save", link: { channel: "kevin", code: "a" } })).status === 401 && !saved.length);
check("Jay reads the board", (await post({ action: "board" }, as("jay"))).status === 200);
check("visit is counted", (await post({ hit: "visit", c: "kevin", s: "jan9", n: 1 })).status === 200 && JSON.stringify(hits[0]) === '["kevin","jan9","visit",true,null]');
check("pay tap keeps the group", (await post({ hit: "pay", c: "kevin", s: "", g: 2 })).status === 200 && JSON.stringify(hits[1]) === '["kevin","","pay",false,2]');
await post({ hit: "visit", c: "kevin" }, { "user-agent": "WhatsApp/2.23" }); await post({ hit: "visit", c: "kevin" }, { "user-agent": "Slackbot-LinkExpanding" });
check("link previews and bots are not counted", hits.length === 2);
check("a strange channel or code is refused", (await post({ hit: "visit", c: "Kevin'; drop" })).status === 400 && (await post({ hit: "visit", c: "kevin", s: "a b" })).status === 400 && hits.length === 2);
check("broken JSON is 400", (await post("{")).status === 400);
check("new link", (await post({ action: "save", link: { channel: "kevin", code: "jan9", name: " Mail 2 ", cost: "1500", id: undefined, evil: 1 } }, as("jay"))).status === 200 && JSON.stringify(saved[0]) === '{"name":"Mail 2","cost":1500,"channel":"kevin","code":"jan9"}');
check("a used code is 409", (await post({ action: "save", link: { channel: "kevin", code: "used" } }, as("jay"))).status === 409);
await post({ action: "save", link: { id, channel: "site", code: "zz", notes: "hello" } }, as("jay"));
check("an edit never moves a link to another address", !("code" in (saved[1] as object)) && !("channel" in (saved[1] as object)) && (saved[1] as any).notes === "hello");
check("cost must be a number", (await post({ action: "save", link: { id, cost: "abc" } }, as("jay"))).status === 400);
check("too long is refused", (await post({ action: "save", link: { id, name: "x".repeat(200) } }, as("jay"))).status === 400);
check("unknown id is 404", (await post({ action: "save", link: { id: "0" + id.slice(1), notes: "" } }, as("jay"))).status === 404);
console.log(bad ? bad + " failed" : "all passed"); if (bad) (globalThis as any).process.exit(1);
