(() => {
  const status = document.getElementById("pageview-status");
  const retry = document.getElementById("pageview-retry");
  const counter = document.querySelector(".pageviews");
  if (!status || !retry || !counter) return;

  document.documentElement.classList.add("js-enabled");

  // Preview visits must not contribute to the public site's count.
  if (window.location.hostname !== "zhaotaotao0215-lab.github.io") {
    status.textContent = "发布后统计";
    return;
  }

  const key = "zhaotaotao0215-lab-github-io-home-20261203";
  const endpoint = "https://countapi.mileshilliard.com/api/v1/";
  const storageKey = "pageviews:countapi:" + key;
  const description = "自 2026-12-03 起的累计浏览量，包含部署测试访问；不是独立访客人数，未合并旧服务历史。";
  let confirmed;
  let busy = false;

  const parseValue = (value) => {
    if (typeof value !== "number" && !(typeof value === "string" && /^\d+$/.test(value))) return null;
    const number = Number(value);
    return Number.isSafeInteger(number) && number >= 0 ? number : null;
  };

  try {
    const cached = JSON.parse(window.localStorage.getItem(storageKey));
    if (cached && cached.key === key && parseValue(cached.value) !== null &&
        Number.isSafeInteger(cached.verifiedAt) && cached.verifiedAt > 0 && cached.verifiedAt <= Date.now()) {
      confirmed = { key, value: parseValue(cached.value), verifiedAt: cached.verifiedAt };
    }
  } catch {
    // Storage may be unavailable; the live counter does not depend on it.
  }

  const display = (live = false) => {
    if (confirmed) {
      status.textContent = confirmed.value.toLocaleString("zh-CN") + (live ? "" : "（最近确认）");
      const checkedAt = new Date(confirmed.verifiedAt).toLocaleString("zh-CN", { timeZone: "Asia/Shanghai", hour12: false });
      status.title = "北京时间 " + checkedAt + (live ? " 获取的服务端计数。" : " 确认的服务端计数，当前未获得实时结果。");
      counter.dataset.state = live ? "live" : "cached";
      counter.title = description + " " + status.title;
    } else {
      status.textContent = busy ? "统计中" : "计数服务暂不可用";
      status.title = "";
      counter.dataset.state = busy ? "loading" : "unavailable";
      counter.title = description;
    }
  };

  const request = async (action) => {
    const controller = new AbortController();
    const timeout = window.setTimeout(() => controller.abort(), 10000);
    try {
      const response = await window.fetch(endpoint + action + "/" + key, {
        cache: "no-store",
        credentials: "omit",
        referrerPolicy: "no-referrer",
        signal: controller.signal,
      });
      if (!response.ok) throw new Error("Counter request failed");
      const data = await response.json();
      const value = data && parseValue(data.value);
      if (!data || data.key !== key || value === null) throw new Error("Invalid counter response");
      confirmed = { key, value, verifiedAt: Date.now() };
      try {
        window.localStorage.setItem(storageKey, JSON.stringify(confirmed));
      } catch {
        // A storage failure must not hide a verified server response.
      }
    } finally {
      window.clearTimeout(timeout);
    }
  };

  const load = async (increment = false) => {
    if (busy) return;
    busy = true;
    retry.hidden = true;
    retry.disabled = true;
    display();
    let live = false;
    try {
      // Only the initial page load increments. Recovery and manual retries are read-only.
      if (increment) {
        try {
          await request("hit");
          live = true;
        } catch {
          await request("get");
          live = true;
        }
      } else {
        await request("get");
        live = true;
      }
    } catch {
      // Keep the last confirmed value, clearly marked as non-live, during outages.
    } finally {
      busy = false;
      display(live);
      retry.disabled = false;
      retry.hidden = live;
    }
  };

  retry.addEventListener("click", () => load());
  load(true);
})();
