# Dropkeep privacy notice

Applies to version 1.0.0.

## What the developer receives

The extension sends no data to the developer. There is no developer backend, analytics, advertising, telemetry, crash reporting, affiliate referral or unique user ID. No account is required to use Dropkeep.

## Network requests

Each check sends a public HTTPS GET request to each of these two locations.

- [Epic Games promotions](https://store-site-backend-static.ak.epicgames.com/freeGamesPromotions?locale=en-US)
- [Steam game specials](https://store.steampowered.com/search/results/?query&start=0&count=100&maxprice=free&specials=1&category1=998&infinite=1&l=english)

All users request the same URLs. The code sets `credentials: 'omit'`, `referrerPolicy: 'no-referrer'`, `redirect: 'error'` and `cache: 'no-store'`. It does not read account details, cookies, passwords, browsing history, open tabs, installed games or the user's location. It does not send local settings or usage records. Artwork and code ship inside the extension.

Like any web request, these connections expose network metadata such as IP address, the time of the request and normal browser headers to the receiving stores and their infrastructure. See the [Epic privacy policy](https://legal.epicgames.com/epicgames/privacypolicy) and [Valve privacy policy](https://store.steampowered.com/privacy_agreement/).

Checks start when the extension is installed. To stop scheduled network requests, turn off **Automatic checks** in Settings. An in-progress check may finish. **Refresh** still makes a check when requested.

## Store visits and desktop apps

**View offer**, **Visit store** and optional automatic opening create normal store tabs. Those pages can use your existing login, cookies and browser history under the store’s policies. Automatic opening starts disabled. The extension does not read or change the contents of these tabs.

Launcher buttons send only a Steam app number or an Epic product slug to the corresponding installed client after a click. The client controls sign-in, licensing and downloading. The extension never submits a form on a store or reads a launcher response.

Desktop alerts are optional. If enabled, Chrome and the operating system may show game titles on screen or retain them in notification history.

## On this device

The extension uses `chrome.storage.local` for two on/off preferences, the most recent public offer list per store, and check times and success or failure status. This lets it avoid repeated alerts. A successful check replaces the previous snapshot. During outages the last snapshot is kept locally but results are hidden after three hours or their known deadline. There is no separate log of past games, clicks, claims or downloads. Dropkeep does not use Chrome Sync.

Chrome manages its alarms and optional notification permission. Remove Dropkeep at `chrome://extensions` to remove the extension and its own local storage. Store cookies, normal browser history, launcher data and system notifications have separate controls.

## Permissions

| Permission | Use |
| --- | --- |
| `alarms` | Schedule checks while Chrome is running. |
| `storage` | Retain preferences, public offers and check status locally. |
| `notifications` (optional) | Show new offers if enabled by the user. |
| HTTPS access to `store-site-backend-static.ak.epicgames.com` and `store.steampowered.com` | Read public offer listings from the background worker. Chrome grants host access at the origin level. |

The extension has no content scripts, cookie, history, scripting, downloads, native messaging or broad tabs permission. It opens new tabs using Chrome’s create-only operation. Incognito use is disabled. Inspect the [manifest](extension/manifest.json), [network code](extension/offers.js) and [background worker](extension/worker.js) to verify the behavior.
