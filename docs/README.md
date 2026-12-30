# ReFlow documentation

ReFlow connects sewage treatment plants that have treated water with buyers who can reuse it, and finds a tanker to bring it.

| Document | What is in it |
|---|---|
| [ARCHITECTURE.md](ARCHITECTURE.md) | How the app works, with diagrams |
| [FILES.md](FILES.md) | What each file does, with a map of the long `app.py` |
| [BUGS.md](BUGS.md) | Things that behave wrongly, worst first |
| [ISSUES.md](ISSUES.md) | Privacy, data and operations risks |
| [CLEANUP.md](CLEANUP.md) | Dead code, duplicates and leftovers |
| [OPTIMIZATIONS.md](OPTIMIZATIONS.md) | Ways to make it faster |

## Fix these first

1. [The Android app opens an address that no longer exists](BUGS.md#bug-1).
2. [Tanker offers show "Expired" at once, and all times are 5 h 30 min early](BUGS.md#bug-2). One setting repairs most of it.
3. [Water reserved for an order is never given back to the plant](BUGS.md#bug-3). A one-line fix.
4. [Uploaded tanker documents disappear](BUGS.md#bug-5).
5. [The website is built from copies, so edits to the source do nothing](BUGS.md#bug-7). Delete 46 files before the next change.
6. [The demand forecast is based on invented data](BUGS.md#bug-8).

## How this was written

- Based on branch `main` at commit `313b9b2`. Line numbers refer to that commit.
- All Python, React and Android code and the server pages were read. Style sheets, images and the test files were only looked through.
- A second review compared every server address with the pages and checked the price calculation again.
- Parts of the code were run on their own: the assistant, the time display and the comparison of the compiled files. Bugs found that way are marked *tested*. The full app was not started, because it needs its database and sign-in service.
- On the live site only the health address was opened. The database was not touched.
- No application code was changed.
