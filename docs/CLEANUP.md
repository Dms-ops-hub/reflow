# Clean-up

Checked by searching the whole repository for each name. Line numbers are for commit `313b9b2`.

## Files that can go

| Path | Why |
|---|---|
| 46 `.js` files in `frontend/src` | Compiled copies that are used instead of the source ([bug 7](BUGS.md#bug-7)). Do this first |
| `static/app/` (115 files) | Old build. The Docker image builds its own |
| `data/bengaluru_seiaa_stp_specified_only.csv` | Nothing reads it |
| `scripts/nearest_stp_routing.py`, `data/synthetic_sellers_data.json`, `data/nearest_routing_results.json` | One experiment. The script reads the first file and writes the second |
| `data/stp_pricing.csv` or `database/stp_pricing.csv` | Identical files |
| `mobile/android/app/src/test/`, `src/androidTest/` | Samples of the template |
| `mobile/www/server.js` step in `mobile/capacitor.config.ts` | The offline page carries the address itself |

The 14 models in `ml/models` take 25 MB. If they are trained again regularly, keep them in Blob Storage.

## Unused code in `app.py`

| What | Line |
|---|---|
| `load_users`, `append_user`, and the file `users.xlsx` that is created at every start | 1918, 1942, 1965 |
| `safe_user_value` | 11725 |
| `TANKER_CAPACITY_KLD`, `AVAILABLE_TANKERS` | 11705-11706 |
| Imports `generate_password_hash`, `check_password_hash`, `load_dotenv` | 4, 30 |
| Code after a `return` | 2361-2393, 7471-7472, 13423-13468 |
| Refund code. A refund can never become due, because the app takes no payments | 2072-2100, 10184 |
| `/pay_now`, which always answers 410 | 8910 |
| `STATUS_FILE` (`stp_status.json`), which is created and never read | 416, 1982 |
| Road graph: `bangalore_graph.graphml` is not in the repository, so the shortest-path search and the "traffic factor" never run | 386-400, 2344 |

With the road graph and `users.xlsx` gone, the packages `osmnx`, `networkx` and `openpyxl` can go too. That makes the image smaller and the start faster.

## Addresses without a caller in this repository

Each address was searched for in `frontend/src`, `templates`, `static`, `mobile` and in the redirects of `app.py`. These 15 have no caller. Together they are about 1,400 lines:

| Address | Line in `app.py` |
|---|---|
| `/api/login`, `/api/signup` (marked "Flutter API", used by the tests only) | 5021, 5239 |
| `/delete_account` | 4086 |
| `/pay_now`, `/cancel_cod` | 8911, 9005 |
| `/api/track_order`, `/api/shared_order_tracking/<id>`, `/api/stp_order_tracking/<id>` | 9170, 8489, 12120 |
| `/update_order_status`, `/update_capacity`, `/upload_quality` | 9681, 9483, 9507 |
| `/tanker/respond_request`, `/api/tanker_route`, `/api/tanker_notifications` | 10951, 11106, 11600 |
| `/api/stp_pricing/<id>` | 14416 |

Remove them if no other app needs them. Every open address is also something that has to be protected and tested.

## Repeated code

| What | Where | Better |
|---|---|---|
| Order tracking, twice and almost equal | `app.py:8285`, `8488` | One function |
| Contracted and independent registration, about 450 equal lines | `app.py:5618`, `6399` | One function with two field lists |
| Search for an operator, offers and expiry, once for orders and once for transfers | `app.py:14700-16050` | One set of functions for both |
| Accepting and finishing, once for orders and once for transfers | `app.py:16862`, `17600-18440` | The same |
| "Read all rows, change one, write all rows" | about 40 places | One helper `update_row(table, id, changes)` |
| Address search | `app.py:79`, `7563`, `7611`, `7991`, `13594`, and three pages | One function with a cache |
| Status words in many lists, such as "cancelled" and "canceled" | `app.py:917`, `1296`, `1366`, `templates/admin.html` | One list |
| Distance on a sphere (`haversine`) | `app.py`, `scripts/` | One |

## Structure

- `app.py` has 18,647 lines. Split it into Flask blueprints: account, buyer, plant, tanker, admin, assistant, plus one module for offers.
- It has 190 `print` calls. Many are left from debugging ("STAGE 3 DEBUG", "FILE 2 FEATURES MERGED INTO FILE 1"). Use `logging`.
- Blank lines after almost every line and one argument per line make functions about three times longer than needed. A formatter such as `ruff format` repairs that.
- Comments mention a `skill.md` that is not in the repository.
- `frontend/README.md` says that all other pages are server pages. Most of them are React pages now.
