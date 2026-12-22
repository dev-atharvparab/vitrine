# Privacy Policy

_Last updated: 22 December 2026_

Vitrine is a New Tab page extension. It does not collect, sell or share personal data, and it has no server of its own.

## Data stored on your device

The following is saved with `chrome.storage.local`, which stays in your browser profile:

- Settings (style, clock format, city, world clock cities, search engine, widgets, wallpaper choice, dim level)
- Your shortcuts, their cached logos and any icons you chose
- The day's exchange rates, if you've converted a currency
- Reminders, notes and the timer's state
- A wallpaper image, if you upload one

Removing the extension deletes all of it. **Export Backup** saves a copy as a file on your computer; Vitrine never uploads it anywhere.

## Network requests

Vitrine makes requests only to provide the features you see:

| Request | When | What is sent |
| --- | --- | --- |
| `www.bing.com` | Wallpaper is set to *Daily Photo* (once a day) | Nothing beyond a normal web request |
| `t1.gstatic.com` (Google favicon service) | The first time a shortcut's logo is shown | The shortcut's web address |
| `geocoding-api.open-meteo.com`, `api.open-meteo.com` | A city is set (at most every 30 minutes) | The city name, then its coordinates |
| `geocoding-api.open-meteo.com` | You add a world clock city (once) | The city name, to find its time zone |
| `api.frankfurter.dev` | You type a currency conversion (at most once a day) | Nothing beyond a normal web request; the amount and currencies are not sent |
| `api.github.com` | *Tell Me About Updates* is on (at most once a day) | Nothing beyond a normal web request |
| An icon link you enter | A shortcut uses an icon link you chose | Nothing beyond a normal web request |

Searches are performed by opening the search engine you choose, exactly as if you had typed into its page.

## Permissions

| Permission | Purpose |
| --- | --- |
| `storage`, `unlimitedStorage` | Save your settings, notes and an uploaded wallpaper locally |
| `favicon` | Use your browser's cached site icons as a fallback, and beside open tabs, bookmarks and history |
| `tabs` (optional) | Find and switch to open tabs from the search field |
| `bookmarks` (optional) | Find your bookmarks from the search field |
| `history` (optional) | Find pages you've visited from the search field |
| Host access to the services above | Download the photo, logos and weather |

The optional permissions are off until you switch them on in **Settings → Also Search**, and switching one off removes it. Vitrine reads tabs, bookmarks and history only while you're searching, shows the matches on screen, and neither saves nor sends them.

## Contact

Questions: open an issue on the project's GitHub repository.
