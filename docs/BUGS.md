# Bugs

Line numbers are for commit `313b9b2`. The table is sorted by how much they matter.

10 high, 19 medium, 8 low.

Bugs marked *tested* were reproduced by running that part of the code on its own. The live site and its database were not changed.

| # | Severity | Bug |
|---|---|---|
| [1](#bug-1) | High | The Android app opens an address that no longer exists |
| [2](#bug-2) | High | Each new tanker offer shows "Expired", and all times are 5 h 30 min early |
| [3](#bug-3) | High | Water reserved for an order is never given back to the plant |
| [4](#bug-4) | High | Transfers and expired orders keep the water too |
| [5](#bug-5) | High | Uploaded tanker documents disappear |
| [6](#bug-6) | High | The buyer loses sight of the tanker when the driver navigates |
| [7](#bug-7) | High | The website is built from copies, so edits to the source do nothing |
| [8](#bug-8) | High | The demand forecast never changes |
| [9](#bug-9) | High | Offers and quality alerts stand still while nobody uses the site |
| [10](#bug-10) | High | One slow map service blocks all users |
| [11](#bug-11) | Medium | The assistant can't answer the questions it suggests |
| [37](#bug-37) | Medium | Transport costs the same for 1 km and for 100 km |
| [12](#bug-12) | Medium | Reorder loses the delivery point and the price |
| [13](#bug-13) | Medium | Nobody can cancel a placed order |
| [15](#bug-15) | Medium | Large orders can never get a tanker |
| [16](#bug-16) | Medium | The same vehicle can be given to two orders |
| [17](#bug-17) | Medium | A transfer without a free tanker is not offered again |
| [18](#bug-18) | Medium | Buyers can't choose the plant |
| [19](#bug-19) | Medium | Approving a plant twice adds it twice, and numbers are used again |
| [20](#bug-20) | Medium | Vehicles can't be added, and some can't be removed |
| [21](#bug-21) | Medium | After checking a document, the admin lands on another operator |
| [22](#bug-22) | Medium | Independent tanker registration checks nothing on the server |
| [23](#bug-23) | Medium | Phone numbers are compared as text |
| [24](#bug-24) | Medium | "24 h" shows 6 hours and "3 days" shows 18 hours |
| [25](#bug-25) | Medium | Missing or old readings are shown as good |
| [26](#bug-26) | Medium | 18 % GST is added to a product that is exempt |
| [27](#bug-27) | Medium | "Delete account" only signs out |
| [28](#bug-28) | Medium | Training a new model breaks the forecast |
| [29](#bug-29) | Medium | Plants can offer more water than they have |
| [30](#bug-30) | Low | Invented readings raise real alerts |
| [31](#bug-31) | Low | The heat map shows invented orders |
| [32](#bug-32) | Low | Two price fields have no effect |
| [33](#bug-33) | Low | Texts that are not true |
| [34](#bug-34) | Low | "Print / Save PDF" does nothing in the Android app |
| [35](#bug-35) | Low | The first sensor card is not marked as selected |
| [36](#bug-36) | Low | Three different travel times |
| [14](#bug-14) | Low | An order can go backwards or come back to life (no page can do it today) |

<a id="bug-1"></a>
## 1. The Android app opens an address that no longer exists

**Where:** `mobile/capacitor.config.ts:11`; `mobile/www/offline.html:48`

The app is a shell that loads the website from one fixed address. That address belongs to the old Azure subscription. *Tested* on 25 December 2026: the old address gives no answer at all, the company address answers.

So everybody with the installed app (up to version 1.8) sees "ReFlow can't connect". The web version is not affected.

The same old address is in `README.md` (policy links), `mobile/README.md` and `deploy/AZURE.md`.

**Fix:** build version 1.9 with the company address and publish it. The in-app update message can't reach these phones, because it is loaded from the same address, so people must be told another way. Use an own domain name for the next version, so that a move of the server never needs a new app.

<a id="bug-2"></a>
## 2. Each new tanker offer shows "Expired", and all times are 5 h 30 min early

**Where:** 37 uses of `datetime.now()` in `app.py`; `frontend/src/pages/Tanker.tsx:439-453`; `frontend/src/lib/format.ts:20-25`

The server runs in UTC and sends times without a time zone. The browser reads them as Indian time.

*Tested* with the browser set to India:

| What | Shown | Should be |
|---|---|---|
| A tanker offer sent now, valid for 10 minutes | "Expired" | 10:00 counting down |
| An order placed at 21:05 | 15:35 | 21:05 |
| Expected arrival | "running a little late" from the first minute | the real time |

The **Accept** button still works, but a driver who sees "Expired" has no reason to press it. The offer then goes to the next operator, and after 30 minutes the order expires.

The same mistake picks the wrong price. Peak and off-peak hours are compared with UTC (`app.py:8706-8736`), so a peak window of 18:00 to 21:00 is applied from 23:30 to 02:30.

**Fix:** use `datetime.now(timezone.utc)` everywhere, so the text ends in `+00:00`, and convert to `Asia/Kolkata` before comparing with peak hours. Setting `TZ=Asia/Kolkata` in the container fixes the display and the prices at once, as long as all users are in India.

<a id="bug-3"></a>
## 3. Water reserved for an order is never given back to the plant

**Where:** `app.py:2239`

When a plant accepts an order, its available water goes down. After 24 hours it should come back. The function that does this reads the orders with `Path(ORDERS_FILE).read_text()`, straight from the disk. In production the orders are in PostgreSQL and that file does not exist, so the function stops at once with "Unable to read orders.csv".

Every accepted order therefore lowers the plant's water for good. In the end the plant shows no water and gets no orders, until somebody corrects the number by hand.

**Fix:** read the orders with `store.open(ORDERS_FILE)` like everywhere else. Then correct the plants' present values once.

<a id="bug-4"></a>
## 4. Transfers and expired orders keep the water too

**Where:** `app.py:13127-13142`, `15451`, `15924`, `18336-18352`, `14768`, `15257`, `2249`

Even with [bug 3](#bug-3) fixed, two cases stay:

- **Transfers between plants.** The source plant's water goes down when it accepts. It never comes back, not after delivery and not when the transfer expires. Only a reported accident returns it.
- **Expired orders.** The release skips the status "Expired", so an order for which no tanker was found keeps its water.

**Fix:** give the water back when a transfer or order ends as Expired or Rejected, and release transfers after 24 hours like orders.

<a id="bug-5"></a>
## 5. Uploaded tanker documents disappear

**Where:** `app.py:11441-11461`; platform settings: no storage attached, `MIN_REPLICAS=0`

RC, insurance, PUC and permit files are saved inside the container. The container is removed each time the app goes to sleep, restarts or is updated. The database still lists the files, but opening one gives "Document file not found." The review of a tanker partner then has to start again.

**Fix:** store the files in Blob Storage or in the database.

<a id="bug-6"></a>
## 6. The buyer loses sight of the tanker when the driver navigates

**Where:** `frontend/src/pages/Tanker.tsx:456-535`; `frontend/src/lib/navigate.ts:22`; `mobile/android/app/src/main/AndroidManifest.xml`

"Start trip" shares the position and then opens Google Maps. From then on ReFlow is in the background. Browsers do not give a position to a page in the background. The Android app asks for no background location and has no foreground service, so Android stops the updates there as well.

The buyer sees the tanker standing still for as long as the driver uses the map, which is the whole trip.

A second cause: any GPS error ends the sharing for good, also a missing signal for 20 seconds in a tunnel or basement (`Tanker.tsx:526-532`).

**Fix:** in the Android app, use a foreground service with a notification while a trip runs. In the browser, say that the page must stay open. After a GPS time-out keep trying, and stop only when permission is refused.

<a id="bug-7"></a>
## 7. The website is built from copies, so edits to the source do nothing

**Where:** 46 `.js` files next to the `.ts` and `.tsx` files in `frontend/src`

Commit `cdd1d52` added a compiled `.js` file beside each source file. `main.tsx` imports `./App` without an ending. Vite tries `.js` before `.ts` and `.tsx`, so it takes the copy. `tsc` only checks types (`noEmit`) and does not refresh the copies.

Today the copies equal the sources (*tested*, all 46). From the next edit on, a change in a `.tsx` file will not appear on the site, and nothing will warn about it.

**Fix:** delete the 46 `.js` files and add `frontend/src/**/*.js` to `.gitignore`.

<a id="bug-8"></a>
## 8. The demand forecast never changes

**Where:** `ml/preprocess.py:12`; `ml/predict_demand.py`; `frontend/src/pages/Supply.tsx:286-287`, `400`

Plants see "Forecast tomorrow", "Predicted demand" and a 7-day chart. The numbers are calculated from `data/synthetic_demand.csv`, an invented file that ends on 30 December 2024. Real orders are not used. "Tomorrow" is always the day after the last row, so each plant sees the same numbers day after day.

Also:

- Inside the 7-day chart the values of the earlier days are not fed into the later ones.
- Plants added later than PSTP014 have no model and see "Not enough history yet", also after a year of orders.

**Fix:** hide the forecast until it uses real orders, or label it "example data". An average of the last weeks per weekday would already be more useful.

<a id="bug-9"></a>
## 9. Offers and quality alerts stand still while nobody uses the site

**Where:** `app.py:16053`, `18631-18635`; platform settings: `MIN_REPLICAS=0`

Background tasks inside the app move an unanswered offer to the next tanker after 10 minutes and watch the OCEMS readings. With 0 copies the app is switched off when no one has used it for some minutes, and these tasks stop with it.

- An offer sent at the end of the day waits until somebody opens the site.
- A limit exceeded at night is not noticed. It gives an alert only if it is still visible after the next visit.

The first visitor after a pause also waits long: 28 seconds in one measurement.

**Fix:** keep one copy running (this adds cost), or let a scheduled job call the two checks every minute.

<a id="bug-10"></a>
## 10. One slow map service blocks all users

**Where:** `security.py` (data lock); `app.py:8008`, `8580`, `9233`

Almost every request takes the same lock and keeps it until it is finished. Placing an order, opening the order summary and the plant dashboard keep it while they wait for Nominatim (up to 8 s), OSRM (up to 8 s) or the forecast.

During that time nobody else can load data. After 30 seconds they get "The server is busy". Both services are free public servers without any guarantee.

**Fix:** do the lookups first and take the lock only to save. In the longer run use database rows and transactions instead of one lock (see [OPTIMIZATIONS.md](OPTIMIZATIONS.md)).

<a id="bug-11"></a>
## 11. The assistant can't answer the questions it suggests

**Where:** `frontend/src/components/ChatWidget.tsx:7-11`, `42`; `app.py:13414-13468`, `13731-13748`

*Tested* with the real code of `/api/chat` and no language model, as in production:

| Question | Answer |
|---|---|
| 8 of the 9 suggested questions, such as "How do I place an order?" | "I don't have a specific function for it yet." |
| "Which STP is suitable for 20 KLD?" (the assistant's own example) | The same |
| "help", "what can you do", "what is my role" | The same |
| "nearest stp" | "Please allow location access and try again", every time |

Reasons:

- Nobody wrote answers for the suggested questions.
- The blocks for "help" and "my role" are indented under the greeting, after its `return`. They can never run.
- The recommendation looks for fixed phrases and ignores the intent it has just recognised.
- The page always sends an empty location, so allowing access changes nothing.
- The language model is expected at `localhost:11434`, where nothing runs in production.

**Fix:** move the two blocks out one level, use `fuzzy_intent == "stp_recommendation"`, send the location, and add fixed answers for the suggested questions.

<a id="bug-12"></a>
## 12. Reorder loses the delivery point and the price

**Where:** `app.py:12414-12636`; `frontend/src/pages/Orders.tsx:442`

The dialog promises "the same plant, quantity, quality and delivery location". The new order is saved without the map position, the price and the tariff.

- The place is searched again from the address text and may be another one, or none.
- The summary uses the standard Rs 30 instead of the plant's price.
- Nobody checks whether the plant still has the water or still exists.

**Fix:** copy `delivery_lat`, `delivery_lon`, `invoice_water_rate` and `invoice_tariff`, or send the order through the normal `/create_order` steps.

<a id="bug-13"></a>
## 13. Nobody can cancel a placed order

**Where:** `app.py:9004-9054`; `templates/admin.html` (Orders)

Buyers have no cancel button. `/cancel_cod` works only for drafts and old unpaid orders. The refunds page asks people to write an email, but the admin page has no cancel function either. The only ways out are that the plant rejects the order or that a tanker reports an accident.

**Fix:** allow the buyer to cancel until a tanker is assigned, give administrators the same button, and return the water.

<a id="bug-14"></a>
## 14. An order can go backwards or come back to life

**Where:** `app.py:9680-9832`, `17072-17073`

All cases below go through the address `/update_order_status`. A second check of all pages showed that none of them calls it any more, so today it only happens with a request that is written by hand. It matters again as soon as a page or another app uses this address.

- "Expired" and "Delivery Failed" count as before the first step, so such an order can be set to "Accepted" again.
- From "Rejected" every step is allowed.
- "Pending" can jump to "Delivered". "Delivered" can become "Rejected", without giving back the water.
- If a plant rejects an order after the tanker offer was sent, the offer stays open. When the tanker accepts it, the status becomes "Accepted" again.
- Setting "Accepted" here does not start the search for a tanker. A background task finds it later.

**Fix:** remove the address, or keep one table of allowed steps and use it in every place that changes a status.

<a id="bug-15"></a>
## 15. Large orders can never get a tanker

**Where:** `app.py:1547-1582`, `8051`

A job goes to one operator only. The number of tankers is the quantity divided by the size of the operator's **first** vehicle, and an operator can have at most 15 vehicles. An order above that, for example 200 KL when the largest fleet is 15 x 10 KL, is accepted by the plant and then expires after 30 minutes. The form allows up to 10,000,000.

In a mixed fleet the result is wrong in both directions.

**Fix:** add up the real vehicle sizes, tell the buyer the largest possible quantity, or split the order into trips.

<a id="bug-16"></a>
## 16. The same vehicle can be given to two orders

**Where:** `app.py:770-804`, `17022-17048`, `17714-17746`

When an operator accepts, the first vehicles of the list are written on the order. Vehicles that already carry another order are not left out. Transfers record no vehicle.

There is also only one position per operator, not per vehicle. With two tankers on the road, both buyers see the phone that reported last.

**Fix:** leave out vehicles of open orders, and store the position with the order or vehicle.

<a id="bug-17"></a>
## 17. A transfer without a free tanker is not offered again

**Where:** `app.py:15950-15957`; for orders `15286-15291`

If no operator is free when the plant accepts, orders are tried again every 15 seconds. Transfers are skipped, wait 30 minutes and expire.

**Fix:** use the same retry for both.

<a id="bug-18"></a>
## 18. Buyers can't choose the plant

**Where:** `app.py:8195-8209`

The server always replaces the chosen plant with the nearest one that fits. "Fits" means the same quality grade: a buyer who asks for "Silver" is not offered "Gold" water next door and may be told that no plant matches.

The list is sorted by straight-line distance. Only the first entry gets its road distance, although the start page says "sorted by road distance".

**Fix:** respect the chosen plant if it fits, and accept better grades.

<a id="bug-19"></a>
## 19. Approving a plant twice adds it twice, and numbers are used again

**Where:** `app.py:12154-12412`, `12241-12266`, `7435`

- Approving does not check whether the registration was approved before. A double click or an old page adds a second plant.
- Rejecting an approved registration leaves the plant in the network.
- The new number is the highest existing one plus 1. After the last plant is deleted, the next plant gets its number, together with its old orders, prices and sensor connection.
- Deleting a plant does not check for open orders.

**Fix:** allow only Pending to Approved or Rejected, never use a number twice, and mark plants as closed instead of deleting them.

<a id="bug-20"></a>
## 20. Vehicles can't be added, and some can't be removed

**Where:** `frontend/src/components/Fleet.tsx:157`; `app.py:917-998`

"Add a vehicle" opens the reports page, which has no such function. The server has none either: vehicles are only created at registration. Registering again is refused because the phone number is already known.

A vehicle that was on a failed delivery can never be removed, because "Delivery Failed" is missing in the list of finished statuses.

**Fix:** add an endpoint and a form for new vehicles, and add "delivery failed" and "expired" to `ORDER_TERMINAL_STATUSES`.

<a id="bug-21"></a>
## 21. After checking a document, the admin lands on another operator

**Where:** `app.py:16548-16571`

After saving, the code takes the operator from the last row of the file, not from the reviewed document. The next click may then verify a document of the wrong company.

**Fix:** remember the operator when the document is found.

<a id="bug-22"></a>
## 22. Independent tanker registration checks nothing on the server

**Where:** `app.py:6399-7069`

Name, phone, area, capacity, service radius and position are saved as they come. The form for contracted operators does check them. An operator with an empty radius or capacity can be approved but never gets an offer, and nobody sees why.

If saving the vehicles fails, the half-finished registration stays.

**Fix:** use the same checks for both forms, and refuse approval while radius, capacity or position is missing.

<a id="bug-23"></a>
## 23. Phone numbers are compared as text

**Where:** `app.py:5925`, `6712`, `3824`

`+91 98450 00000` and `9845000000` count as two different numbers. The same person can register twice, or can't sign up because the number does not match the registration.

**Fix:** compare the last 10 digits, as `find_tanker_registration` already does.

<a id="bug-24"></a>
## 24. "24 h" shows 6 hours and "3 days" shows 18 hours

**Where:** `templates/supply_ocems.html:643`, `260-262`, `762`; `ocems_api.py:59`

The page takes the first 24 or 72 rows and calls them hours. The server keeps one row for every 15 minutes. "Reported hours", "hours reported" and "hrs" in the compliance box count rows too, so they are four times too high.

**Fix:** choose the rows by their time, and write "readings" instead of "hours".

<a id="bug-25"></a>
## 25. Missing or old readings are shown as good

**Where:** `frontend/src/components/OcemsGrid.tsx:74-77`; `ocems_api.py:473-497`

- "Within limits" appears whenever no value is outside. That includes no values at all and values without a known limit.
- When a plant's feed stops, the last readings are shown for as long as the app runs. Only the small time stamp tells.

**Fix:** show "No data" when values are missing, and mark readings older than an hour as old.

<a id="bug-26"></a>
## 26. 18 % GST is added to a product that is exempt

**Where:** `app.py:8580-8890`

The order summary adds 9 % CGST and 9 % SGST to water and transport. The tax authority's Circular 179/11/2022-GST says that treated sewage water (heading 2201) is [exempt from GST](https://gstcouncil.gov.in/sites/default/files/2024-06/cir-179-08-2022-cgst.pdf). The summary calls the tax an estimate, but buyers compare and pay by this total.

**Fix:** ask an accountant, then remove the tax on the water. Transport may be treated differently.

<a id="bug-27"></a>
## 27. "Delete account" only signs out

**Where:** `app.py:4085-4103`

The function ends with "Account deletion requires Supabase admin configuration." Nothing is deleted. There is also no button for it. The privacy page offers deletion by email, but there is no tool to do it.

**Fix:** delete or anonymise the person's rows and the Supabase user with the service key.

<a id="bug-28"></a>
## 28. Training a new model breaks the forecast

**Where:** `ml/train_model.py`; `ml/predict_demand.py`

The training script creates 22 input columns (among them `lag_60`, `lag_90`, `diff_7`). The saved models and the prediction code use 20 others (among them `lag_1`, `rolling_mean_3`, `time_index`). After a new training, predictions fail.

The script also adds random noise to its predictions before it measures how good they are (lines 153-155), so the reported accuracy means little.

**Fix:** define the columns once and import them in both files. Remove the noise.

<a id="bug-29"></a>
## 29. Plants can offer more water than they have

**Where:** `app.py:9482`, `12315-12322`

- `/update_capacity` accepts an amount above the plant's total capacity. No page calls this address today. The form in the profile checks the amounts correctly.
- For a newly approved plant it is total capacity minus current load. That is unused treatment capacity, not treated water that is ready to be sold.

**Fix:** limit it to the total, and ask the plant for the treated water it can really give per day.

<a id="bug-30"></a>
## 30. Invented readings raise real alerts

**Where:** `app.py:2405-2450`

Plant PSTP009 has a built-in "Demo feed" with invented values. They go through the same alert code as real plants.

**Fix:** remove it, or leave the demo plant out of the alerts.

<a id="bug-31"></a>
## 31. The heat map shows invented orders

**Where:** `app.py:7479-7530`; `templates/admin.html` (Water demand)

The admin page says "Where orders come from across Bengaluru". The points come from `database/synthetic_orders.csv`, 1,000 generated orders.

**Fix:** use the real orders.

<a id="bug-32"></a>
## 32. Two price fields have no effect

**Where:** `frontend/src/pages/Supply.tsx:474-475`, `521`; `app.py:8706-8736`

Plants can edit "Sustainability credit" and "Reliability bonus". No calculation uses them. The peak and off-peak hours are free text and are not checked, so a typing mistake switches the surcharge off without a message.

**Fix:** remove the two fields, and use time inputs.

<a id="bug-33"></a>
## 33. Texts that are not true

**Where:** see the table

| Text | Where | In reality |
|---|---|---|
| "Use your operator ID or registered phone number" | `frontend/src/pages/register/TankerForm.tsx:110` | The status page needs both |
| "The source plant will be notified" | `frontend/src/pages/Supply.tsx:550` | Nobody is notified. The plant sees it on its next visit |
| "Invalid email or password" | `app.py:5020` | Also shown when the sign-in service is down |
| "Check your email" after "Forgot password" | `app.py:3431-3446` | Also shown when sending failed |
| "Microsoft Azure (Central India)" | `frontend/src/pages/Legal.tsx:77` | The app now runs in South India |
| Quantity in "KLD" (kilolitres per **day**) | all order pages, `templates/invoice.html` | Each order is delivered once, so the unit is KL. A buyer who orders "20 KLD" may expect water every day |
| Refunds in "5-7 working days" | `templates/invoice.html` | The refunds page says 7, and the case can't occur any more |

<a id="bug-34"></a>
## 34. "Print / Save PDF" does nothing in the Android app

**Where:** `templates/invoice.html:526`

The Android web view does not support `window.print()`. Nothing in `MainActivity.java` replaces it.

**Fix:** hide the button in the app or add a print function there.

<a id="bug-35"></a>
## 35. The first sensor card is not marked as selected

**Where:** `templates/supply_ocems.html:601`

There is one quotation mark too many (`aria-pressed=""' + ...`). The chart shows the first value, but no card is highlighted until one is clicked.

**Fix:** remove the extra quotation mark.

<a id="bug-36"></a>
## 36. Three different travel times

**Where:** `frontend/src/pages/Demand.tsx:26`; `frontend/src/lib/route.ts:5`; server: 25 km/h plus 10 minutes

The pages calculate with 28 km/h, the server with 25 km/h plus 10 minutes, and the map service returns its own time.

**Fix:** calculate it in one place.

<a id="bug-37"></a>
## 37. Transport costs the same for 1 km and for 100 km

**Where:** `app.py:8673`, `8817`

The order summary adds Rs 10 per KL for transport. The distance is shown on the same page, but the price does not use it. A tanker with 5 KL that drives 95 km costs the buyer Rs 50 for transport, the same as for the next street.

The operator can't enter a price either. So the total that the buyer agrees to has nothing to do with the real cost, and an operator has no reason to accept a long trip.

**Fix:** let each operator set a base price and a price per km, and use them with the road distance.
