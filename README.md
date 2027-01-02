# Codeforces Plus

A Chrome extension for choosing and tracking practice directly on Codeforces. Use the toolbar popup to connect or manage your public Codeforces handle.

![Practice panel above Pay attention on Codeforces](store/practice.png)

## Install locally

1. Download the source or extract the deployment ZIP.
2. Open `chrome://extensions` in Chrome 120 or later and enable **Developer mode**.
3. Choose **Load unpacked**. Select the folder containing `manifest.json` (the `extension` directory in a source checkout).
4. Open the Codeforces Plus toolbar popup, enter your public handle, and click **Connect**. Reload any Codeforces tabs that were already open.

When updating an unpacked install, extract the new ZIP into the same extension folder. In `chrome://extensions`, turn on **Developer mode** and click **Reload** on the Codeforces Plus card. Refresh the Codeforces tab afterwards. Keeping the same install preserves your handle and saved problems.

## Practice

- **Practice problem** appears above **Pay attention** on the Codeforces home page. **Suggest a problem** uses your latest 20 unique solves or all unique solves from the past 30 days, whichever includes more. It takes a weighted median of available ratings, with weights halving every 20 positions, then targets one rating step higher. Recency uses the first accepted submission for each problem. Without eligible solve ratings, it falls back to your current rating, then recently saved problem ratings, and starts a new user at 800. It uses Jaccard similarity to group the tags of recent solves and saves.
- **Find problem** chooses exclusively from the selected 800–2200 level in 100-point steps. Both modes exclude synced solves and your library. The picker rotates recent recommendations and reports when an exact level has no eligible problems.
- Open **Saved** after **Contests** on your connected profile, or follow the confirmation link after saving a problem. Save from suggestions, problem pages, or problem tables. Track problems as queued, practicing, or reviewed. Synced accepted submissions take precedence. **Export CSV** downloads a copy of the local library.
- **Practice analytics** is below the native content on your connected Codeforces profile. It shows your current rating, solved distributions by difficulty and tag, and problems attempted with no accepted submission. A multi-tag problem contributes once to each tag. Click **Sync profile** after practicing to refresh the snapshot.
- **Upcoming Contests** is on the Codeforces Contests page. It shows local start times, live countdowns, and optional 15-minute Chrome notifications. The first reminder opens a small permission window. **Calendar ↗** opens a Google Calendar draft, where you can add an email notification before saving.
- **Rating predictor** accepts a handle and a contest ID. It displays the official change when Codeforces has published one. For eligible live or recently finished rounds it estimates the delta from the official individual standings and public ratings. Large fields use up to 2,000 participants sampled across ranks. The display identifies the sample size. Hidden standings, teams and absent handles can prevent a prediction. Provisional accounts, rated-participant eligibility, and judging changes can affect the final delta.

The bundled public catalog supports recommendations when the API is unavailable. It refreshes daily while Chrome is running. The connected handle is public and requires no credentials. Upgrading in the same browser profile preserves the connected handle, library, and reminders.

## Quick Submit · v2.0

Connect your handle and sign in to the same Codeforces account. Open **Quick Submit** in **Practice problem** or beside **Save** on a problemset problem. The extension preloads the practice form on visible signed-in problem pages or when you hover over or focus the button. A form is reused for up to one minute. Review the problem ID, language and handle before confirming. This uses the signed-in practice form, not a public submission API. Use the standard page for live contests, verification challenges or unsupported connections.

One local draft per connected handle retains source, compiler and problem across tabs and restarts. A restored draft takes precedence over the current problem. Use **Discard draft** before changing tasks. You can keep editing in an open Codeforces tab offline. Wait for the saved indicator before closing Chrome. Reconnecting never sends code. Reopen Quick Submit when Codeforces is reachable again.

Before sending, the extension locks the draft. A redirect, network error or browser interruption can leave the result uncertain. Reopen Quick Submit or use **Check status** to look for a recent practice submission for this problem. This checks the latest 20 public submissions within a time window and cannot verify the source. Check **My submissions** before choosing **Unlock draft**, available after 25 seconds. Even a missing match does not rule out a delayed submission. The extension never retries an upload automatically.

## Build and verify

Use Bun 1.5.0 for development. Chrome loads the extension directly without a compilation step. The Playwright tests need Chromium and the Quick Submit fixtures need OpenSSL on PATH.

```sh
bun install --frozen-lockfile
bun run browser:install
bun run check
```

The browser scripts use `CHROMIUM_PATH` when set, then Playwright's Chromium, then Chrome or Chromium in common installation locations. You can skip the browser install with an existing browser. The install script keeps older Playwright browsers for other projects.

`bun run check` runs these steps in order.

- `bun test` runs the unit tests.
- `bun run build` (also `bun run package`) creates the release ZIP and verifies every entry against the extension sources.
- `bun run quick` exercises the submission flow against local TLS servers.
- `bun run smoke` launches a temporary Chromium profile with site and API fixtures. Set `EXTENSION_DIR` to test an extracted ZIP or `PREVIOUS_EXTENSION_DIR` to test upgrading a v1.0.1 installation.

Run `bun run icons` to regenerate the PNGs from the SVG or `bun run snapshot` to refresh the bundled problem catalog from Codeforces. These optional commands overwrite tracked assets. Regular builds use the checked-in files.

The deployment archive is `dist/codeforces-plus-2.0.0.zip`. Upload the ZIP in the Chrome Web Store Developer Dashboard. The [submission guide](store/DEPLOYMENT.md) includes the listing, assets, and permission explanations. [Privacy policy](PRIVACY.md).

Independent project. Codeforces supplies the public problem and contest data. [Codeforces API](https://codeforces.com/apiHelp)
