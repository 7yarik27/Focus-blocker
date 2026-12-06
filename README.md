<div align="center">

<img src="icon.svg" alt="Focus Lock logo" width="72" />

# Focus Lock

**Blocks every site except the ones you study on.**
Timed study sessions, automatic breaks and a saved allowlist — right in your Firefox toolbar.

![Firefox 142+](https://img.shields.io/badge/Firefox-142%2B-FF7139?logo=firefoxbrowser&logoColor=white)
![Version](https://img.shields.io/badge/version-1.3.0-45A1FF)
![License](https://img.shields.io/badge/License-MIT-22C55E)
![PRs welcome](https://img.shields.io/badge/PRs-welcome-8B5CF6)
![Data collection](https://img.shields.io/badge/data%20collection-none-0EA5E9)

</div>

I built Focus Lock for my own studies: during a session it blocks the whole web
except the sites I actually need — docs, GitHub, university portals. It helped me
stay on task, so I open-sourced it. MIT licensed, no data collection, no build step.

## Screenshots

| Popup (dark, EN) | Breaks enabled | Light theme (RU) |
| :---: | :---: | :---: |
| <img src="screenshots/popup-dark.png" width="250" alt="Popup, dark theme" /> | <img src="screenshots/popup-breaks.png" width="250" alt="Breaks settings" /> | <img src="screenshots/popup-light-ru.png" width="250" alt="Popup, light theme, Russian" /> |

| Session running | Strict mode — no Stop button |
| :---: | :---: |
| <img src="screenshots/session-running.png" width="260" alt="Live countdown ring" /> | <img src="screenshots/session-strict.png" width="260" alt="Strict mode session" /> |

## Features

- **Allowlist blocking** — during a session every website is blocked except the ones you add.
- **Timed sessions** — set hours and minutes; a live ring counts down to the end.
- **Automatic breaks** — optional; choose how often they happen and how long they last (e.g. 5 minutes every 30 minutes).
- **One-click allowlisting** — click **Add current site** to allow the tab you are on, or type a domain and press **+**.
- **Manage the list** — toggle a site's checkbox to switch it on/off without deleting it; **×** removes it. The list is saved between sessions and browser restarts.
- **Strict mode** — hides the Stop button until the timer ends. Read the warning below before enabling.
- **Custom blocked page** — blocked sites show a Focus Lock page instead of a browser error.
- **Light & dark themes**, **English & Russian** interface, **notifications** about sessions and breaks — toggles in the popup header (bell / sun–moon / EN–RU).
- **Private by design** — settings live in local browser storage; the manifest declares no data collection.

## Strict mode — read before enabling

> [!WARNING]
> With **Strict mode** on, the popup shows **no Stop button**. The session cannot be
> stopped early, and every site outside your allowlist stays blocked until the timer
> runs out — even if you change your mind. Try short sessions first.
>
> Strict mode is a self-commitment tool, not a security boundary. If you really need
> out: **restarting Firefox** unloads a temporary add-on (which ends the session), and
> an installed copy can always be disabled in `about:addons`.

## Requirements

- **Firefox 142 or newer** (desktop). Focus Lock uses Manifest V2 with blocking
  `webRequest`, which Firefox continues to support.

## Install from source

1. Download this repository (**Code → Download ZIP**) and unzip it, or clone it with git.
2. Open `about:debugging#/runtime/this-firefox` in Firefox.
3. Click **Load Temporary Add-on…** and select `manifest.json` (Firefox also accepts the ZIP).

> [!NOTE]
> Temporary add-ons are removed when Firefox restarts — load it again after a restart.
> A signed, permanent version on addons.mozilla.org is on the roadmap.

## Usage

1. Set the **session length** with the hour/minute steppers.
2. Optionally enable **Breaks** and set *Break every* / *Break length*.
3. Build your **allowed sites** list: type a domain (e.g. `github.com`) and press **+**,
   or open the tab you need and click **Add current site**.
4. Optionally enable **Strict mode** — see the warning above.
5. Press **Start**. The popup becomes a countdown ring; blocked sites show the Focus Lock page.
6. Without strict mode you can press **Stop** at any time. With strict mode the session runs to the end.

Header toggles: 🔔 notifications · ☀️/🌙 theme · EN/RU language.

## Permissions & privacy

| Permission | Why it is needed |
| --- | --- |
| `tabs` | Read the active tab's URL to enforce the allowlist and power **Add current site** |
| `storage` | Save settings, the allowlist and session state locally |
| `webRequest`, `webRequestBlocking` | Intercept and block requests to sites outside the allowlist |
| `notifications` | Notify you about sessions and breaks |
| `<all_urls>` | Enforce the allowlist on every website |

Focus Lock has no analytics, no accounts and no server of its own. Everything is
stored locally via `browser.storage`, and the manifest declares
`data_collection_permissions: none`.
