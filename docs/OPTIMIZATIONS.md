# Optimizations

| # | Change | Benefit | Effort |
|---|---|---|---|
| 1 | Look up addresses and roads before taking the data lock | One slow map server no longer stops everybody | Small |
| 2 | Leave out the printing of all orders | Faster plant page, less personal data in logs | Very small |
| 3 | Store road distances and addresses | Fewer calls to public servers, faster order page | Small |
| 4 | Let the offer timer read once per round | Much less database traffic | Small |
| 5 | Remove `osmnx`, `networkx`, `openpyxl` | Smaller image, faster start after sleep | Small |
| 6 | Load models and forecast data once | Faster plant page | Small |
| 7 | Session checks with one query | About 10 fewer queries per click | Medium |
| 8 | Real tables instead of whole files | More users and more than one copy | Large |
| 9 | Push messages instead of asking every few seconds | Less load, drivers don't miss offers | Medium |

## 1. The lock

`create_order`, `/invoice` and `/api/supply/overview` wait for other servers while they hold the lock (see [bug 10](BUGS.md#bug-10)). Call Nominatim, OSRM and the forecast first, then take the lock, read the plants again and save.

## 4. The offer timer

Every 15 seconds the timer reads all orders and all transfers. For each waiting order it reads them again, once per operator, to count busy tankers (`app.py:1243-1393`), and rewrites the whole table. Read both once, count per operator in a dictionary, and write only if something changed.

## 5. Start time

The first visit after a pause took 28 seconds (one measurement, 25 December 2026). Importing large packages probably takes a good part of it: `pandas`, `scikit-learn`, `xgboost`, `osmnx` and `networkx`. The last two are never needed. Import the model packages only when a forecast is needed.

## 6. Forecast

Each call reads the 10,220 rows of example data, builds all columns and loads the model from disk. Keep both in memory. The result changes once a day at most, so it can be stored too.

## 7. Session checks

For each click of a signed-in person the server reads `session_epochs` and `revoked_sessions`, with about five queries each (`app.py:4331-4357`, `4482-4521`). Read both in one query and keep them for 30 seconds, or store them as rows with an index.

## 8. Real tables

Today reading "the orders file" means: load all rows, make CSV text, parse the text. Only the text part was measured, with invented orders of 49 columns: 16 ms for 1,000 orders and 160 ms for 10,000, for each read or write. The database time comes on top, and many pages read the file several times.

A good order for the change:

1. `orders`, because it is the largest and changes most
2. `stps`, so that water can be changed with one safe `UPDATE`
3. `stp_transfers` and the tanker tables

After that the lock can go and the app can run in several copies. The background tasks then need a database lock, so that only one copy does them.
