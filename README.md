<p align="center">
  <img src="src/icons/icon-128.png" width="88" alt="">
</p>

<h1 align="center">Vitrine</h1>

<p align="center">
  A calm New Tab page for Chromium browsers, with three styles to choose from.<br>
  No account, no tracking, no build step.
</p>

<p align="center">
  <a href="../../releases/latest"><b>Download</b></a> ·
  <a href="#install">Install</a> ·
  <a href="#keyboard">Shortcuts</a> ·
  <a href="PRIVACY.md">Privacy</a>
</p>

![Vitrine — Glass style](docs/screenshots/glass.png)

## Three styles

Switch in **Settings → Style**, or press <kbd>Alt</kbd> + <kbd>S</kbd> anywhere.

| Glass | Minimal | Focus |
| --- | --- | --- |
| ![Glass](docs/screenshots/glass.png) | ![Minimal](docs/screenshots/minimal.png) | ![Focus](docs/screenshots/focus.png) |
| A home screen: a large glass clock, widgets and a dock, with every app one click away. | An oversized clock on the photo, everything else in small monospace. | A clock, a greeting, one search field and a quiet row of shortcuts. |

## What it does

- **Quick search.** Start typing anywhere. Your shortcuts show up first, then web searches. Pick your default engine from 13 (Google, DuckDuckGo, Bing, Brave, Perplexity, ChatGPT, Claude, YouTube, Wikipedia, Maps, GitHub, Reddit, Amazon), or prefix a query to use another: `yt`, `gpt`, `cl`, `pp`, `wiki`…
- **Your browser, too.** Optionally search open tabs, bookmarks and history from the same field. Each is off until you allow it in **Settings → Search**, and results never leave your computer.
- **Commands.** Type `25*18`, `10 km in miles`, `50 usd in inr`, `timer 15` or `remind me to call mum tomorrow 5pm`, then press Enter.
- **Shortcuts.** High-resolution logos, cached locally so tabs open instantly. White logos get a dark tile automatically. The Glass dock holds the first six; **All Apps** shows every one. Press and hold an icon to rearrange, rename, change its link or give it your own icon (a link or an uploaded image).
- **Widgets.** Weather, calendar, reminders, notes, battery, a Pomodoro timer and world clocks. Switch each one on or off in Settings. Reminders can be ticked off from the widget itself.
- **Timer.** A Pomodoro timer in every style (<kbd>Alt</kbd> + <kbd>P</kbd>) that keeps running across new tabs and chimes when time's up.
- **World clocks.** Up to three cities, in the Glass widget and under Minimal's header.
- **Backup.** Export everything you entered to a file and import it on another computer or after a reinstall.
- **Safe start.** If something ever stops Vitrine from starting, you get a screen to reload, export your data or reset settings, instead of a blank tab.
- **Calendar.** A month view in every style: a widget in Glass, a compact month in Minimal, and the date in Focus. Each opens a full calendar you can page through.
- **Readable on any photo.** Vitrine measures how bright the wallpaper is behind each piece of text and shades only those areas, so text stays legible on snow, sky or night shots.
- **Wallpaper.** Bing's photo of the day, any image link, or a photo from your computer, with a dim slider.
- **Fits any screen.** Every layout is designed on a fixed canvas and scaled to the window, so it looks the same at 100%, 125% or 150% display scaling.

## Install

### From a release

1. Download `vitrine-vX.Y.Z.zip` from the [latest release](../../releases/latest) and unzip it somewhere permanent.
2. Open `chrome://extensions` (or `brave://extensions`, `edge://extensions`).
3. Turn on **Developer mode**, click **Load unpacked**, and choose the unzipped folder.
4. Open a new tab and choose **Keep it** when the browser asks.

### From source

```sh
git clone https://github.com/dev-atharvparab/vitrine.git
```

Then follow steps 2–4 above, choosing the `src` folder.

> Chrome 138+ and Brave show a small footer on extension New Tab pages. Right-click it and choose **Hide footer on New Tab page**, or turn it off under **Customize Chrome / Customize Brave**.

<h2 id="keyboard">Keyboard</h2>

| Keys | Action |
| --- | --- |
| Any letter | Open quick search |
| <kbd>↑</kbd> <kbd>↓</kbd> <kbd>Enter</kbd> | Choose a result · <kbd>Ctrl</kbd> + <kbd>Enter</kbd> opens it in a new tab |
| <kbd>Alt</kbd> + <kbd>1</kbd>…<kbd>9</kbd> | Open shortcut 1–9 |
| <kbd>Alt</kbd> + <kbd>A</kbd> | All Apps (Glass) |
| <kbd>Alt</kbd> + <kbd>T</kbd> | Reminders |
| <kbd>Alt</kbd> + <kbd>N</kbd> | Notes |
| <kbd>Alt</kbd> + <kbd>C</kbd> | Calendar |
| <kbd>Alt</kbd> + <kbd>P</kbd> | Timer |
| <kbd>Alt</kbd> + <kbd>S</kbd> | Next style |
| <kbd>Esc</kbd> | Close whatever is open |

## Privacy

Everything you enter (settings, shortcuts, reminders, notes, an uploaded wallpaper) stays in your browser's local extension storage. Vitrine has no server and no analytics. It only contacts:

| Service | Why |
| --- | --- |
| `bing.com` | Photo of the day, if that wallpaper is selected |
| `gstatic.com` | Website logos for your shortcuts |
| `open-meteo.com` | Weather for the city you enter, and the time zone of a world clock city |
| `api.frankfurter.dev` | Exchange rates, once a day at most, only after you type a currency conversion |
| `api.github.com` | Once a day, whether a newer Vitrine exists (can be turned off) |

Details in [PRIVACY.md](PRIVACY.md).

## Development

No dependencies; only Node 18+ and a Chromium browser for the helper scripts.

```sh
npm run dev          # http://localhost:5173 — add /__demo?style=minimal for sample data
npm run icons        # render assets/icon.svg → src/icons/*.png
npm run screenshots  # regenerate docs/screenshots with headless Chrome
npm test             # check the command parser
npm run zip          # package src/ → dist/vitrine-vX.Y.Z.zip
```

Outside the extension the page falls back to `localStorage`, so the dev server behaves like the real thing apart from logo detection.

```
src/
  manifest.json
  newtab.html        all three layouts + shared overlays
  css/               base · glass · minimal · focus · overlays
  js/
    main.js          startup, fit-to-window, keyboard
    core.js          state, storage, defaults
    clock.js  calendar.js  weather.js  icons.js
    wallpaper.js     photo + adaptive shading
    apps.js          shortcuts, dock, All Apps, edit mode
    spotlight.js     search field and its results
    commands.js      sums, conversions, timers, reminders (parsing only)
    library.js       open tabs, bookmarks, history (optional permissions)
    rates.js         exchange rates
    sheets.js        reminders, notes, settings
    widgets.js       widget rendering, which widgets show, battery
    timer.js         Pomodoro timer
    worldclock.js    world clocks
    backup.js        export / import (loaded on use)
    update.js        new-release notice (loaded when idle)
    recover.js       recovery screen if start-up fails
scripts/             dev server, icon + screenshot rendering, zip
```

### Releasing

Bump `version` in `src/manifest.json` and `package.json`, update `CHANGELOG.md`, then:

```sh
git tag v1.1.0 && git push origin v1.1.0
```

GitHub Actions checks the tag matches the manifest and attaches the zip to a new release.

## Credits

Weather by [Open-Meteo](https://open-meteo.com). Daily photos by Bing. Screenshot wallpaper from [Unsplash](https://images.unsplash.com/photo-1506905925346-21bda4d32df4) (Unsplash License). Site logos are trademarks of their owners.

## License

[MIT](LICENSE)
