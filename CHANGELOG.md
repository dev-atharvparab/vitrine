# Changelog

All notable changes to this project are documented here. The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and the project uses [Semantic Versioning](https://semver.org/).

## [1.1.0] - 2026-12-18

### Added
- Backup: export settings, shortcuts, reminders, notes and an uploaded photo to a file, and import it back. Imports are checked before anything is replaced.
- Edit shortcuts: rename them, change the link, or give them your own icon (an image link or an upload, shrunk to 128px).
- Default search engine setting, and 13 engines with prefixes (`ddg`, `bing`, `br`, `pp`, `wiki`, `maps`, `rd`, `amz` join `g`, `yt`, `gpt`, `cl`, `gh`).
- Pomodoro timer: a sheet in every style (Alt+P), a Glass widget, and a countdown in Minimal and Focus. It stays in step across open tabs.
- World clocks: up to three cities, in a Glass widget and Minimal's top line.
- Widget switches in Settings, with a check that they fit the Glass column.
- A recovery screen instead of a blank tab if start-up fails.
- A once-a-day check for a newer release on GitHub, with a small notice (can be turned off).

### Changed
- The battery widget is hidden in Brave, which always reports a full battery.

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
