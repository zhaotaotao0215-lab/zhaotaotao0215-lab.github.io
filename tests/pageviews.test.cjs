const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");
const vm = require("node:vm");

const source = fs.readFileSync(path.join(__dirname, "..", "pageviews.js"), "utf8");
const key = "zhaotaotao0215-lab-github-io-home-20261203";
const storageKey = "pageviews:countapi:" + key;
const now = Date.parse("2026-12-09T12:00:00Z");
const dailyKey = key + "-daily-2026-12-09";
const flush = () => new Promise((resolve) => setImmediate(resolve));
const record = (value, recordKey = key, verifiedAt = now - 60000) => ({ key: recordKey, value, verifiedAt });

function setup(options = {}) {
  const elements = new Map();
  const requests = [];
  const timers = new Map();
  const storage = new Map();
  const listeners = {};
  const counter = { title: "", dataset: {} };
  let time = options.now ?? now;
  let nextTimer = 0;
  for (const [name, value] of [[storageKey, options.cache], [storageKey + ":today", options.dailyCache]]) {
    if (value !== undefined) storage.set(name, typeof value === "string" ? value : JSON.stringify(value));
  }
  for (const id of ["pageview-status", "pageview-retry", "pageview-badge", "pageview-today", "pageview-total"]) {
    elements.set(id, {
      hidden: id === "pageview-retry" || id === "pageview-badge", textContent: "", listeners: {}, attributes: {},
      addEventListener(event, callback) { this.listeners[event] = callback; },
      setAttribute(name, value) { this.attributes[name] = value; },
    });
  }
  if (options.missingElement) elements.delete(options.missingElement);
  const window = {
    location: { hostname: options.hostname ?? "zhaotaotao0215-lab.github.io" },
    addEventListener: (event, callback) => { listeners[event] = callback; },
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
    setTimeout(callback, delay) { const id = ++nextTimer; timers.set(id, { callback, delay }); return id; },
    clearTimeout(id) { timers.delete(id); },
    fetch(url, init) {
      return new Promise((resolve, reject) => {
        const request = { url, init, resolve, reject, pending: true, timerId: nextTimer };
        requests.push(request);
        init.signal.addEventListener("abort", () => {
          request.pending = false;
          reject(new Error("Aborted"));
        }, { once: true });
      });
    },
  };
  vm.runInNewContext(source, {
    window, AbortController,
    Date: class extends Date { static now() { return time; } },
    document: {
      getElementById: (id) => elements.get(id),
      querySelector: () => counter,
      documentElement: { classList: { add() {} } },
      addEventListener: (event, callback) => { listeners[event] = callback; },
    },
  });
  const pending = (name) => requests.findLast((r) => r.pending &&
    (name === "total" ? r.url.endsWith("/" + key) : r.url.includes("/" + key + "-daily-")));
  return {
    elements, counter, requests, timers, storage,
    status: elements.get("pageview-status"), retryButton: elements.get("pageview-retry"),
    badge: elements.get("pageview-badge"), today: elements.get("pageview-today"), total: elements.get("pageview-total"),
    pending,
    async replyData(name, data, options = {}) {
      const request = pending(name);
      assert.ok(request, "pending " + name + " request");
      request.pending = false;
      request.resolve({
        ok: (options.status ?? 200) === 200, status: options.status ?? 200,
        json: async () => { if (options.jsonError) throw new Error("Invalid JSON"); return data; },
      });
      await flush();
    },
    async reply(name, value) { await this.replyData(name, { key: pending(name).url.split("/").at(-1), value }); },
    async succeed() { await this.reply("total", 162); await this.reply("today", 7); },
    async fail(name) {
      const request = pending(name); request.pending = false;
      request.reject(new Error("Network unavailable")); await flush();
    },
    async failBoth() { await this.fail("total"); await this.fail("today"); await this.fail("total"); await this.fail("today"); },
    async timeout(name) {
      const timerId = pending(name).timerId;
      const timer = timers.get(timerId); timers.delete(timerId); timer.callback(); await flush();
    },
    async retry() { elements.get("pageview-retry").listeners.click(); await flush(); },
    async focus(timestamp = time) { time = timestamp; listeners.focus(); await flush(); },
    async visibility(timestamp = time) { time = timestamp; listeners.visibilitychange(); await flush(); },
    async midnight(timestamp) {
      time = timestamp;
      const timer = timers.get(1); timers.delete(1); timer.callback(); await flush();
    },
    setTime(timestamp) { time = timestamp; },
  };
}

test("local and non-production previews do not count, request or schedule", () => {
  for (const hostname of ["", "localhost", "127.0.0.1", "preview.example.com"]) {
    const state = setup({ hostname });
    assert.equal(state.requests.length, 0);
    assert.equal(state.timers.size, 0);
    assert.equal(state.status.textContent, "发布后统计");
    assert.equal(state.badge.hidden, true);
  }
});

test("missing badge markup exits safely", () => {
  assert.equal(setup({ missingElement: "pageview-today" }).requests.length, 0);
});

test("one initial hit per total and Beijing-date key, never resets total", () => {
  const state = setup();
  assert.deepEqual(state.requests.map((r) => r.url), [
    "https://countapi.mileshilliard.com/api/v1/hit/" + key,
    "https://countapi.mileshilliard.com/api/v1/hit/" + dailyKey,
  ]);
  for (const request of state.requests) {
    assert.equal(request.init.credentials, "omit");
    assert.equal(request.init.referrerPolicy, "no-referrer");
    assert.equal(request.init.cache, "no-store");
  }
  assert.equal(state.status.textContent, "统计中");
  assert.equal(state.retryButton.hidden, true);
});

test("Beijing day uses UTC+8, not UTC or host timezone", () => {
  for (const [time, date] of [["2026-12-08T15:59:59.999Z", "2026-12-08"],
    ["2026-12-08T16:00:00Z", "2026-12-09"], ["2026-12-31T16:00:00Z", "2027-01-01"]]) {
    const state = setup({ now: Date.parse(time) });
    assert.ok(state.pending("today").url.endsWith("-daily-" + date));
  }
});

test("both values render an accessible badge and save separate verified caches", async () => {
  const state = setup(); await state.succeed();
  assert.equal(state.today.textContent, "7");
  assert.equal(state.total.textContent, "162");
  assert.equal(state.badge.hidden, false);
  assert.equal(state.badge.attributes["aria-label"], "今日浏览量 7，累计浏览量 162");
  assert.equal(state.status.hidden, true);
  assert.equal(state.counter.dataset.state, "live");
  assert.match(state.counter.title, /今日：北京时间.*20:00:00/);
  assert.deepEqual(JSON.parse(state.storage.get(storageKey)), record(162, key, now));
  assert.deepEqual(JSON.parse(state.storage.get(storageKey + ":today")), record(7, dailyKey, now));
  assert.equal(state.retryButton.hidden, true);
  assert.equal(state.timers.size, 1, "only read-only midnight refresh remains scheduled");
});

test("numeric strings and zero are valid; totals are never added together", async () => {
  const state = setup(); await state.reply("total", "10023"); await state.reply("today", 0);
  assert.equal(state.total.textContent, "10,023");
  assert.equal(state.today.textContent, "0");
  assert.equal(state.counter.dataset.state, "live");
});

test("single-metric failure falls back to reading the same key without losing the other metric", async () => {
  const state = setup(); await state.reply("total", 162); await state.fail("today");
  assert.match(state.pending("today").url, new RegExp("/get/" + dailyKey + "$"));
  assert.equal(state.total.textContent, "162");
  await state.reply("today", 7);
  assert.equal(state.counter.dataset.state, "live");
  assert.equal(state.requests.filter((r) => r.url.includes("/hit/")).length, 2);
});

test("timeouts abort each metric and stop after one read-only recovery", async () => {
  const state = setup();
  for (const name of ["total", "today"]) { await state.timeout(name); await state.timeout(name); }
  assert.equal(state.requests.length, 4);
  assert.ok(state.requests.every((r) => r.init.signal.aborted));
  assert.equal(state.status.textContent, "计数服务暂不可用");
  assert.equal(state.retryButton.hidden, false);
  assert.equal(state.badge.hidden, true);
  assert.equal(state.timers.size, 1);
});

test("failed today is a dash, not zero; verified total still shows", async () => {
  const state = setup(); await state.reply("total", 162); await state.fail("today"); await state.fail("today");
  assert.equal(state.today.textContent, "—");
  assert.equal(state.total.textContent, "162");
  assert.equal(state.status.textContent, "今日暂不可用");
  assert.equal(state.retryButton.hidden, false);
});

test("explicit missing daily key can be zero, but other 404/HTTP errors cannot", async () => {
  const state = setup(); await state.reply("total", 162); await state.fail("today");
  await state.replyData("today", { error: "Key not found" }, { status: 404 });
  assert.equal(state.today.textContent, "0");
  assert.equal(state.counter.dataset.state, "live");
  for (const name of ["today", "total"]) {
    const other = setup(); await other.fail(name);
    await other.replyData(name, { error: name === "total" ? "Key not found" : "Not found" }, { status: 404 });
    await other.reply(name === "total" ? "today" : "total", 10);
    assert.equal(other[name].textContent, "—");
  }
});

test("invalid JSON and missing, wrong-key, fractional, negative or unsafe numbers are rejected", async () => {
  for (const value of [null, undefined, true, false, "", " ", "<b>1</b>", "1.5", 1.5, -1, NaN, Infinity, 9007199254740992, "9007199254740992", {}]) {
    const state = setup(); await state.reply("today", 7); await state.reply("total", value); await state.fail("total");
    assert.equal(state.total.textContent, "—", String(value));
    assert.equal(state.storage.has(storageKey), false);
    assert.equal(state.today.textContent, "7");
  }
  for (const data of [null, {}, { key: "someone-else", value: 100 }]) {
    const state = setup(); await state.reply("total", 162); await state.replyData("today", data); await state.fail("today");
    assert.equal(state.today.textContent, "—");
  }
  const state = setup(); await state.reply("total", 162);
  await state.replyData("today", {}, { jsonError: true }); await state.fail("today");
  assert.equal(state.today.textContent, "—");
});

test("outages label cached values as last confirmed without incrementing cache", async () => {
  const cache = record(161); const dailyCache = record(6, dailyKey);
  const state = setup({ cache, dailyCache });
  assert.equal(state.total.textContent, "161"); assert.equal(state.today.textContent, "6");
  assert.equal(state.status.textContent, "今日最近确认；累计最近确认");
  await state.failBoth();
  assert.match(state.counter.title, /19:59:00 最近确认，非实时/);
  assert.deepEqual(JSON.parse(state.storage.get(storageKey)), cache);
  assert.deepEqual(JSON.parse(state.storage.get(storageKey + ":today")), dailyCache);
  assert.equal(state.retryButton.hidden, false);
});

test("legacy total cache remains compatible; previous-day cache is never shown as today", async () => {
  const state = setup({ cache: record(161), dailyCache: record(15, key + "-daily-2026-12-08", now - 86400000) });
  assert.equal(state.total.textContent, "161"); assert.equal(state.today.textContent, "—");
  await state.succeed();
  assert.equal(state.today.textContent, "7"); assert.equal(state.status.hidden, true);
  assert.equal(state.storage.size, 2);
});

test("invalid, foreign and future cache entries are ignored", () => {
  for (const cache of ["not-json", null, record(1, "other"), record(null), record(1, key, now + 1), record(1, key, 0)]) {
    assert.equal(setup({ cache }).total.textContent, "—");
  }
  assert.equal(setup({ dailyCache: record(100, dailyKey, now - 86400000) }).today.textContent, "—");
});

test("blocked or full storage never hides valid live results", async () => {
  for (const options of [{ storageBlocked: true }, { storageFull: true }]) {
    const state = setup(options); await state.succeed();
    assert.equal(state.counter.dataset.state, "live");
    assert.equal(state.total.textContent, "162"); assert.equal(state.today.textContent, "7");
  }
});

test("manual retry and concurrent focus events only read, never add extra hits", async () => {
  const state = setup(); await state.failBoth();
  await state.retry(); await state.retry(); await state.focus(); await state.visibility();
  assert.equal(state.requests.length, 6);
  assert.ok(state.requests.slice(4).every((r) => r.url.includes("/get/")));
  await state.succeed();
  assert.equal(state.requests.filter((r) => r.url.includes("/hit/")).length, 2);
  assert.equal(state.counter.dataset.state, "live");
});

test("Beijing midnight clears yesterday, preserves total, and reads the new day without a hit", async () => {
  const state = setup({ now: Date.parse("2026-12-09T15:59:59Z") }); await state.succeed();
  await state.midnight(Date.parse("2026-12-09T16:00:00Z"));
  assert.equal(state.today.textContent, "—"); assert.equal(state.total.textContent, "162");
  assert.ok(state.pending("today").url.endsWith("/get/" + key + "-daily-2026-12-10"));
  await state.reply("total", 165); await state.replyData("today", { error: "Key not found" }, { status: 404 });
  assert.equal(state.today.textContent, "0"); assert.equal(state.total.textContent, "165");
  assert.equal(state.requests.filter((r) => r.url.includes("/hit/")).length, 2);
  assert.equal(state.storage.size, 2);
});

test("focus after sleeping across days and years refreshes only the current date", async () => {
  const state = setup({ now: Date.parse("2026-12-31T15:00:00Z") }); await state.succeed();
  await state.focus(Date.parse("2027-01-01T02:00:00Z"));
  assert.ok(state.pending("today").url.endsWith("-daily-2027-01-01"));
  await state.succeed();
  assert.equal(state.counter.dataset.state, "live");
  assert.equal(state.requests.filter((r) => r.url.includes("/hit/")).length, 2);
});

test("responses crossing midnight cannot display or cache yesterday as today", async () => {
  const state = setup({ now: Date.parse("2026-12-09T15:59:59Z") });
  state.setTime(Date.parse("2026-12-09T16:00:01Z"));
  await state.reply("today", 999); await state.reply("total", 162);
  assert.equal(state.today.textContent, "—");
  assert.equal(state.storage.has(storageKey + ":today"), false);
  assert.ok(state.pending("today").url.includes("/get/"));
  assert.ok(state.pending("today").url.endsWith("-daily-2026-12-10"));
  await state.reply("today", 1); await state.reply("total", 162);
  assert.equal(state.today.textContent, "1");
  assert.equal(state.counter.dataset.state, "live");
});
