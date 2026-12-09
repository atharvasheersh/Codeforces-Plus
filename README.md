# Codeforces Plus

A Chrome extension for choosing your next Codeforces problem and tracking practice. Open the toolbar popup for a quick pick or the ↗ button for the full dashboard.

![Practice dashboard](store/practice.png)

## Install locally

1. Download the source or extract the deployment ZIP.
2. Open `chrome://extensions` in Chrome 120 or later and enable **Developer mode**.
3. Choose **Load unpacked**. Select the folder containing `manifest.json` (the `extension` directory in a source checkout).
4. Pin Codeforces Plus. In **Progress**, enter a public handle to personalize suggestions.

## Practice

- **Next suggested problem** uses your latest 20 unique solves or all unique solves from the past 30 days, whichever includes more. It takes a weighted median of available ratings, with weights halving every 20 positions from newest to oldest, then targets one rating step higher. Recency uses the first accepted submission for each problem. Sync your profile again after upgrading from 1.0.0 to populate solve dates. Without eligible solve ratings, the picker falls back to your current rating, then the median of recently saved problem ratings, and starts a new user at 800. It groups the tags of recent solves and saves by Jaccard similarity and favors matching problems near the target.
- **Pick by rating** chooses exclusively from the selected 800–2200 level in 100-point steps. Both modes exclude synced solves and your library. The picker rotates recent recommendations and reports when an exact level has no eligible problems.
- **Library** supports saving from suggestions, Codeforces problem pages and problem tables. Track problems as queued, practicing or reviewed. Synced accepted submissions take precedence. The library maintains a local CSV inside the extension. **Export CSV** downloads a copy you can open in a spreadsheet.
- **Progress** displays the current rating, unique solved problems by difficulty, a tag distribution, and attempted problems with no accepted submission. A multi-tag problem contributes once to each of its tags. Sync again after practicing. The extension reads all available submission pages before replacing a profile.
- **Contests** shows upcoming rounds in local time, live countdowns, and optional 15-minute Chrome notifications. Choosing **Calendar ↗** opens a Google Calendar event draft. Add an email notification there and save the event to receive a contest email.
- **Rating predictor** accepts a handle and a contest ID. It displays the official change when Codeforces has published one. For eligible live or recently finished rounds it estimates the delta from the official individual standings and public ratings. Large fields use up to 2,000 participants sampled across ranks. The display identifies the sample size. Hidden standings, teams and absent handles can prevent a prediction. Provisional accounts, rated-participant eligibility, and judging changes can affect the final delta.

The included public catalog powers offline suggestions. It refreshes daily while Chrome is running, or on demand under **Progress → Problem catalog**. Refreshing a profile, checking a new contest, and opening a problem require access to Codeforces. The connected handle is public and requires no credentials.

## Build and verify

The extension has no runtime dependencies or compilation step. Python 3 packages the release. Node 22+ runs the tests.

```sh
npm ci
npm test
npx playwright-core install chromium
npm run smoke
python scripts/package.py
```

The smoke test launches a temporary Chromium profile. Set `CHROMIUM_PATH` to use an existing Chromium executable, `EXTENSION_DIR` to test an extracted ZIP, or `LIVE_CF=1` to include a live Codeforces profile and schedule check. Browser tests use isolated fixtures for repeatable contest results. To regenerate the startup catalog, run `python scripts/snapshot.py`.

The deployment archive is `dist/codeforces-plus-1.0.1.zip`. Upload that ZIP in the Chrome Web Store Developer Dashboard. The [submission guide](store/DEPLOYMENT.md) includes the listing, assets, and permission explanations. [Privacy policy](PRIVACY.md).

Independent project. Codeforces supplies the public problem and contest data. [Codeforces API](https://codeforces.com/apiHelp)
