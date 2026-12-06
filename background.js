let S = { prefs: {}, sites: [], session: null };
const ready = getData().then(async d => { S = d; badge(); if (blocking()) await enforceTabs(); });

api.storage.onChanged.addListener(ch => {
  for (const k in ch) if (k in S) S[k] = ch[k].newValue ?? (k === "sites" ? [] : null);
});

const blocking = () => S.session?.phase === "focus";
const blockedUrl = u => api.runtime.getURL("blocked.html") + "?u=" + encodeURIComponent(u);
const isBlocked = u => {
  try { const x = new URL(u); return /^https?:$/.test(x.protocol) && !hostAllowed(x.hostname, S.sites); }
  catch { return false; }
};

api.webRequest.onBeforeRequest.addListener(async d => {
  await ready;
  return blocking() && isBlocked(d.url) ? { redirectUrl: blockedUrl(d.url) } : {};
}, { urls: ["http://*/*", "https://*/*"], types: ["main_frame"] }, ["blocking"]);

async function enforceTabs() {
  for (const t of await api.tabs.query({}))
    if (t.url && isBlocked(t.url)) api.tabs.update(t.id, { url: blockedUrl(t.url) });
}

function badge() {
  const on = blocking();
  api.browserAction.setBadgeText({ text: S.session ? (on ? "ON" : "II") : "" });
  api.browserAction.setBadgeBackgroundColor({ color: on ? "#d33a3a" : "#1f9d6b" });
}

async function save(session) {
  S.session = session;
  await set({ session });
  badge();
}

function notify(key, vars, chime) {
  const L = S.prefs.lang;
  if (chime && S.prefs.sound !== false) playChime(chime);
  api.notifications.create({
    type: "basic", iconUrl: api.runtime.getURL("icon.svg"),
    title: tr(L, key + "Title"), message: tr(L, key + "Body", vars)
  }).catch(() => {});
}

async function tick() {
  await ready;
  const s = S.session, now = Date.now();
  if (!s || now < s.phaseEnd) return;
  if (now >= s.end) { await save(null); return notify("nDone"); }
  if (s.phase === "focus") {
    const phaseEnd = Math.min(now + s.breakMs + (s.carry || 0), s.end);
    await save({ ...s, phase: "break", phaseStart: now, phaseEnd, carry: 0 });
    notify("nBreak", { n: Math.round((phaseEnd - now) / 60000) }, "start");
  } else {
    await save({ ...s, phase: "focus", phaseStart: now, phaseEnd: Math.min(now + (s.focusMs || Infinity), s.end) });
    notify("nFocus", {}, "end");
    enforceTabs();
  }
}
setInterval(tick, 1000);

api.runtime.onMessage.addListener(async m => {
  await ready;
  if (m.type === "start") {
    S.sites = (await getData()).sites;
    const now = Date.now(), end = now + m.totalMs;
    await save({
      start: now, end, phase: "focus", phaseStart: now, strict: !!m.strict, focusMs: m.focusMs, breakMs: m.breakMs,
      phaseEnd: Math.min(now + (m.focusMs || Infinity), end)
    });
    await enforceTabs();
  } else if (m.type === "stop" && !S.session?.strict) {
    await save(null);
  } else if (m.type === "postpone") {
    const s = S.session, now = Date.now();
    if (!s || !s.breakMs) return;
    if (s.phase === "focus") {
      // skip the upcoming break: focus continues one more interval, the break is banked for the next one
      if (s.phaseEnd + s.focusMs >= s.end) return;
      await save({ ...s, phaseEnd: s.phaseEnd + s.focusMs, carry: (s.carry || 0) + s.breakMs });
    } else {
      // end the break early: the unused rest is banked for the next break
      if (now + s.focusMs >= s.end) return;
      await save({ ...s, phase: "focus", phaseStart: now, phaseEnd: now + s.focusMs, carry: (s.carry || 0) + (s.phaseEnd - now) });
      enforceTabs();
    }
  }
});
