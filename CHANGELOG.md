# Changelog

All notable changes to this project are documented here. The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and the project uses [Semantic Versioning](https://semver.org/).

## [Unreleased]

### Added
- Search your open tabs, bookmarks and history. Each is off until you switch it on in Settings, and the browser asks first.
- Commands in the search field: sums (`25*18`, `15% of 240`), unit and currency conversions (`10 km in miles`, `50 usd in inr`), `timer 15`, and `remind me to call mum tomorrow 5pm`.
- Reminders can have a due date. Dated ones come first in the Glass widget and turn red when they're late.

### Changed
- Settings is split into five short sections instead of one long list, with slim scrollbars.

### Fixed
- After closing Reminders or Notes with Esc, typing went into the hidden field instead of search.

## [1.1.0] - 2026-12-22

### Added
- Backup: export settings, shortcuts, reminders, notes and an uploaded photo to a file, and import it back. Imports are checked before anything is replaced.
- Edit shortcuts: rename them, change the link, or give them your own icon (an image link or an upload, shrunk to 128px).
- Default search engine setting, and 13 engines with prefixes (`ddg`, `bing`, `br`, `pp`, `wiki`, `maps`, `rd`, `amz` join `g`, `yt`, `gpt`, `cl`, `gh`).
- Pomodoro timer: a sheet in every style (Alt+P), a Glass widget, and a countdown in Minimal and Focus. It stays in step across open tabs.
- World clocks: up to three cities, in a Glass widget and under Minimal's header.
- All Apps: every shortcut in one panel, from the Glass dock or with Alt+A.
- Widget switches in Settings, with a check that they fit the Glass column.
- A recovery screen instead of a blank tab if start-up fails.
- A once-a-day check for a newer release on GitHub, with a small notice (can be turned off).

### Changed
- Glass is redesigned: a large centred clock, quieter single-colour widgets, and a dock with your first six shortcuts, All Apps and Settings instead of an icon grid.
- All three styles have a frosted glass clock.
- Focus shows a greeting, your default search engine and your first six shortcuts.
- Minimal has a numbered shortcut grid and an AM/PM tag.
- Without a battery reading, the Timer takes the Battery widget's place unless you've chosen your own widgets.
- The battery widget is hidden in Brave, which always reports a full battery.
- The Daily Photo loads at 1080p to use less memory.

### Fixed
- An older open tab could overwrite settings and shortcuts changed in a newer one.
- The weather widget's high and low touched the bottom edge.
- An empty World Clock widget did nothing when tapped; it now opens Settings to add a city.

## [1.0.0] - 2026-12-09

### Added
- Three styles: Glass, Minimal and Focus, switchable in Settings or with Alt+S.
- Quick search with shortcut matches and engine prefixes (`yt`, `gpt`, `cl`, `gh`).
- Shortcuts with high-resolution logos, automatic dark tiles for white logos, and press-and-hold editing.
- Widgets: weather (Open-Meteo), calendar, reminders, notes, battery.
- Wallpaper from Bing's photo of the day, an image link, or an uploaded photo.
- Fit-to-window scaling for any display scaling.
- Month calendar in every style (Alt+C), with month navigation.
- Adaptive shading: text areas darken according to the wallpaper's brightness.
- Glass clarity slider in Settings (default 92% clear).
