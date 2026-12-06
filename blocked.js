(async () => {
  const $ = id => document.getElementById(id);
  const orig = new URLSearchParams(location.search).get("u") || "";
  let d = await getData(), gone = false;
  try { $("host").textContent = new URL(orig).hostname; $("host").hidden = false; } catch {}

  function draw() {
    document.documentElement.dataset.theme = d.prefs.theme;
    applyI18n(d.prefs.lang);
    const box = $("links");
    box.textContent = "";
    d.sites.filter(s => s.on).forEach(s => {
      const a = document.createElement("a");
      a.href = "https://" + s.host; a.textContent = s.host;
      box.append(a);
    });
  }

  function tick() {
    const s = d.session;
    if (!s || s.phase !== "focus") {
      if (orig && !gone) { gone = true; location.replace(orig); }
      return;
    }
    $("time").textContent = fmt(s.phaseEnd - Date.now());
    $("what").textContent = tr(d.prefs.lang, phaseKey(s));
    const dur = s.phaseEnd - (s.phaseStart ?? s.start);
    $("fill").style.width = (dur > 0 ? Math.max(0, Math.min(1, (s.phaseEnd - Date.now()) / dur)) * 100 : 0) + "%";
  }

  api.storage.onChanged.addListener(ch => {
    for (const k in ch) d[k] = ch[k].newValue ?? (k === "sites" ? [] : null);
    draw();
  });
  draw(); tick();
  setInterval(tick, 250);
})();
