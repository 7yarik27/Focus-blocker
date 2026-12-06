(async () => {
  const $ = id => document.getElementById(id);
  const svg = p => `<svg class="ico" viewBox="0 0 24 24">${p}</svg>`;
  const bell = '<path d="M6 8a6 6 0 1 1 12 0c0 7 3 8 3 8H3s3-1 3-8"/><path d="M10.3 20a1.9 1.9 0 0 0 3.4 0"/>';
  const ICON = {
    bell: svg(bell),
    bellOff: svg(bell + '<path d="M3 3l18 18"/>'),
    sun: svg('<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>'),
    moon: svg('<path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z"/>'),
    plus: svg('<path d="M12 5v14M5 12h14"/>'),
    minus: svg('<path d="M5 12h14"/>'),
    x: svg('<path d="M6 6l12 12M18 6L6 18"/>')
  };
  const el = (tag, cls, text) => {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text) e.textContent = text;
    return e;
  };

  let d = await getData(), sure = false, armed = false, errTimer;
  const t = (k, v) => tr(d.prefs.lang, k, v);
  const CIRC = 565.49; // 2π·90

  function err(k) {
    $("err").textContent = t(k);
    clearTimeout(errTimer);
    errTimer = setTimeout(() => $("err").textContent = "", 3000);
  }

  function applyPrefs() {
    document.documentElement.dataset.theme = d.prefs.theme;
    document.documentElement.lang = d.prefs.lang;
    applyI18n(d.prefs.lang);
    $("sound").innerHTML = d.prefs.sound ? ICON.bell : ICON.bellOff;
    $("theme").innerHTML = d.prefs.theme === "dark" ? ICON.sun : ICON.moon;
    $("lang").textContent = d.prefs.lang.toUpperCase();
    $("stop").textContent = t(sure ? "stopSure" : "stop");
    $("stop").classList.toggle("sure", sure);
    $("start").textContent = t(armed ? "startSure" : "start");
    $("start").classList.toggle("armed", armed);
  }

  // ----- number steppers (− [n] +) with press-and-hold -----
  function hold(btn, fn) {
    let t1, t2;
    const stop = () => { clearTimeout(t1); clearInterval(t2); };
    btn.onpointerdown = e => { e.preventDefault(); fn(); t1 = setTimeout(() => t2 = setInterval(fn, 80), 400); };
    btn.onclick = e => { if (e.detail === 0) fn(); };
    ["pointerup", "pointerleave", "pointercancel"].forEach(ev => btn.addEventListener(ev, stop));
  }
  document.querySelectorAll(".stepper").forEach(box => {
    const min = +box.dataset.min, max = +box.dataset.max;
    const dec = el("button"), inc = el("button"), inp = el("input");
    dec.type = inc.type = "button";
    dec.innerHTML = ICON.minus; inc.innerHTML = ICON.plus;
    inp.id = box.dataset.id; inp.type = "number"; inp.min = min; inp.max = max; inp.inputMode = "numeric";
    const clamp = n => Math.min(max, Math.max(min, n));
    const step = n => { inp.value = clamp((+inp.value || 0) + n); saveCfg(); };
    hold(dec, () => step(-1)); hold(inc, () => step(1));
    inp.oninput = saveCfg;
    inp.onchange = () => { inp.value = clamp(+inp.value || 0); saveCfg(); };
    box.append(dec, inp, inc);
  });

  // ----- sites -----
  function renderList() {
    const ul = $("list");
    ul.textContent = "";
    if (!d.sites.length) ul.append(el("li", "empty", t("empty")));
    d.sites.forEach((s, i) => {
      const li = el("li", s.on ? "" : "off");
      const cb = el("input", "tick");
      cb.type = "checkbox"; cb.checked = s.on;
      cb.onchange = () => { s.on = cb.checked; li.className = s.on ? "" : "off"; set({ sites: d.sites }); };
      const name = el("span", "name", s.host);
      name.onclick = () => cb.click();
      const del = el("button", "x");
      del.type = "button"; del.innerHTML = ICON.x;
      del.onclick = () => { d.sites.splice(i, 1); set({ sites: d.sites }); renderList(); };
      li.append(cb, el("span", "tile", s.host[0]), name, del);
      ul.append(li);
    });
  }

  function addSite(raw) {
    const host = normHost(raw);
    if (!host) return err("errSite");
    const ex = d.sites.find(s => s.host === host);
    if (ex) ex.on = true; else d.sites.push({ host, on: true });
    set({ sites: d.sites });
    renderList();
    $("site").value = "";
  }

  function saveCfg() {
    d.cfg = { h: +$("h").value || 0, m: +$("m").value || 0, breaks: $("brk").checked, every: +$("every").value || 0, rest: +$("rest").value || 0, strict: $("strict").checked };
    $("brkFields").hidden = !d.cfg.breaks;
    set({ cfg: d.cfg });
  }

  // ----- running view -----
  function draw() {
    const s = d.session;
    $("setup").hidden = !!s;
    $("run").hidden = !s;
    if (!s) return;
    const now = Date.now(), focus = s.phase === "focus", brk = s.breakMs > 0;
    const dur = s.phaseEnd - (s.phaseStart ?? s.start);
    const frac = dur > 0 ? Math.max(0, Math.min(1, (s.phaseEnd - now) / dur)) : 0;
    $("arc").style.strokeDashoffset = CIRC * (1 - frac);
    $("arc").setAttribute("class", "arc" + (focus ? "" : " break"));
    $("phase").textContent = t(s.phase);
    $("phase").className = "pill" + (focus ? "" : " break");
    $("big").textContent = fmt(s.phaseEnd - now);
    $("sub").textContent = t(phaseKey(s));

    const last = s.phaseEnd >= s.end, hasNext = brk && focus && !last;
    $("stats").hidden = last && !hasNext;
    $("totalbox").hidden = last;
    $("totalv").textContent = fmt(s.end - now);
    $("nextbox").hidden = !hasNext;
    $("nextv").textContent = fmt(s.breakMs + (s.carry || 0));

    $("postpone").hidden = !(brk && (focus ? s.phaseEnd + s.focusMs < s.end : now + s.focusMs < s.end));
    $("postpone").textContent = t(focus ? "postpone" : "postponeBreak");
    $("stop").hidden = !!s.strict;
    $("locked").hidden = !s.strict;
  }

  // ----- init & events -----
  $("h").value = d.cfg.h; $("m").value = d.cfg.m; $("brk").checked = d.cfg.breaks;
  $("every").value = d.cfg.every; $("rest").value = d.cfg.rest; $("strict").checked = d.cfg.strict;
  $("brk").onchange = saveCfg;
  $("strict").onchange = saveCfg;
  $("postpone").onclick = () => api.runtime.sendMessage({ type: "postpone" });

  $("add").onclick = () => addSite($("site").value);
  $("site").onkeydown = e => { if (e.key === "Enter") addSite($("site").value); };
  $("addCur").onclick = async () => {
    const [tab] = await api.tabs.query({ active: true, currentWindow: true });
    const host = tab && /^https?:/.test(tab.url || "") ? normHost(tab.url) : null;
    host ? addSite(host) : err("errCur");
  };

  $("theme").onclick = () => { d.prefs.theme = d.prefs.theme === "dark" ? "light" : "dark"; set({ prefs: d.prefs }); applyPrefs(); };
  $("lang").onclick = () => { d.prefs.lang = d.prefs.lang === "ru" ? "en" : "ru"; set({ prefs: d.prefs }); applyPrefs(); renderList(); };
  $("sound").onclick = () => {
    d.prefs.sound = !d.prefs.sound;
    set({ prefs: d.prefs }); applyPrefs();
    if (d.prefs.sound) playChime("start");
  };

  $("start").onclick = async () => {
    saveCfg();
    const { h, m, breaks, every, rest } = d.cfg;
    const totalMs = (h * 60 + m) * 60000;
    if (totalMs <= 0) return err("errTime");
    if (!d.sites.some(s => s.on)) return err("errSites");
    if (breaks && (every <= 0 || rest <= 0)) return err("errBreak");
    if (d.cfg.strict && !armed) {
      armed = true; applyPrefs();
      setTimeout(() => { armed = false; applyPrefs(); }, 4000);
      return;
    }
    armed = false;
    await api.runtime.sendMessage({ type: "start", totalMs, strict: d.cfg.strict, focusMs: breaks ? every * 60000 : 0, breakMs: breaks ? rest * 60000 : 0 });
    d.session = (await getData()).session;
    draw();
  };

  $("stop").onclick = async () => {
    if (!sure) {
      sure = true; applyPrefs();
      setTimeout(() => { sure = false; applyPrefs(); }, 4000);
      return;
    }
    sure = false;
    await api.runtime.sendMessage({ type: "stop" });
  };

  api.storage.onChanged.addListener(ch => {
    if (ch.session) { d.session = ch.session.newValue || null; sure = false; applyPrefs(); draw(); }
  });

  applyPrefs(); renderList(); saveCfg(); draw();
  setInterval(draw, 250);
})();
