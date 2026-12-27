# Dropkeep

Get alerts for free games and add-ons on Epic and Steam.

Dropkeep checks for giveaways every hour while Chrome is running. Turn on desktop alerts in **Settings**. Claim each offer in the store and install it through your launcher.

## Install

### Chrome Web Store

The unlisted link isn’t available yet. Once it’s live, choose **Add to Chrome** to install without Developer mode.

### Download the ZIP from GitHub

1. Select **Code → Download ZIP** and extract the ZIP.
2. Open `chrome://extensions` and turn on **Developer mode**.
3. Click **Load unpacked** and select the [extension](extension/) folder inside the extracted project.

Keep that folder in place. To update, replace its contents and click **Reload** in Chrome.

## Privacy

Dropkeep checks public listings without cookies or account access. Settings and offers stay on your device. Each service sees your IP address.

[GamerPower](https://www.gamerpower.com/) provides extra Epic giveaways. Turn off **Extra Epic giveaways** to check only Epic and Steam. [Read the privacy notice](PRIVACY.md).

## Development

With Node.js 24, run `npm test` to test the extension and `npm run package` to create a ZIP in `dist/`.

## License

The code uses the [MIT license](LICENSE). Third-party offer data remains subject to its providers’ terms.
