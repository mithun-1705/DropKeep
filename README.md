# Dropkeep

A Chrome extension that watches **Epic Games Store** and **Steam** for games and add-ons you can claim for free and keep. It works directly in Chrome, with no Dropkeep account, API key, analytics or developer server.

<p>
  <img src="docs/games.png" width="355" alt="Dropkeep listing games with time remaining">
  <img src="docs/steam.png" width="355" alt="Steam add-ons labeled as requiring the base game">
</p>

*Screenshots from a December 2026 check. Offers change and may vary by region.*

## Install in Chrome

1. Download and extract the extension ZIP, or clone this repository.
2. Go to `chrome://extensions` and enable **Developer mode**.
3. Choose **Load unpacked**. Select the folder containing `manifest.json`. In the repository, this is [extension/](extension).
4. Pin Dropkeep from the Extensions menu. Leave the folder in place.

Chrome documents [loading an unpacked extension](https://developer.chrome.com/docs/extensions/get-started/tutorial/hello-world#load-unpacked). For an update, replace the extension files in that folder and click **Reload** on its card.

## Claim a game

The badge counts current offers. Filter by store using **All**, **Epic** or **Steam**. Choose **View** for a product page or **Find** to search the official store by title. Confirm that the final price is zero before claiming. Sign in only on the official site or in its launcher.

- **Epic Games** — Where available, click the monitor icon to open the product in Epic Games Launcher. Install your claimed game from [Library](https://www.epicgames.com/help/c-32735058/c-36403860/a16010803).
- **Steam** — After claiming a full game, click the monitor icon to request the client’s install dialog. Add-ons require a base game and have a store link only.

These shortcuts require the corresponding desktop client. Chrome may ask whether to open it. If a shortcut does not work, open your library directly.

Dropkeep never signs in, submits a checkout, adds games to an account, accepts licenses or starts an unattended download. [Steam’s subscriber agreement](https://store.steampowered.com/subscriber_agreement/#4) restricts automation. You remain in control of account actions and installations.

## What runs automatically

| Control | Default | Behavior |
| --- | --- | --- |
| Automatic checks | On | Check on install, browser startup, hourly and about a minute after a known Epic promotion changes. |
| Extra Epic giveaways | On | Include [GamerPower](https://www.gamerpower.com/) listings alongside official store data. Switch off to check just Epic and Steam. |
| Desktop alerts | Off | Request notification permission when enabled. Show one alert for newly detected offers. |
| Open new offers automatically | Off | Open up to three new official store pages in background tabs per check, using the normal browser session. |
| Refresh button | Always available | Check all enabled feeds immediately, including in manual mode. |

Turning automatic checks off also pauses alerts and automatic tab opening. You can still refresh manually. Chrome can delay alarms while asleep or closed. If a request fails, a warning appears. Cached offers are hidden after three hours or at the known end time, whichever comes first.

## Coverage

- [Epic’s weekly giveaways](https://store.epicgames.com/en-US/free-games) are checked for a current, zero-price promotional window. An upcoming offer is shown separately when the feed includes it.
- [GamerPower](https://www.gamerpower.com/api-read) supplies additional active PC giveaways from Epic. Duplicate titles appear once, with Epic’s official listing taking priority. The index can lag behind the store. Use [Epic’s discounted catalog](https://store.epicgames.com/en-US/browse?category=Game&priceTier=tierDiscouted&sortBy=currentPrice&sortDir=ASC) to double-check.
- The index supplies approximate dates and redirect links. Dropkeep ignores the redirects. Seven December promotions have direct links and precise times verified from Epic and keyed by listing ID and end date in [offers.js](extension/offers.js). These corrections never add games by themselves. Other indexed games are discovered automatically and open an Epic title search with an approximate end date.
- [Steam Free to Keep](https://partner.steamgames.com/doc/marketing/discounts/freetokeep?language=english) promotions can happen at any time. Dropkeep checks up to 100 games and 100 DLC results separately, requiring a 100% discount and a zero final price. Steam search does not give a reliable end time.
- Trials and permanently free games are filtered where possible. Listings can be incomplete, delayed, misclassified or region-specific, and response formats can change. Dropkeep cannot see which games you already own. Always verify the offer on the store page.

## Privacy

Background checks make three fixed requests to Epic and Steam and one to GamerPower when enabled. Cookies and referrers are omitted. Each service still receives network information such as your IP address. Opening a store page manually or through the optional setting is a normal visit and can use your sign-in session. See the [privacy notice](PRIVACY.md) and [settings screenshot](docs/settings.png).

## Development

Chrome 120 or later can load the source as-is. For tests and packaging use Node.js 24. There are no packages to install.

```sh
npm test
npm run package
```

The packaging script creates `dist/Dropkeep-1.1.0.zip` with `manifest.json` at the root. The [GitHub workflow](.github/workflows/check.yml) runs the tests and checks the archive on pushes and pull requests. The bundled pixel art can be regenerated with `node tools/artwork.js`.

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
