# What each file does

One line for every code file, and a map of the very long `app.py`. How the parts work together is in [ARCHITECTURE.md](ARCHITECTURE.md).

**Where to start:** the map of `app.py` below, then `frontend/src/App.tsx`.

## Map of `app.py`

The file has 18,647 lines. Line numbers are those of commit `313b9b2`.

| Lines | What is there | Main functions |
|---|---|---|
| 1–440 | Imports, start of the assistant, login and admin checks, file paths, road map | `login_required`, `admin_required`, `calculate_offer_expiry` |
| 440–620 | Tanker positions, saved connections to plant sensors | `save_tanker_location`, `load_ocems_api_connections` |
| 620–1110 | Vehicles and their documents | `get_available_operator_vehicles`, `remove_tanker_vehicle` |
| 1110–1780 | Tanker operators: which ones fit an order | `load_tanker_operators`, `find_eligible_tanker_operators` |
| 1780–2310 | Users, order columns, arrival times, plant list, daily reset of the free water | `ensure_orders_schema`, `order_progress_fields`, `auto_reset_capacity` |
| 2310–2400 | Distances | `osrm_road_distance_km`, `astar_distance` |
| 2400–2690 | Sensor values and limit alerts | `load_ocems_data`, `check_ocems_alerts` |
| 2690–2910 | The React website, legal pages, app updates, health check | `serve_spa`, `legal_page`, `health` |
| 2910–4110 | Sign-in, sign-up, password reset, sign-out, deleting an account | `login`, `signup`, `forgot_password`, `delete_account` |
| 4110–4390 | Profile, plant details, signing out all devices | `api_profile_update`, `end_all_sessions` |
| 4390–4800 | Approval of plant accounts, two-step sign-in | `request_stp_account`, `admin_mfa`, `api_mfa_setup` |
| 4800–4980 | A plant connects its own sensors, CSV export | `api_ocems_connection_submit`, `api_ocems_export_start` |
| 4980–5535 | Sign-in and sign-up again, as an API for the mobile app | `api_login`, `api_signup` |
| 5535–7080 | Registration of tanker operators | `tanker_register_contracted`, `tanker_register_independent` |
| 7080–7450 | Admin page, approving accounts, adding and deleting plants | `admin_dashboard`, `update_tanker_status` |
| 7450–8008 | Buyers: plant list, demand map, place search | `api_stps`, `api_search_place` |
| 8009–8578 | Placing and following an order | `create_order`, `api_order_tracking` |
| 8579–9076 | Price, order summary, payment choice | `invoice_water_rate`, `build_invoice_context`, `confirm_cod` |
| 9077–9220 | Order lists | `stp_orders`, `my_orders` |
| 9221–9848 | Plants: dashboard, capacity, accepting orders | `build_supply_context`, `handle_request`, `update_order_status` |
| 9849–10215 | Tankers: pick-up, delivery, reporting a problem | `tanker_mark_order_picked_up`, `tanker_report_incident` |
| 10215–11720 | Tankers: dashboard, trips, answering offers, route, documents, notifications | `build_tanker_context`, `respond_to_tanker_request`, `api_tanker_route` |
| 11720–12410 | Files for transfers and prices, plant registration and approval | `load_stp_pricing`, `stp_register`, `update_stp_status` |
| 12415–13205 | Ordering again, transfers between plants | `reorder_order`, `create_stp_transfer`, `handle_transfer_request` |
| 13206–14415 | The assistant "Juno", in one function | `chatbot` |
| 14416–14556 | Prices of a plant | `get_stp_pricing`, `update_pricing` |
| 14557–16140 | Offers: passing an order on to the next tanker, the background timer | `_offer_next_operator_for_order_unlocked`, `timeout_worker` |
| 16140–16570 | Admin: vehicles and documents of an operator | `admin_tanker_operator_details`, `admin_review_tanker_document` |
| 16570–16860 | Vehicle reports, tanker position | `build_tanker_reports_context`, `update_tanker_location` |
| 16860–18440 | Accepting, refusing and finishing orders and transfers, under a lock | `_accept_pickup_locked`, `_complete_transfer_locked` |
| 18440–18647 | Sensor pages, start of the app | `supply_ocems`, `api_ocems_summary` |

## Other server files

| File | What it does |
|---|---|
| `store.py` | Lets `app.py` read and write PostgreSQL as if it were CSV and JSON files |
| `security.py` | Request limits, headers, lock for the data, two-step sign-in codes |
| `config.py` | The basic settings |
| `ocems_api.py` | Reads the live water quality of the plants, keeps 7 days, makes CSV exports |
| `ocems_alerts.py` | Decides whether a value is outside its limit |
| `chatbot/fuzzy_matcher.py` | Finds out what a chat message is about, by comparing words |
| `chatbot/llm/gateway.py` | Asks a language model instead, if one is set up |
| `ml/generate_dataset.py` | Makes training data for the forecast |
| `ml/preprocess.py` | Prepares the data |
| `ml/train_model.py` | Trains one model for each plant |
| `ml/predict_demand.py` | Forecast for the next day or week |

## Server pages

| File | What it shows |
|---|---|
| `templates/login.html`, `signup.html`, `password_reset.html` | Sign-in, sign-up, new password |
| `templates/admin.html` | The admin page |
| `templates/admin_mfa.html` | The code for the two-step sign-in |
| `templates/admin_tanker_operator_details.html` | One tanker operator with vehicles and documents |
| `templates/invoice.html` | The order summary |
| `templates/supply_ocems.html` | Sensor values of a plant |
| `templates/_tabbar.html`, `_theme.html`, `_legal_links.html` | Parts that several pages use |
| `static/design-system.css`, `auth.css`, `responsive.css` | The look of these pages |
| `static/app-update.js` | Tells users of the Android app that there is a new version |

## Website (`frontend/src`)

The `.ts` and `.tsx` files are the source. The `.js` files next to them are old compiled copies ([bug 7](BUGS.md#bug-7)).

| File | What it does |
|---|---|
| `main.tsx`, `App.tsx` | Start of the website, and which address shows which page |
| `pages/Landing.tsx` | The start page |
| `pages/Demand.tsx` | A buyer looks for water, compares plants and orders |
| `pages/Orders.tsx` | A buyer's orders, with live tracking |
| `pages/Supply.tsx` | The dashboard of a plant |
| `pages/Tanker.tsx` | The jobs of a tanker operator |
| `pages/TripHistory.tsx` | Finished trips of a tanker operator |
| `pages/FleetReports.tsx` | Vehicles, and which documents are missing or expired |
| `pages/Profile.tsx` | Own data, two-step sign-in, signing out everywhere |
| `pages/Legal.tsx` | Terms and privacy |
| `pages/register/StpRegister.tsx` | A plant registers |
| `pages/register/TankerChoice.tsx`, `TankerForm.tsx` | A tanker operator registers |
| `pages/register/TankerStatus.tsx` | A tanker operator checks the state of the registration |
| `pages/register/shared.tsx` | Fields and checks that the registration pages share |
| `components/AppShell.tsx`, `nav.ts`, `UserMenu.tsx`, `BrandMark.tsx`, `LegalFooter.tsx` | The frame: menu, user menu, logo, footer |
| `components/ui.tsx`, `Dialog.tsx` | Small parts: badges, messages, dialogs |
| `components/map.tsx`, `MapSheet.tsx`, `LocationPicker.tsx` | Maps, the sheet over a map on phones, choosing a place |
| `components/Fleet.tsx` | Vehicles of a tanker operator |
| `components/ForecastChart.tsx` | The forecast as a chart |
| `components/OcemsGrid.tsx`, `OcemsAlerts.tsx` | Sensor values, and alerts when one is outside its limit |
| `components/ChatWidget.tsx` | The chat with "Juno" |
| `lib/api.ts` | Calls the server |
| `lib/session.tsx`, `theme.tsx`, `toast.tsx` | Who is signed in, light or dark, short messages |
| `lib/orders.ts`, `format.ts`, `grades.ts`, `types.ts` | Order filters, number and date formats, water grades, data types |
| `lib/route.ts`, `navigate.ts` | The route on the map, opening Google Maps |
| `lib/notify.ts`, `nativeGeolocation.ts` | Phone notifications and position, also inside the Android app |
| `lib/useAsync.ts`, `lookup.ts`, `legal.ts` | Loading data, safe lookups, version of the legal texts |

## Android app, scripts and tests

| File | What it does |
|---|---|
| `mobile/capacitor.config.ts` | Says which address the app opens |
| `mobile/android/app/src/main/java/in/reflow/app/MainActivity.java` | The Android part of the app |
| `scripts/migrate_to_postgres.py` | Copies the local data files to PostgreSQL |
| `scripts/check_project.py` | Checks the project files for mistakes |
| `scripts/rotate_ocems_keys.py` | Encrypts the stored sensor keys again with a new key |
| `scripts/reset_admin_mfa.py` | Removes the two-step sign-in of an account, for a lost phone |
| `scripts/secret_scan.py` | Looks for secrets in the history of the repository |
| `scripts/generate_synthetic_orders.py` | Makes sample orders |
| `scripts/nearest_stp_routing.py` | An old experiment, not used |
| `supabase/*.sql` | Database steps that are run by hand |
| `tests/` | Tests, mostly about security. They are started by hand |
