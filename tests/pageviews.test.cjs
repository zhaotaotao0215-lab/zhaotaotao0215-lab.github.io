const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");
const vm = require("node:vm");

const source = fs.readFileSync(path.join(__dirname, "..", "pageviews.js"), "utf8");
const key = "zhaotaotao0215-lab-github-io-home-20261203";
const storageKey = "pageviews:countapi:" + key;
const now = Date.parse("2026-12-03T12:00:00Z");
const flush = () => new Promise((resolve) => setImmediate(resolve));

function setup(options = {}) {
  const elements = new Map();
  const requests = [];
  const timers = new Map();
  const storage = new Map();
  const counter = { title: "", dataset: {} };
  let nextTimer = 0;
  if (options.cache !== undefined) {
    storage.set(storageKey, typeof options.cache === "string" ? options.cache : JSON.stringify(options.cache));
  }
  for (const id of ["pageview-status", "pageview-retry"]) {
    elements.set(id, { hidden: id === "pageview-retry", textContent: "", listeners: {},
      addEventListener(event, callback) { this.listeners[event] = callback; } });
  }
  if (options.missingElement) elements.delete(options.missingElement);
  const window = {
    location: { hostname: options.hostname ?? "zhaotaotao0215-lab.github.io" },
    get localStorage() {
      if (options.storageBlocked) throw new Error("Storage blocked");
      return {
        getItem: (name) => storage.get(name) ?? null,
        setItem(name, value) {
          if (options.storageFull) throw new Error("Quota exceeded");
          storage.set(name, value);
        },
      };
    },
    setTimeout(callback) { const id = ++nextTimer; timers.set(id, callback); return id; },
    clearTimeout(id) { timers.delete(id); },
    fetch(url, init) {
      return new Promise((resolve, reject) => {
        requests.push({ url, init, resolve, reject });
        init.signal.addEventListener("abort", () => reject(new Error("Aborted")), { once: true });
      });
    },
  };
  vm.runInNewContext(source, {
    window, AbortController,
    Date: class extends Date { static now() { return now; } },
    document: {
      getElementById: (id) => elements.get(id),
      querySelector: () => counter,
      documentElement: { classList: { add() {} } },
    },
  });
  return {
    elements, counter, requests, timers, storage,
    status: elements.get("pageview-status"), retryButton: elements.get("pageview-retry"),
    async reply(data = { key, value: "42" }, response = {}, request = requests.at(-1)) {
      request.resolve({ ok: true, json: async () => data, ...response });
      await flush();
    },
    async fail() { requests.at(-1).reject(new Error("Network unavailable")); await flush(); },
    async timeout() {
      const [id, callback] = timers.entries().next().value;
      timers.delete(id); callback(); await flush();
    },
    async retry() { elements.get("pageview-retry").listeners.click(); await flush(); },
  };
}

test("local and non-production previews never request or count visits", () => {
  for (const hostname of ["", "localhost", "127.0.0.1", "preview.example.com"]) {
    const state = setup({ hostname });
    assert.equal(state.requests.length, 0);
    assert.equal(state.status.textContent, "发布后统计");
    assert.equal(state.retryButton.hidden, true);
  }
});

test("missing counter markup exits without requests", () => {
  assert.equal(setup({ missingElement: "pageview-status" }).requests.length, 0);
});

test("one initial request increments the dedicated key without credentials or referrer", () => {
  const state = setup();
  assert.equal(state.requests.length, 1);
  assert.equal(state.requests[0].url, "https://countapi.mileshilliard.com/api/v1/hit/" + key);
  assert.equal(state.requests[0].init.credentials, "omit");
  assert.equal(state.requests[0].init.referrerPolicy, "no-referrer");
  assert.equal(state.requests[0].init.cache, "no-store");
  assert.equal(state.status.textContent, "统计中");
  assert.equal(state.retryButton.hidden, true);
});

test("valid numeric strings display and cache only the confirmed server value", async () => {
  const state = setup();
  await state.reply();
  assert.equal(state.status.textContent, "42");
  assert.equal(state.counter.dataset.state, "live");
  assert.match(state.status.title, /北京时间.*20:00:00/);
  assert.deepEqual(JSON.parse(state.storage.get(storageKey)), { key, value: 42, verifiedAt: now });
  assert.equal(state.retryButton.hidden, true);
  assert.equal(state.timers.size, 0);
  assert.equal(state.requests.length, 1);
});

test("zero is a valid confirmed count", async () => {
  const state = setup();
  await state.reply({ key, value: 0 });
  assert.equal(state.status.textContent, "0");
  assert.equal(state.counter.dataset.state, "live");
});

test("failed increment recovers with a read of the SAME counter, never another hit", async () => {
  const state = setup();
  await state.fail();
  assert.equal(state.requests.length, 2);
  assert.equal(state.requests[1].url, "https://countapi.mileshilliard.com/api/v1/get/" + key);
  await state.reply({ key, value: 52 });
  assert.equal(state.status.textContent, "52");
  assert.equal(state.counter.dataset.state, "live");
});

test("timeouts abort requests and stop after one read-only recovery", async () => {
  const state = setup();
  await state.timeout();
  assert.equal(state.requests[0].init.signal.aborted, true);
  await state.timeout();
  assert.equal(state.requests[1].init.signal.aborted, true);
  assert.equal(state.requests.length, 2);
  assert.equal(state.timers.size, 0);
  assert.equal(state.status.textContent, "计数服务暂不可用");
  assert.equal(state.retryButton.hidden, false);
});

test("HTTP errors and invalid JSON are not treated as counts", async () => {
  const state = setup();
  await state.reply({ key, value: 999 }, { ok: false });
  await state.reply(null, { json: async () => { throw new Error("Invalid JSON"); } });
  assert.equal(state.counter.dataset.state, "unavailable");
  assert.equal(state.storage.size, 0);
});

test("rejects missing, wrong-key, non-integer, negative, boolean and unsafe values", async () => {
  for (const value of [null, undefined, true, false, "", " ", "<b>1</b>", "1.5", 1.5, -1, NaN, Infinity, 9007199254740992, "9007199254740992", {}]) {
    const state = setup();
    await state.reply({ key, value });
    await state.fail();
    assert.equal(state.counter.dataset.state, "unavailable", String(value));
    assert.equal(state.storage.size, 0);
  }
  for (const data of [null, {}, { key: "someone-else", value: 100 }]) {
    const state = setup(); await state.reply(data); await state.fail();
    assert.equal(state.counter.dataset.state, "unavailable");
  }
});

test("outages retain the last confirmed count with an explicit non-live label and timestamp", async () => {
  const cached = { key, value: 41, verifiedAt: now - 60000 };
  const state = setup({ cache: cached });
  assert.equal(state.status.textContent, "41（最近确认）");
  assert.match(state.status.title, /19:59:00.*未获得实时结果/);
  await state.fail(); await state.fail();
  assert.equal(state.status.textContent, "41（最近确认）");
  assert.equal(state.counter.dataset.state, "cached");
  assert.deepEqual(JSON.parse(state.storage.get(storageKey)), cached);
  assert.equal(state.retryButton.hidden, false);
});

test("cached counts become live only after a valid response", async () => {
  const state = setup({ cache: { key, value: 41, verifiedAt: now - 60000 } });
  await state.reply({ key, value: 42 });
  assert.equal(state.status.textContent, "42");
  assert.equal(state.counter.dataset.state, "live");
});

test("invalid, foreign and future cache entries are ignored", () => {
  for (const cache of ["not-json", null, { key: "other", value: 1, verifiedAt: now },
    { key, value: null, verifiedAt: now }, { key, value: 1, verifiedAt: now + 1 },
    { key, value: 1, verifiedAt: "yesterday" }, { key, value: 1, verifiedAt: 0 }]) {
    assert.equal(setup({ cache }).status.textContent, "统计中");
  }
});

test("blocked or full storage never hides a valid live result", async () => {
  for (const options of [{ storageBlocked: true }, { storageFull: true }]) {
    const state = setup(options); await state.reply();
    assert.equal(state.status.textContent, "42");
    assert.equal(state.counter.dataset.state, "live");
  }
});

test("manual retries only read and concurrent clicks cannot create extra requests", async () => {
  const state = setup();
  await state.fail(); await state.fail();
  await state.retry(); await state.retry();
  assert.equal(state.requests.length, 3);
  assert.match(state.requests[2].url, /\/get\//);
  await state.reply({ key, value: 53 });
  assert.equal(state.status.textContent, "53");
  assert.equal(state.requests.filter((r) => r.url.includes("/hit/")).length, 1);
});
