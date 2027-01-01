# Codeforces Plus privacy policy

Codeforces Plus keeps your practice library, selected public handle, accepted and attempted problem summaries, first accepted submission times, and contest reminders in the local Chrome profile. It also stores catalog and schedule caches, a short list of recent recommendations, and a CSV copy of the library in the extension's private local storage. Exporting the CSV creates a file at the download location you choose in Chrome.

The extension contacts Codeforces directly over HTTPS to fetch public problems, profiles, submissions, contests, standings, and ratings. Profile sync sends the public handle you enter. Rating predictions may also request the public handles of participants in the selected contest. Codeforces receives normal connection information, including your IP address. API requests omit account cookies. Codeforces Plus operates without an API key, developer-operated server, analytics, advertising, or sale of personal data.

Quick Submit saves one draft per handle in local extension storage, including source code, compiler ID, problem ID, and an attempted upload time for recovery. Drafts are not encrypted by the extension. They remain after disconnecting. Use **Discard draft** while connected to that handle to erase it, or uninstall the extension. If a draft is locked, verify submission history and unlock it first. Source is excluded from CSV exports.

Quick Submit fetches the practice form directly from Codeforces using your existing signed-in browser session when you visit a visible signed-in problemset problem, hover over or focus Quick Submit, or open or refresh the editor. Form tokens stay in memory. Only confirming a submission sends the source and form fields to Codeforces. Recovery checks public submission history using the connected handle. Submission records on Codeforces are separate from the local draft.

On supported Codeforces pages the extension reads problem identifiers, titles, and the profile handle needed for its save and progress buttons. The library's saved state stays within Chrome. Clicking a problem or contest link opens Codeforces. Choosing **Calendar ↗** opens Google Calendar with the contest title, time, and public contest URL. Saving the event and enabling email delivery are actions you control in Google Calendar.

Use **Disconnect** in the toolbar popup to clear the synced handle and submission summary. Remove entries under **Saved problems** on your Codeforces profile, cancel reminders under **Upcoming Contests**, or uninstall the extension to remove its local data. Downloaded CSV files and events you saved to a calendar can be removed from their respective locations.

For questions or data-handling issues, contact the maintainer through [the project's issue tracker](https://github.com/atharvasheersh/Codeforces-Plus/issues). Avoid including private information in public issues.
