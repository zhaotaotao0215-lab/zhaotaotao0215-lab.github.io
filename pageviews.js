(() => {
  const status = document.getElementById("pageview-status");
  const retry = document.getElementById("pageview-retry");
  const badge = document.getElementById("pageview-badge");
  const todayValue = document.getElementById("pageview-today");
  const totalValue = document.getElementById("pageview-total");
  const counter = document.querySelector(".pageviews");
  if (!status || !retry || !badge || !todayValue || !totalValue || !counter) return;

  document.documentElement.classList.add("js-enabled");

  // Preview visits must not contribute to the public site's count.
  if (window.location.hostname !== "zhaotaotao0215-lab.github.io") {
    status.textContent = "发布后统计";
    return;
  }

  const key = "zhaotaotao0215-lab-github-io-home-20261203";
  const endpoint = "https://countapi.mileshilliard.com/api/v1/";
  const storageKey = "pageviews:countapi:" + key;
  const description = "今日按北京时间统计，自 2026-12-09 恢复计数；累计沿用自 2026-12-03 起的计数，包含测试访问，不是独立访客人数。";
  const dayLength = 86400000;
  const beijingOffset = 8 * 3600000;
  const beijingDay = (time = Date.now()) => new Date(time + beijingOffset).toISOString().slice(0, 10);
  let busy = false;

  const parseValue = (value) => {
    if (typeof value !== "number" && !(typeof value === "string" && /^\d+$/.test(value))) return null;
    const number = Number(value);
    return Number.isSafeInteger(number) && number >= 0 ? number : null;
  };

  const metric = (name, metricKey, cacheKey, day) => {
    const item = { name, key: metricKey, cacheKey, day, live: false };
    try {
      const cached = JSON.parse(window.localStorage.getItem(cacheKey));
      if (cached && cached.key === metricKey && parseValue(cached.value) !== null &&
          Number.isSafeInteger(cached.verifiedAt) && cached.verifiedAt > 0 && cached.verifiedAt <= Date.now() &&
          (!day || beijingDay(cached.verifiedAt) === day)) {
        item.confirmed = { key: metricKey, value: parseValue(cached.value), verifiedAt: cached.verifiedAt };
      }
    } catch {
      // Storage may be unavailable; the live counter does not depend on it.
    }
    return item;
  };

  const total = metric("累计", key, storageKey);
  const dailyMetric = () => {
    const day = beijingDay();
    return metric("今日", key + "-daily-" + day, storageKey + ":today", day);
  };
  let today = dailyMetric();

  const display = () => {
    const items = [today, total];
    const current = (item) => !item.day || item.day === beijingDay();
    const hasValue = (item) => current(item) && !!item.confirmed;
    const anyValue = items.some(hasValue);
    const allLive = items.every((item) => current(item) && item.live);
    const number = (item) => hasValue(item) ? item.confirmed.value.toLocaleString("zh-CN") : "—";
    const notes = items.filter((item) => !current(item) || !item.live).map((item) =>
      item.name + (hasValue(item) ? "最近确认" : busy ? "统计中" : "暂不可用"));
    todayValue.textContent = number(today);
    totalValue.textContent = number(total);
    badge.hidden = !anyValue;
    badge.setAttribute("aria-label", "今日浏览量 " + number(today) + "，累计浏览量 " + number(total));
    status.hidden = allLive;
    status.textContent = anyValue ? notes.join("；") : busy ? "统计中" : "计数服务暂不可用";
    counter.dataset.state = allLive ? "live" : anyValue ? "partial" : busy ? "loading" : "unavailable";
    counter.title = description + " " + items.filter(hasValue).map((item) => {
      const checkedAt = new Date(item.confirmed.verifiedAt).toLocaleString("zh-CN", { timeZone: "Asia/Shanghai", hour12: false });
      return item.name + "：北京时间 " + checkedAt + (item.live ? " 获取。" : " 最近确认，非实时结果。");
    }).join(" ");
    retry.hidden = busy || allLive;
    retry.disabled = busy;
  };

  const request = async (item, action) => {
    const controller = new AbortController();
    const timeout = window.setTimeout(() => controller.abort(), 10000);
    try {
      const response = await window.fetch(endpoint + action + "/" + item.key, {
        cache: "no-store",
        credentials: "omit",
        referrerPolicy: "no-referrer",
        signal: controller.signal,
      });
      // A missing date-specific key means that day has no recorded views yet.
      const data = await response.json();
      const emptyDay = item.day && action === "get" && response.status === 404 && data?.error === "Key not found";
      if (!response.ok && !emptyDay) throw new Error("Counter request failed");
      if (emptyDay) {
        data.key = item.key;
        data.value = 0;
      }
      const value = data && parseValue(data.value);
      if (!data || data.key !== item.key || value === null) throw new Error("Invalid counter response");
      if (item.day && item.day !== beijingDay()) return;
      item.confirmed = { key: item.key, value, verifiedAt: Date.now() };
      item.live = true;
      try {
        window.localStorage.setItem(item.cacheKey, JSON.stringify(item.confirmed));
      } catch {
        // A storage failure must not hide a verified server response.
      }
    } finally {
      window.clearTimeout(timeout);
    }
  };

  const load = async (increment = false) => {
    if (busy) return;
    if (today.day !== beijingDay()) today = dailyMetric();
    busy = true;
    today.live = false;
    total.live = false;
    display();
    const update = async (item) => {
      // Only the initial page load increments. Recovery and manual retries are read-only.
      try {
        if (increment) {
          try {
            await request(item, "hit");
          } catch {
            await request(item, "get");
          }
        } else {
          await request(item, "get");
        }
      } catch {
        // Keep confirmed values visibly marked as non-live during outages.
      }
      display();
    };
    await Promise.all([update(total), update(today)]);
    busy = false;
    display();
    if (today.day !== beijingDay()) load();
  };

  const refreshDay = () => {
    display();
    if (today.day !== beijingDay()) load();
  };
  const scheduleMidnight = () => {
    window.setTimeout(() => {
      refreshDay();
      scheduleMidnight();
    }, dayLength - ((Date.now() + beijingOffset) % dayLength));
  };

  retry.addEventListener("click", () => load());
  window.addEventListener("focus", refreshDay);
  document.addEventListener("visibilitychange", refreshDay);
  scheduleMidnight();
  load(true);
})();
