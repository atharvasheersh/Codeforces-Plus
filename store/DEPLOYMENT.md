# Chrome Web Store submission

## Upload

1. Open the Chrome Web Store Developer Dashboard using the intended publisher account. Select **New item** and upload `dist/codeforces-plus-1.0.0.zip`. Run `python scripts/package.py` from the repository root to regenerate the ZIP.
2. Use the listing below and choose English as the language. The 128 × 128 icon is `extension/icons/128.png`. Upload `store/practice.png` as the 1280 × 800 screenshot and `store/promo.png` as the 440 × 280 promotional tile.
3. In the privacy tab, describe the handle, submissions, and saved problems as described in the policy. Review the dashboard's current data-disclosure definitions and certify only the statements that apply. Use the public privacy policy URL below.
4. Choose distribution and submit for Chrome Web Store review from the publisher account.

[Developer Dashboard](https://chrome.google.com/webstore/devconsole) · [Google's publishing guide](https://developer.chrome.com/docs/webstore/publish) · [Privacy policy URL](https://github.com/atharvasheersh/Codeforces-Plus/blob/main/PRIVACY.md)

## Listing text

**Codeforces Plus**

Find your next Codeforces problem, save a practice queue, explore solved stats, and track contests and rating estimates.

Choose Next suggested problem for a pick based on your recent solves and saved topics. Pick an exact difficulty from 800 to 2200 whenever you want a focused session. Connect a public Codeforces handle to filter accepted problems and see the problems you attempted but haven't solved.

Save problems from Codeforces with the + button, track their practice stage, and export your library as a CSV. Explore your solved difficulty and tag distributions, check upcoming contests in local time, set a reminder, or check an individual contest rating estimate. Published contest results display the official delta.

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

Open the toolbar popup. Select 1200 and click **Find problem**. Save the result and check the Library tab. The ↗ icon opens the dashboard. Progress accepts any public Codeforces handle and needs network access. Open a public Codeforces problem page to see the inline save button. Contests includes the clock and predictor. Enter a past contest ID and a handle that earned a rating change to see a published delta. Chrome requests notification permission only when a user asks for a reminder.
