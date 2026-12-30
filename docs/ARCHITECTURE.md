# Architecture

ReFlow connects sewage treatment plants that have treated water with buyers who can use it, and finds a tanker to bring it.

Line numbers are for commit `313b9b2`.

## Overview

```mermaid
flowchart LR
  subgraph People
    B[Buyer]
    P[Plant operator]
    T[Tanker driver]
    A[Administrator]
  end
  subgraph Phone or browser
    W[React pages<br/>static/app]
    J[Server pages<br/>login, invoice, admin]
    M[Android app<br/>shell around the website]
  end
  B & P & T --> W
  A --> J
  M --> W
  W & J --> F[Flask server<br/>app.py]
  F --> ST[store.py]
  ST --> PG[(PostgreSQL<br/>schema reflow)]
  F --> SB[Supabase<br/>sign-in, tanker positions]
  F --> OC[Plants' OCEMS feeds<br/>water quality]
  F --> OSM[Nominatim and OSRM<br/>addresses and roads]
  W --> OSM
  F --> ML[XGBoost models<br/>ml/models]
```

One Python process does everything: pages, JSON API and the background tasks. The React app is built into `static/app` and served by the same process.

## Code map

| Path | Lines | What it does |
|---|---|---|
| `app.py` | 18,647 | All pages, the API, order logic, tanker offers, background tasks |
| `store.py` | about 550 | Makes PostgreSQL look like CSV and JSON files |
| `security.py` | about 700 | Request limits, headers, data lock, two-step sign-in |
| `ocems_api.py` | about 830 | Reads the plants' live water quality, keeps 7 days, makes CSV exports |
| `ocems_alerts.py` | about 180 | Opens and closes alerts when a value is outside its limit |
| `chatbot/` | about 1,100 | Matches a question to an intent; optional language model |
| `ml/` | about 620 | Forecast: data generator, training, prediction, 14 saved models |
| `frontend/src/` | about 7,200 | React pages for buyers, plants and tankers |
| `templates/` | about 4,500 | Server pages: sign-in, sign-up, order summary, admin, sensor readings |
| `mobile/` | | Android app made with Capacitor |
| `scripts/`, `supabase/` | | Data migration, checks, SQL |
| `tests/security/` | about 2,970 | Tests. They are started by hand |

## Roles

| Role | Start page | Can do |
|---|---|---|
| Buyer (`demand`) | `/demand` | Find water, order, follow the tanker |
| Plant (`stp`) | `/supply` | Accept orders, set prices and available water, ask other plants for water, connect sensors |
| Tanker (`tanker`) | `/tanker` | Accept offers, share position, report problems, upload documents |
| Administrator (`admin`) | `/admin` | Review registrations |
| Super administrator (`superadmin`) | `/admin` | The same, plus plants, orders and fleets |

Accounts live in Supabase. A plant account works only after an administrator has approved it. Administrators need a second sign-in step.

## The life of an order

```mermaid
stateDiagram-v2
  [*] --> Draft: buyer sends the form
  Draft --> Pending: buyer confirms how to pay
  Pending --> Accepted: plant accepts, water is reserved
  Pending --> Rejected: plant rejects
  Accepted --> Accepted: a tanker accepts
  Accepted --> Expired: no tanker within 30 minutes
  Accepted --> OutForDelivery: tanker has picked up
  OutForDelivery --> Delivered
  OutForDelivery --> DeliveryFailed: tanker reports a problem
```

```mermaid
sequenceDiagram
  participant B as Buyer
  participant S as Server
  participant P as Plant
  participant T as Tanker operators
  B->>S: /create_order (place, quantity, quality)
  S->>S: find the nearest plant that fits
  S-->>B: order summary (kept in the session cookie)
  B->>S: /confirm_cod (pay on delivery or bank transfer)
  S->>S: save the order as Pending
  P->>S: /handle_request (accept)
  S->>S: lower the plant's available water
  loop one operator at a time, nearest first
    S->>T: offer, valid for 10 minutes
    T-->>S: accept, reject or no answer
  end
  T->>S: picked up, then delivered
  B->>S: order page asks every 5 to 10 seconds
```

Rules for offers (`app.py:1500-1700`, `16053`):

- The operator is approved, within its service radius, carries the right type of water and has enough vehicles.
- For orders, independent operators come before contracted ones. For transfers between plants it is the other way round.
- An offer is valid for 10 minutes. The whole search ends after 30 minutes.
- A background task checks this every 15 seconds.

Payment happens outside the app. The buyer pays the plant.

## Transfers between plants

A plant asks another plant for water (`/request-water/create`). When that plant accepts, a tanker is searched in the same way. After the tanker accepts, the transfer is at once "Out for Delivery". At delivery the water is added to the asking plant.

## Price

`invoice_water_rate` (`app.py:8706`) and the order summary calculate:

```
water     = quantity x plant price (plus peak surcharge or minus off-peak discount)
transport = quantity x Rs 10   (the distance is not used, see bug 37)
total     = water + transport + 9 % CGST + 9 % SGST
```

Without a price from the plant, water costs Rs 30 per KL.

## Water quality (OCEMS)

```mermaid
flowchart LR
  F[Plant's OCEMS platform] -->|every 60 s, CSV| R[ocems_api.py]
  R --> C[7 days in memory<br/>one row per 15 minutes]
  C --> G[Plant page: chart, compliance]
  C --> D[Buyer page: latest values]
  C --> AL[ocems_alerts.py]
  AL --> N[Alert in the app]
```

A plant enters its link or key on the profile page. It is stored encrypted. The readings are kept only in memory, so they are loaded again after each start. Downloads cover up to 92 days.

## Storage

The app was first written for CSV and JSON files. `store.py` keeps that style: `store.open("orders.csv")` returns text made from a table, and writing replaces the whole table. Without `DATABASE_URL` it uses real files.

```mermaid
erDiagram
  STPS ||--o{ ORDERS : supplies
  STPS ||--o{ STP_TRANSFERS : "gives or receives"
  STPS ||--o| STP_PRICING : has
  STPS ||--o| OCEMS_API_CONNECTIONS : has
  STPS ||--o{ OCEMS_ALERTS : has
  STP_REGISTRATIONS ||--o| STPS : becomes
  STP_ACCOUNTS }o--|| STPS : manages
  TANKER_REGISTRATIONS ||--o{ TANKER_VEHICLES : owns
  TANKER_VEHICLES ||--o{ TANKER_VEHICLE_DOCUMENTS : has
  TANKER_REGISTRATIONS ||--o{ ORDERS : delivers
  TANKER_REGISTRATIONS ||--o| TANKER_LOCATIONS : "last position"
  STPS {
    text stp_id
    float total_capacity_mld
    float available_capacity_mld
    text quality_grade
  }
  ORDERS {
    text order_id
    text stp_id
    text quantity_kld
    text status
    text offered_operator_id
    text assigned_operator_id
    text capacity_release_at
    text payment_status
  }
  STP_TRANSFERS {
    text transfer_id
    text source_stp_id
    text destination_stp_id
    text status
  }
  TANKER_REGISTRATIONS {
    text operator_id
    text operator_type
    text tanker_capacity_kl
    text service_radius_km
    text verification_status
  }
```

| Kind | Names |
|---|---|
| Tables made from CSV files (all columns are text) | `orders`, `stp_registrations`, `stp_transfers`, `tanker_registrations`, `tanker_vehicles`, `tanker_vehicle_documents`, `ocems_api_connections`, `ocems_alerts`, `stp_accounts`, `admin_mfa`, `consent_log`, `stp_pricing`, `stp_pricing_fallback` |
| JSON documents in one table (`json_documents`) | `stps`, `stp_status`, `profile_overrides`, `session_epochs`, `revoked_sessions`, `ocems_alert_state` |
| In Supabase | users, `public.tanker_locations` (one row per operator) |
| On the container's disk | uploaded tanker documents (lost at restart, see [bug 5](BUGS.md#bug-5)) |

There are no foreign keys. The lines in the diagram are only followed by the code.

**One lock.** Because each change rewrites a whole table, almost every request holds one lock from start to end. Requests that wait longer than 30 seconds get an error. The lock works inside one container only, so the app must not run with more than one copy.

## Background tasks

| Task | Every | Job |
|---|---|---|
| Offer timer (`app.py:16053`) | 15 s | Move offers on, expire orders and transfers |
| OCEMS reader (`ocems_api.py:511`) | 60 s | Refresh readings |
| OCEMS alerts | 60 s | Compare with the limits |

They run inside the web process and stop when it sleeps ([bug 9](BUGS.md#bug-9)).

## Assistant "Juno"

`/api/chat` compares the text with example questions (`chatbot/fuzzy_matcher.py`) and runs one block of code per intent. If nothing matches and a language model is reachable at `OLLAMA_BASE_URL`, it is asked for the intent and the place. In production there is none.

## Forecast

`ml/generate_dataset.py` invents demand for 14 plants, `ml/train_model.py` trains one model per plant, and `ml/predict_demand.py` predicts tomorrow and 7 days. Real orders are not used ([bug 8](BUGS.md#bug-8)).

## Main addresses

| Area | Addresses |
|---|---|
| Account | `/login`, `/signup`, `/logout`, `/forgot-password`, `/reset-password`, `/mfa`, `/profile`, `/api/current_user` |
| Buyer | `/demand`, `/api/search_place`, `/create_order`, `/invoice`, `/confirm_cod`, `/track`, `/api/my_orders`, `/reorder/<id>` |
| Plant | `/supply`, `/api/supply/overview`, `/handle_request`, `/update_order_status`, `/update_capacity`, `/api/update_pricing`, `/request-water/create`, `/handle_transfer_request`, `/supply_ocems` |
| Tanker | `/tanker`, `/api/tanker/overview`, `/accept_pickup`, `/reject_pickup`, `/tanker/order/<id>/pickup`, `/tanker/order/<id>/delivered`, `/tanker/order/<id>/report_incident`, `/api/tanker/location`, `/trip_history`, `/tanker/reports` |
| Registration | `/stp/register`, `/tanker/register`, `/tanker/status` |
| Administrator | `/admin` and addresses below it |
| Other | `/api/chat`, `/api/stps`, `/api/app/latest`, `/health` |

There are 106 addresses in total, all in `app.py`.

## Deployment

```mermaid
flowchart LR
  G[Push to main] --> GA[GitHub Actions<br/>azure.yml]
  GA -->|deploy/Dockerfile| R[(Azure container registry)]
  R --> PL[Platform repository<br/>deploy script]
  PL --> CA[Container App reflow<br/>0.5 CPU, 1 GB, 0 to 1 copies]
  CA --> U[Users]
```

`deploy/Dockerfile` builds the React app with Node 22, then a Python 3.12 image. It runs gunicorn with 1 process and 8 threads. The `Dockerfile` and `docker-compose.yml` in the main folder are for running it on your own computer.

Changes in `docs/`, `mobile/`, `tests/` and `scripts/` do not start a build.

## Settings

| Name | Needed | Meaning |
|---|---|---|
| `FLASK_SECRET_KEY` | Yes | Signs the session cookie |
| `SUPABASE_URL`, `SUPABASE_KEY` | Yes | Sign-in |
| `DATABASE_URL`, `DATABASE_SCHEMA` | In production | PostgreSQL; the schema is `reflow` by default |
| `OCEMS_KEY_SECRET` | For OCEMS | Encrypts the plants' keys. `OCEMS_KEY_SECRET_OLD` during a change |
| `MFA_KEY_SECRET` | For two-step sign-in | Encrypts the codes' secrets |
| `PUBLIC_BASE_URL` | Recommended | Address used in password emails |
| `APP_RELEASES_REPO` | No | Where new Android versions are published |
| `OLLAMA_BASE_URL`, `JUNO_LLM_MODEL`, `JUNO_LLM_TIMEOUT` | No | Language model for the assistant |
| `WEB_CONCURRENCY`, `GUNICORN_THREADS`, `PORT` | No | Server size |
| `SESSION_COOKIE_SECURE`, `CSRF_TRUSTED_ORIGINS`, `REFLOW_ENV` | No | Local use and extra domains |

## Run it locally

```bash
python -m venv venv && source venv/bin/activate
pip install -r requirements.txt
cd frontend && npm ci && npm run build && cd ..
python app.py            # http://localhost:10000
```

`FLASK_SECRET_KEY`, `SUPABASE_URL` and `SUPABASE_KEY` must be set in `.env`. Without `DATABASE_URL` the data stays in local files. For work on the pages, `npm run dev` in `frontend/` opens port 5173 and passes API calls to port 10000.
