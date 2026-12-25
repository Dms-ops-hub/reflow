# Issues and risks

Line numbers are for commit `313b9b2`.

## Security

This repository is public and the app is live, so security findings are not listed here. They are kept separately by the maintainers.

## Privacy

| # | Issue | Where | Suggested change |
|---|---|---|---|
| PRIV-1 | Each time a plant opens its dashboard, every order is written to the log with the buyer's name, phone and address | `app.py:9315-9332` | Remove the line |
| PRIV-2 | Sign-in, sign-up and registration write email, phone, role, user ID and place to the log | `app.py:3015-3022`, `3112-3184`, `3747`, `3890`, `6344-6381`, `7060` | Log only an event name and a shortened ID |
| PRIV-3 | The privacy page promises deletion by email. No tool exists, and the data is spread over about 20 tables and Supabase | `app.py:4085` | Write one function that does it (see [bug 27](BUGS.md#bug-27)) |
| PRIV-4 | Addresses that people type are sent from their browser to public servers (Nominatim, OSRM) | `frontend/src/pages/Demand.tsx:91`, `166` | Check that the privacy page names both, or send them through the server |
| PRIV-5 | The cookie page does not list the setting `reflow.sidebar.collapsed` | `frontend/src/components/AppShell.tsx:8` | Add it |

## Data and correctness

| # | Issue | Where | Suggested change |
|---|---|---|---|
| DATA-1 | All columns are text, without foreign keys or checks. An order can point to a plant that no longer exists | `store.py:152` | Real tables with types and keys |
| DATA-2 | An order and the plant's water are saved one after the other, not together. If the second step fails, the numbers no longer match | `app.py:9528-9675` | One database transaction |
| DATA-3 | Changing one order rewrites the whole table | `store.py:242-300` | Update single rows |
| DATA-4 | Water is counted as an amount per day (MLD), but each order takes from it as if it were a tank | `app.py:2226-2296` | Decide what the number means, and reset it once a day or per order |
| DATA-5 | Prices are kept in two tables with the same content | `app.py:11827-11850` | Keep one |
| DATA-6 | Order state is spread over `status`, `offer_status`, `tanker_request_status` and `payment_status`. They can contradict each other | `app.py:2006-2055` | One status with a table of allowed steps |
| DATA-7 | The sample plants have 0 capacity in three cases (PSTP001, 002, 004) and can never be chosen | `data/stp_data.json` | Enter real numbers or remove them |
| DATA-8 | The terms say that people must accept a new version before the next order. Acceptances are only recorded. Nothing compares the version | `app.py:2728-2803` | Compare, or change the sentence |

## Reliability and operations

| # | Issue | Effect | Suggested change |
|---|---|---|---|
| OPS-1 | The app may run in one copy only, because of its file lock and its data in memory | No more capacity when more people use it, and a break at each update | See [OPTIMIZATIONS.md](OPTIMIZATIONS.md) |
| OPS-2 | The 42 test files are not run by GitHub. `azure.yml` only builds | Mistakes such as [bug 3](BUGS.md#bug-3) reach users | Run `pytest` and `npm run typecheck` before the build |
| OPS-3 | Tests run with local files, production uses PostgreSQL | Bug 3 can't show up in a test | Run the tests against a PostgreSQL service in GitHub Actions |
| OPS-4 | Nominatim allows one request per second and asks for a contact in the request. The OSRM server is a demo server | They can block the app at any time | Own OSRM, or a paid map service, with stored results |
| OPS-5 | New offers and orders are seen only with the page open. There is no push, SMS or email | Drivers miss offers that last 10 minutes | Push messages in the Android app |
| OPS-6 | Errors are caught and only printed. 20 places ignore them without any message | Failures stay unnoticed | Use `logging` with levels, and an alert on errors |
| OPS-7 | The app update message looks for new versions in another GitHub repository by default | New versions published here are not announced | Set `APP_RELEASES_REPO` |
| OPS-8 | `deploy/AZURE.md`, `README.md` and `mobile/README.md` describe the old subscription, registry and address | New team members follow wrong steps | Update them |
| OPS-9 | Two Docker set-ups with different servers: 1 process and 8 threads, or 2 processes with one thread | A problem may appear in only one of them | Use `deploy/Dockerfile` in `docker-compose.yml` too |
| OPS-10 | Passwords can't be reset if the mail service fails, and nobody sees it | See [bug 33](BUGS.md#bug-33) | Log the failure as an error |
| OPS-11 | The Android project still has the two sample tests of the template. One expects the wrong package name and would fail | `./gradlew connectedAndroidTest` is of no use | Remove them |
