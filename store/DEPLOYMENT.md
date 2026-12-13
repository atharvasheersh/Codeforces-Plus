# Chrome Web Store submission

## Upload

1. Open the Chrome Web Store Developer Dashboard using the intended publisher account. Upload `dist/codeforces-plus-1.1.3.zip` under **New item** for a first submission or the existing item’s **Package** tab for an update. Run `python scripts/package.py` from the repository root to regenerate the ZIP.
2. Use the listing below and choose English as the language. The 128 × 128 icon is `extension/icons/128.png`. Upload `store/practice.png` as the 1280 × 800 screenshot and `store/promo.png` as the 440 × 280 promotional tile.
3. In the privacy tab, describe the handle, submissions, and saved problems as described in the policy. Review the dashboard's current data-disclosure definitions and certify only the statements that apply. Use the public privacy policy URL below.
4. Choose distribution and submit for Chrome Web Store review from the publisher account.

[Developer Dashboard](https://chrome.google.com/webstore/devconsole) · [Google's publishing guide](https://developer.chrome.com/docs/webstore/publish) · [Privacy policy URL](https://github.com/atharvasheersh/Codeforces-Plus/blob/main/PRIVACY.md)

## Listing text

**Codeforces Plus**

Find your next Codeforces problem, save a practice queue, explore solved stats, and track contests and rating estimates.

Connect your public handle in the toolbar popup, then use Practice problem directly on Codeforces. Get a suggestion based on recent solves and saved topics or find a problem at an exact difficulty from 800 to 2200.

Save problems with the + button, track their stage on your Codeforces profile, and export your library as a CSV. Explore your solved difficulty and tag distributions alongside Codeforces’ profile content. See upcoming contests in local time, set reminders, and check individual contest rating estimates on the Contests page.

The practice library stays in your Chrome profile. The bundled catalog supports offline picks. Codeforces Plus is an independent extension.

## Permission explanations

| Access | Purpose |
| --- | --- |
| Storage | Save the local profile summary, library, recent picks, reminders and public data caches. |
| Alarms | Refresh the problem catalog and schedule requested contest reminders. |
| Notifications (optional) | Display a local contest reminder when the user enables one. |
| codeforces.com host access | Read public API data and add save or progress buttons on supported Codeforces pages. |

**Single purpose.** Help Codeforces users choose and track competitive-programming practice using public problem, profile and contest data.

**Remote code.** All executable code ships in the archive. Remote API responses are data.

## Reviewer walkthrough

Open the toolbar popup and connect a public Codeforces handle. On the Codeforces home page, find **Practice problem** above **Pay attention**. Select 1200, click **Find problem**, and save the result. Follow the bottom-right confirmation to **Saved** on the connected profile. Check that the red **Saved** link follows **Contests** and that **Practice analytics** remains below the profile. Open a public problem page to see the inline save button. On the Contests page, expand **Rating predictor** and check contest `2` for handle `tourist` to see a published delta. The **Remind me** action opens a permission window when notifications need approval.
