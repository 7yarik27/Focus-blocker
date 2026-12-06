const api = typeof browser !== "undefined" ? browser : chrome;

const I18N = {
  en: {
    title: "Focus Lock", total: "Session length", h: "h", min: "min",
    breaks: "Breaks", every: "Break every", rest: "Break length",
    sites: "Allowed sites", ph: "example.com", add: "Add", addCur: "Add current site",
    start: "Start", stop: "Stop", stopSure: "Click again to stop",
    focus: "Focus", break: "Break",
    untilBreak: "until break", untilFocus: "until focus", untilEnd: "until the end",
    left: "Session left", empty: "No sites yet",
    errTime: "Set the session length", errSites: "Select at least one site",
    errBreak: "Set break interval and length", errSite: "Invalid site address",
    errCur: "This page can't be added",
    sound: "Sound", theme: "Theme", language: "Language",
    postpone: "Postpone break", postponeBreak: "Postpone rest of break", nextBreak: "Next break",
    strict: "Strict mode", strictHint: "The session can't be stopped until the timer ends.",
    strictOn: "Strict mode: stopping is locked until the timer ends", startSure: "Sure? You won't be able to stop",
    blockedTitle: "This site is blocked", blockedText: "Focus time is on. Go back to studying.",
    allowed: "Allowed sites",
    nBreakTitle: "Break time", nBreakBody: "Sites are unblocked for {n} min.",
    nFocusTitle: "Back to focus", nFocusBody: "Distracting sites are blocked again.",
    nDoneTitle: "Session complete", nDoneBody: "Nice work! Everything is unblocked."
  },
  ru: {
    title: "Фокус", total: "Длительность сессии", h: "ч", min: "мин",
    breaks: "Перерывы", every: "Перерыв каждые", rest: "Длина перерыва",
    sites: "Разрешённые сайты", ph: "example.com", add: "Добавить", addCur: "Добавить текущий сайт",
    start: "Начать", stop: "Остановить", stopSure: "Нажми ещё раз, чтобы остановить",
    focus: "Учёба", break: "Перерыв",
    untilBreak: "до перерыва", untilFocus: "до конца перерыва", untilEnd: "до конца сессии",
    left: "До конца сессии", empty: "Список пуст",
    errTime: "Укажи длительность сессии", errSites: "Выбери хотя бы один сайт",
    errBreak: "Укажи интервал и длину перерыва", errSite: "Неверный адрес сайта",
    errCur: "Эту страницу нельзя добавить",
    sound: "Звук", theme: "Тема", language: "Язык",
    postpone: "Отложить перерыв", postponeBreak: "Отложить остаток перерыва", nextBreak: "Следующий перерыв",
    strict: "Строгий режим", strictHint: "Остановить сессию нельзя, пока не закончится таймер.",
    strictOn: "Строгий режим: остановка заблокирована до конца таймера", startSure: "Точно? Остановить будет нельзя",
    blockedTitle: "Сайт заблокирован", blockedText: "Идёт время учёбы. Возвращайся к делу.",
    allowed: "Разрешённые сайты",
    nBreakTitle: "Время отдыха", nBreakBody: "Сайты разблокированы на {n} мин.",
    nFocusTitle: "Снова за учёбу", nFocusBody: "Отвлекающие сайты снова заблокированы.",
    nDoneTitle: "Сессия завершена", nDoneBody: "Отличная работа! Всё разблокировано."
  }
};

const DARK = typeof matchMedia === "function" && matchMedia("(prefers-color-scheme: dark)").matches;
const DEFAULT_PREFS = { lang: (navigator.language || "").startsWith("ru") ? "ru" : "en", theme: DARK ? "dark" : "light", sound: true };
const DEFAULT_CFG = { h: 1, m: 0, breaks: true, every: 25, rest: 5, strict: false };

async function getData() {
  const d = await api.storage.local.get(["prefs", "sites", "cfg", "session"]);
  return {
    prefs: { ...DEFAULT_PREFS, ...d.prefs },
    sites: d.sites || [],
    cfg: { ...DEFAULT_CFG, ...d.cfg },
    session: d.session || null
  };
}
const set = o => api.storage.local.set(o);

function tr(lang, key, vars = {}) {
  let s = (I18N[lang] || I18N.en)[key] || key;
  for (const k in vars) s = s.replace("{" + k + "}", vars[k]);
  return s;
}
function applyI18n(lang) {
  document.querySelectorAll("[data-i18n]").forEach(e => e.textContent = tr(lang, e.dataset.i18n));
  document.querySelectorAll("[data-i18n-ph]").forEach(e => e.placeholder = tr(lang, e.dataset.i18nPh));
  document.querySelectorAll("[data-i18n-title]").forEach(e => e.title = tr(lang, e.dataset.i18nTitle));
}

function normHost(input) {
  try {
    let s = String(input).trim();
    if (!s) return null;
    if (!/^[a-z][a-z0-9+.-]*:\/\//i.test(s)) s = "https://" + s;
    const h = new URL(s).hostname.replace(/^www\./, "").toLowerCase();
    return h.includes(".") || h === "localhost" ? h : null;
  } catch { return null; }
}
function hostAllowed(host, sites) {
  host = host.replace(/^www\./, "").toLowerCase();
  return sites.some(s => s.on && (host === s.host || host.endsWith("." + s.host)));
}

const pad = n => String(n).padStart(2, "0");
function fmt(ms) {
  const t = Math.max(0, Math.ceil(ms / 1000));
  return [Math.floor(t / 3600), Math.floor(t / 60) % 60, t % 60].map(pad).join(":");
}
const phaseKey = s => s.phase === "focus" ? (s.phaseEnd < s.end ? "untilBreak" : "untilEnd") : "untilFocus";

let _ac;
function playChime(kind) {
  // start of break: gentle rising arpeggio; end of break: "ta-ta-taaa"
  const seq = kind === "start"
    ? [[523.25, 0, 0.5], [659.25, 0.16, 0.5], [783.99, 0.32, 0.9]]
    : [[783.99, 0, 0.35], [783.99, 0.28, 0.35], [1046.5, 0.56, 0.9]];
  try {
    _ac = _ac || new AudioContext();
    if (_ac.state === "suspended") _ac.resume();
    const t0 = _ac.currentTime + 0.02;
    for (const [f, at, dur] of seq) {
      const o = _ac.createOscillator(), g = _ac.createGain();
      o.type = "sine"; o.frequency.value = f;
      g.gain.setValueAtTime(0.0001, t0 + at);
      g.gain.exponentialRampToValueAtTime(0.22, t0 + at + 0.03);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + at + dur);
      o.connect(g); g.connect(_ac.destination);
      o.start(t0 + at); o.stop(t0 + at + dur + 0.05);
    }
  } catch {}
}
