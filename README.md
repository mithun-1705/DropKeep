# Dropkeep

A small Chrome extension that watches **Epic Games Store** and **Steam** for games you can claim for free and keep. It works directly in Chrome, with no Dropkeep account, API key, analytics or developer server.

<p>
  <img src="docs/games.png" width="355" alt="Dropkeep showing example Epic and Steam offers">
  <img src="docs/settings.png" width="355" alt="Automatic checks, optional notifications and privacy settings">
</p>

*The screenshots use sample games. The first shows manual mode. Automatic checks are on by default.*

## Install in Chrome

1. Download and extract the extension ZIP, or clone this repository.
2. Go to `chrome://extensions` and enable **Developer mode**.
3. Choose **Load unpacked**. Select the folder containing `manifest.json`. In the repository, this is [extension/](extension).
4. Pin Dropkeep from the Extensions menu. Leave the folder in place.

Chrome documents [loading an unpacked extension](https://developer.chrome.com/docs/extensions/get-started/tutorial/hello-world#load-unpacked). For an update, replace the extension files in that folder and click **Reload** on its card.

## Claim a game

The toolbar badge counts current offers. Choose **View offer**, check that the final price is zero and confirm the claim on the official store. Sign in only on the official site or in its launcher.

- **Epic Games** — Choose **Open launcher** to see the product in Epic Games Launcher, then install your claimed game from [Library](https://www.epicgames.com/help/c-32735058/c-36403860/a16010803).
- **Steam** — After claiming, choose **Install in Steam** to request the Steam client’s install dialog. Follow the prompts in Steam.

These shortcuts require the corresponding desktop client. Chrome may ask whether to open it. If a shortcut does not work, open your library directly.

Dropkeep never signs in, submits a checkout, adds games to an account, accepts licenses or starts an unattended download. [Steam’s subscriber agreement](https://store.steampowered.com/subscriber_agreement/#4) restricts automation. You remain in control of account actions and installations.

## What runs automatically

| Control | Default | Behavior |
| --- | --- | --- |
| Automatic checks | On | Check on install, browser startup, hourly and about a minute after a known Epic promotion changes. |
| Desktop alerts | Off | Request notification permission when enabled. Show one alert for newly detected games. |
| Open new offers automatically | Off | Open up to three new official store pages in background tabs per check, using the normal browser session. |
| Refresh button | Always available | Check both sources immediately, including in manual mode. |

Turning automatic checks off also pauses alerts and automatic tab opening. You can still refresh manually. Chrome can delay alarms while asleep or closed. If a request fails, a warning appears. Cached offers are hidden after three hours or at the known end time, whichever comes first.

## Coverage

- [Epic’s weekly giveaways](https://store.epicgames.com/en-US/free-games) are checked for a current, zero-price promotional window. An upcoming offer is shown separately when the feed includes it.
- [Steam Free to Keep](https://partner.steamgames.com/doc/marketing/discounts/freetokeep?language=english) promotions can happen at any time. There is no guaranteed weekly Steam game. Dropkeep looks at the first 100 results of a games-only specials search and requires a 100% discount and a zero final price. The search does not give a reliable end time.
- The extension aims to skip trials, DLC and permanently free games. Listings can be incomplete, delayed, misclassified or region-specific, and the public response formats can change. It cannot see which games you already own. Always verify the offer on the store page.

## Privacy

Background checks make two fixed, signed-out requests to the stores. Cookies and referrers are omitted. The stores still receive network information such as your IP address. Opening a store page manually or through the optional setting is a normal visit and can use your sign-in session. See the [privacy notice](PRIVACY.md) for details.

## Development

Chrome 120 or later can load the source as-is. For tests and packaging use Node.js 24. There are no packages to install.

```sh
npm test
npm run package
```

The packaging script creates `dist/Dropkeep-1.0.0.zip` with `manifest.json` at the root. The [GitHub workflow](.github/workflows/check.yml) runs the tests and checks the archive on pushes and pull requests. The bundled pixel art can be regenerated with `node tools/artwork.js`.

| File | Responsibility |
| --- | --- |
| [offers.js](extension/offers.js) | Public requests, offer filters and safe store links |
| [catalog.js](extension/catalog.js) | Expiration, deduplication and upcoming offer timing |
| [worker.js](extension/worker.js) | Alarms, local cache, badge, alerts and optional tabs |
| [popup.js](extension/popup.js) | Popup rendering, preferences and manual refresh |
| [manifest.json](extension/manifest.json) | Permissions and extension security policy |

Contributions are welcome. Please include a minimal, anonymous example and a regression test for parser changes. Keep credentials, real account details and full browser logs out of issues and pull requests.

## License

[MIT](LICENSE). Independent project. Epic Games and Valve do not sponsor or endorse Dropkeep.
