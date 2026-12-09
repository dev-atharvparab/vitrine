# Privacy Policy

_Last updated: 9 December 2026_

Vitrine is a New Tab page extension. It does not collect, sell or share personal data, and it has no server of its own.

## Data stored on your device

The following is saved with `chrome.storage.local`, which stays in your browser profile:

- Settings (style, clock format, city, wallpaper choice, dim level)
- Your shortcuts and their cached logos
- Reminders and notes
- A wallpaper image, if you upload one

Removing the extension deletes all of it.

## Network requests

Vitrine makes requests only to provide the features you see:

| Request | When | What is sent |
| --- | --- | --- |
| `www.bing.com` | Wallpaper is set to *Daily Photo* (once a day) | Nothing beyond a normal web request |
| `t1.gstatic.com` (Google favicon service) | The first time a shortcut's logo is shown | The shortcut's web address |
| `geocoding-api.open-meteo.com`, `api.open-meteo.com` | A city is set (at most every 30 minutes) | The city name, then its coordinates |

Searches are performed by opening the search engine you choose, exactly as if you had typed into its page.

## Permissions

| Permission | Purpose |
| --- | --- |
| `storage`, `unlimitedStorage` | Save your settings, notes and an uploaded wallpaper locally |
| `favicon` | Use your browser's cached site icons as a fallback |
| Host access to the services above | Download the photo, logos and weather |

## Contact

Questions: open an issue on the project's GitHub repository.
