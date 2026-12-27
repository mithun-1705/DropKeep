# Dropkeep

Get alerts for free games and add-ons on Epic and Steam.

![Dropkeep showing free games, time left to claim them, and filters for Epic and Steam](docs/dropkeep.png)

Dropkeep checks for giveaways every hour while Chrome is running. Turn on desktop alerts in **Settings**. Claim each offer in the store and install it through your launcher.

## Install from GitHub

1. Select **Code → Download ZIP** and extract the ZIP.
2. Open `chrome://extensions` and turn on **Developer mode**.
3. Click **Load unpacked** and select the [extension](extension/) folder inside the extracted project.

Keep that folder in place. To update, replace its contents and click **Reload** in Chrome.

## Privacy

Dropkeep checks public listings without cookies or account access. Settings and offers stay on your device. Each service sees your IP address.

[GamerPower](https://www.gamerpower.com/) provides extra Epic giveaways. Turn off **Extra Epic giveaways** to check only Epic and Steam. [Read the privacy notice](PRIVACY.md).

## Development

Development requires Node.js 24 or later.

- `npm test` runs the test suite.
- `npm run package` creates a ZIP in `dist/`.

## License

© 2026 [Mithun](https://github.com/mithun-1705). The [MIT license](LICENSE) covers Dropkeep’s code and original artwork, including the treasure chest and [README image](docs/dropkeep.png).

Third-party offer data remains subject to its providers’ terms.

Dropkeep is not affiliated with or endorsed by Epic Games or Valve.
