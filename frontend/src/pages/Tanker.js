import { jsx as _jsx, jsxs as _jsxs, Fragment as _Fragment } from "react/jsx-runtime";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Marker, Polyline, Popup } from "react-leaflet";
import { ArrowLeftRight, Check, CircleStop, Clock, Inbox, MapPinned, Navigation, PackageCheck, Phone, Play, RefreshCw, Timer, TriangleAlert, Truck, X, } from "lucide-react";
import { Dialog } from "../components/Dialog";
import { AppShell } from "../components/AppShell";
import { roleNav } from "../components/nav";
import { UserMenu } from "../components/UserMenu";
import { ChatWidget } from "../components/ChatWidget";
import { FitBounds, MapFrame, liveDot, pinIcon } from "../components/map";
import { MapSheet, setSheet, useIsPhone } from "../components/MapSheet";
import { FleetPanel } from "../components/Fleet";
import { Badge, Empty, Notice, Segmented, SkeletonRows, Spinner, Stat, StatusBadge } from "../components/ui";
import { getJSON, postForm, postJSON } from "../lib/api";
import { useAsync } from "../lib/useAsync";
import { useToast } from "../lib/toast";
import { num, when } from "../lib/format";
import { applyFilter, filterOptions } from "../lib/orders";
import { toPoint } from "../lib/route";
import { openGoogleMapsNavigation } from "../lib/navigate";
import "./tanker.css";
const POLL_MS = 20000;
const SEND_MS = 5000;
const isTransfer = (o) => o.request_type === "stp_transfer";
function stageOf(o, me) {
    if (o.status === "Delivered")
        return "done";
    if (o.status === "Out for Delivery")
        return "deliver";
    if (!isTransfer(o) && o.assigned_operator_id && o.assigned_operator_id === me)
        return "pickup";
    return "offer";
}
const STAGE_STATUS = { offer: "Pending", pickup: "Assigned", deliver: "Out for Delivery", done: "Delivered" };
/** Where the driver heads next: the plant before pickup, the buyer after. */
function nextStop(job) {
    const o = job.o;
    if (job.stage === "pickup") {
        const p = toPoint(o.stp_lat, o.stp_lon);
        return p ? { point: p, label: o.stp_name || o.source_stp_name || "Pickup plant", kind: "pickup" } : null;
    }
    if (job.stage === "deliver") {
        const d = toPoint(o.delivery_lat, o.delivery_lon);
        return d ? { point: d, label: o.location || "Drop-off", kind: "drop" } : null;
    }
    return null;
}
export default function Tanker() {
    const toast = useToast();
    const ov = useAsync((s) => getJSON("/api/tanker/overview", s));
    const [filter, setFilter] = useState("all");
    const [selected, setSelected] = useState(null);
    const [busy, setBusy] = useState(null);
    const [reporting, setReporting] = useState(null);
    const [route, setRoute] = useState(null);
    const seenOffers = useRef(null);
    const mapRef = useRef(null);
    const trip = useLiveTrip();
    const phone = useIsPhone();
    const me = ov.data?.operator_id ?? "";
    const jobs = useMemo(() => {
        const live = (ov.data?.orders ?? []).map((o) => ({ o, stage: stageOf(o, me) }));
        const done = (ov.data?.completed ?? []).map((o) => ({ o, stage: "done" }));
        return [...live, ...done].map((j) => ({ ...j, status: STAGE_STATUS[j.stage] }));
    }, [ov.data, me]);
    const offers = jobs.filter((j) => j.stage === "offer");
    const active = jobs.filter((j) => j.stage === "pickup" || j.stage === "deliver");
    const list = applyFilter(jobs, filter, (j) => j.status);
    const { reload } = ov;
    useEffect(() => {
        const t = window.setInterval(() => document.visibilityState === "visible" && reload(), POLL_MS);
        return () => window.clearInterval(t);
    }, [reload]);
    useEffect(() => {
        if (!ov.data)
            return;
        const ids = new Set(offers.map((x) => x.o.order_id));
        if (seenOffers.current) {
            const fresh = [...ids].filter((id) => !seenOffers.current.has(id));
            if (fresh.length)
                toast(fresh.length === 1 ? `New pickup offer: ${fresh[0]}` : `${fresh.length} new pickup offers`, "info");
        }
        seenOffers.current = ids;
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [ov.data]);
    async function act(o, kind) {
        const id = isTransfer(o) ? o.transfer_id || o.order_id : o.order_id;
        setBusy(`${o.order_id}:${kind}`);
        try {
            if (isTransfer(o)) {
                const url = { accept: "/accept_transfer_pickup", reject: "/reject_transfer_pickup", deliver: "/complete_transfer", pickup: "" }[kind];
                await postForm(url, { transfer_id: id });
            }
            else if (kind === "accept")
                await postForm("/accept_pickup", { order_id: id });
            else if (kind === "reject")
                await postForm("/reject_pickup", { order_id: id });
            else
                await postForm(`/tanker/order/${encodeURIComponent(id)}/${kind === "pickup" ? "pickup" : "delivered"}`, {});
            toast({ accept: "Pickup accepted.", reject: "Offer declined.", pickup: "Marked as picked up — now out for delivery.", deliver: "Delivery confirmed." }[kind], "success");
            // Loaded and on the road: take the driver straight to the drop-off.
            if (kind === "pickup" && trip.on) {
                const d = toPoint(o.delivery_lat, o.delivery_lon);
                if (d)
                    openGoogleMapsNavigation(d);
            }
            if (kind === "reject" || kind === "deliver")
                setSelected(null);
            ov.reload();
        }
        catch (e) {
            toast(e instanceof Error ? e.message : "Action failed", "danger");
        }
        finally {
            setBusy(null);
        }
    }
    /* ---------- Two-stage journey: base → plant → drop-off ---------- */
    const selJob = jobs.find((j) => j.o.order_id === selected) ?? null;
    const sel = selJob?.o ?? null;
    useEffect(() => {
        setRoute(null);
        if (!sel || !ov.data)
            return;
        const base = toPoint(ov.data.operator_latitude, ov.data.operator_longitude);
        const pick = toPoint(sel.stp_lat, sel.stp_lon);
        const drop = toPoint(sel.delivery_lat, sel.delivery_lon);
        if (!pick || !drop)
            return;
        const ctrl = new AbortController();
        const leg = (a, b) => fetch(`https://router.project-osrm.org/route/v1/driving/${a[1]},${a[0]};${b[1]},${b[0]}?overview=full&geometries=geojson`, { signal: ctrl.signal })
            .then((r) => r.json())
            .then((d) => ({ coords: (d.routes?.[0]?.geometry?.coordinates ?? []).map(([x, y]) => [y, x]), km: (d.routes?.[0]?.distance ?? 0) / 1000 }))
            .catch(() => ({ coords: [a, b], km: 0 }));
        const showFirst = sel.status !== "Out for Delivery" && !!base;
        Promise.all([showFirst ? leg(base, pick) : Promise.resolve({ coords: [], km: 0 }), leg(pick, drop)])
            .then(([a, b]) => !ctrl.signal.aborted && setRoute({ toPickup: a.coords, toDrop: b.coords, km: a.km + b.km }));
        return () => ctrl.abort();
    }, [sel?.order_id, sel?.status, ov.data?.operator_latitude]); // eslint-disable-line react-hooks/exhaustive-deps
    const base = ov.data ? toPoint(ov.data.operator_latitude, ov.data.operator_longitude) : null;
    const liveOrders = ov.data?.orders ?? [];
    const fitPts = useMemo(() => {
        if (route)
            return [...route.toPickup, ...route.toDrop];
        const pts = [];
        if (base)
            pts.push(base);
        liveOrders.forEach((o) => {
            const p = toPoint(o.stp_lat, o.stp_lon), d = toPoint(o.delivery_lat, o.delivery_lon);
            if (p)
                pts.push(p);
            if (d)
                pts.push(d);
        });
        return pts.length ? pts : null;
    }, [route, liveOrders, base?.[0]]); // eslint-disable-line react-hooks/exhaustive-deps
    // The job the driver is working on now: the one they opened, else one already
    // on the road, else the next pickup.
    const current = (selJob && (selJob.stage === "pickup" || selJob.stage === "deliver") ? selJob : null) ??
        active.find((j) => j.stage === "deliver") ?? active[0] ?? null;
    /** Start sharing location, then hand the driver to Google Maps for the next stop. */
    async function startJourney(job = current) {
        const stop = job ? nextStop(job) : null;
        if (!trip.on)
            await trip.start();
        if (stop)
            openGoogleMapsNavigation(stop.point);
        else if (!job)
            toast("Live trip started. Accept an offer to get directions.", "info");
        else
            toast("This job has no map location, so directions aren't available.", "danger");
    }
    function view(id) {
        setSelected(id);
        // Phones: lower the sheet so the route is visible; desktop: scroll up to the map.
        if (phone)
            setSheet("peek");
        else
            mapRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    }
    const sheetPeek = current ? 300 : 210;
    const op = ov.data?.operator;
    const panel = selJob && (_jsxs("aside", { className: "map-panel", "aria-live": "polite", children: [_jsxs("header", { className: "row-between", children: [_jsxs("div", { className: "row wrap", style: { gap: 8 }, children: [_jsx("strong", { className: "num", children: selJob.o.order_id }), selJob.stage === "offer" ? _jsx(Badge, { tone: "warning", children: "New offer" }) : _jsx(StatusBadge, { status: selJob.status })] }), _jsx("button", { type: "button", className: "btn btn-ghost btn-sm btn-icon", onClick: () => setSelected(null), "aria-label": "Close details", children: _jsx(X, { size: 15 }) })] }), _jsxs("div", { className: "job-legs", children: [_jsxs("span", { children: [_jsx("i", { className: "leg-dot pick" }), _jsx("em", { children: selJob.o.stp_name || selJob.o.source_stp_name || "Pickup plant" })] }), _jsxs("span", { children: [_jsx("i", { className: "leg-dot drop" }), _jsx("em", { children: selJob.o.location || "Drop-off" })] })] }), _jsxs("dl", { className: "panel-figs", children: [_jsxs("div", { children: [_jsxs("dt", { children: [_jsx(Navigation, { size: 13 }), " Trip"] }), _jsx("dd", { className: "num", children: route?.km ? `${num(route.km, 1)} km` : selJob.o.distance_km ? `${num(selJob.o.distance_km, 1)} km` : "—" })] }), _jsxs("div", { children: [_jsxs("dt", { children: [_jsx(Timer, { size: 13 }), " Drive"] }), _jsx("dd", { className: "num", children: route?.km ? `${Math.round((route.km / 28) * 60)} min` : "—" })] }), _jsxs("div", { children: [_jsxs("dt", { children: [_jsx(Truck, { size: 13 }), " Load"] }), _jsxs("dd", { className: "num", children: [num(selJob.o.quantity_kld), " KLD"] })] })] }), selJob.o.buyer_name && (_jsxs("div", { className: "req-buyer", children: [selJob.o.buyer_name, selJob.o.buyer_phone && _jsxs("a", { href: `tel:${selJob.o.buyer_phone}`, children: [_jsx(Phone, { size: 13 }), " ", selJob.o.buyer_phone] })] })), selJob.stage === "done" && _jsxs("p", { className: "muted", style: { fontSize: 12.5 }, children: ["Delivered ", when(selJob.o.delivered_at)] }), _jsxs("div", { className: "panel-actions", children: [nextStop(selJob) && (_jsxs("button", { className: "btn btn-sm btn-secondary", onClick: () => void startJourney(selJob), children: [_jsx(Navigation, {}), " Navigate"] })), _jsx(JobActions, { job: selJob, busy: busy, act: act, onReport: setReporting })] })] }));
    return (_jsxs(AppShell, { mapFirst: true, nav: roleNav.tanker, title: op?.operator_name ?? "Tanker dashboard", subtitle: op ? `${op.area || "Bengaluru"} · ${op.operator_type === "contracted" ? "Contracted partner" : "Independent operator"}` : "Pickups, deliveries and live trip", actions: _jsxs(_Fragment, { children: [_jsx("button", { type: "button", className: "btn btn-ghost btn-icon", onClick: ov.reload, "aria-label": "Refresh", title: "Refresh", children: ov.loading ? _jsx(Spinner, {}) : _jsx(RefreshCw, {}) }), _jsx(UserMenu, {})] }), children: [_jsxs("main", { className: "page tanker", children: [ov.error && _jsx(Notice, { tone: "danger", children: ov.error }), _jsxs("section", { className: "card hero-map-card", ref: mapRef, "aria-label": "Jobs map", children: [_jsxs(MapFrame, { className: "hero-map", scrollZoom: true, children: [_jsx(FitBounds, { padRight: selJob && !phone ? 352 : 0, padTop: phone ? 80 : 0, padBottom: phone ? sheetPeek : 0, bounds: fitPts, fitKey: `${selected}|${route ? 1 : 0}|${liveOrders.length}|${base?.[0] ?? ""}` }), base && _jsx(Marker, { position: base, icon: pinIcon("truck", "ink"), children: _jsx(Popup, { children: _jsx("strong", { children: "Your base" }) }) }), trip.pos && _jsx(Marker, { position: trip.pos, icon: liveDot, zIndexOffset: 900, children: _jsx(Popup, { children: "Your live position" }) }), route && _jsx(Polyline, { positions: route.toPickup, pathOptions: { color: "#5f6e82", weight: 5, dashArray: "6 8" } }), route && _jsx(Polyline, { positions: route.toDrop, pathOptions: { color: "#ffffff", weight: 9, opacity: 0.9 } }), route && _jsx(Polyline, { positions: route.toDrop, pathOptions: { color: "#1463d6", weight: 5 } }), liveOrders.map((o) => {
                                        const dim = selected && selected !== o.order_id ? 0.35 : 1;
                                        const p = toPoint(o.stp_lat, o.stp_lon), d = toPoint(o.delivery_lat, o.delivery_lon);
                                        return (_jsxs("span", { children: [p && (_jsx(Marker, { position: p, icon: pinIcon("plant", "success"), opacity: dim, eventHandlers: { click: () => setSelected(o.order_id) }, children: _jsxs(Popup, { children: [_jsx("strong", { children: "Pickup" }), _jsx("br", {}), o.stp_name || o.source_stp_name] }) })), d && (_jsx(Marker, { position: d, icon: pinIcon("drop", "brand"), opacity: dim, eventHandlers: { click: () => setSelected(o.order_id) }, children: _jsxs(Popup, { children: [_jsx("strong", { children: "Drop-off" }), _jsx("br", {}), o.location] }) }))] }, o.order_id));
                                    })] }), _jsxs("div", { className: "map-chip trip-chip", "data-on": trip.on, children: [_jsx("span", { className: trip.on ? "live-dot" : "idle-dot" }), _jsx("span", { className: "trip-chip-text", children: trip.on ? "Sharing live location" : "Live trip off" }), trip.on ? (_jsxs("button", { className: "btn btn-sm btn-danger", onClick: trip.stop, children: [_jsx(CircleStop, {}), " Stop"] })) : (_jsxs("button", { className: "btn btn-sm btn-primary", onClick: () => void startJourney(), disabled: trip.starting, children: [trip.starting ? _jsx(Spinner, {}) : _jsx(Play, {}), " Start trip"] }))] }), _jsxs("div", { className: "map-overlay", children: [_jsxs("span", { children: [_jsx("span", { className: "legend-dot", style: { background: "var(--ink-800)" } }), "Base"] }), _jsxs("span", { children: [_jsx("span", { className: "legend-dot", style: { background: "var(--success)" } }), "Pickup"] }), _jsxs("span", { children: [_jsx("span", { className: "legend-dot", style: { background: "var(--brand)" } }), "Drop-off"] })] }), !phone && panel] }), _jsxs(MapSheet, { peek: sheetPeek, label: "Jobs and trip", children: [phone && panel, _jsxs("section", { className: "grid grid-4 mt-16 stat-strip tanker-stats", children: [_jsx(Stat, { icon: Inbox, label: "Offers waiting", value: ov.data ? offers.length : "—", hint: "Respond before they expire" }), _jsx(Stat, { icon: Truck, label: "Active jobs", value: ov.data ? active.length : "—", hint: `${active.filter((x) => x.stage === "deliver").length} out for delivery` }), _jsx(Stat, { icon: PackageCheck, label: "Completed", value: ov.data ? (ov.data.completed?.length ?? 0) : "—", hint: "Deliveries confirmed" }), _jsx(Stat, { icon: Navigation, label: "Live trip", value: trip.on ? "On" : "Off", hint: trip.message })] }), current && (_jsx(CurrentJob, { job: current, route: selected === current.o.order_id ? route : null, tripOn: trip.on, starting: trip.starting, busy: busy, act: act, onNavigate: () => void startJourney(current), onView: () => view(current.o.order_id), onReport: setReporting })), _jsxs("div", { className: "tanker-grid mt-16", children: [_jsxs("section", { className: "card", children: [_jsxs("header", { className: "card-head wrap", children: [_jsxs("div", { children: [_jsx("h2", { children: "Jobs" }), _jsx("p", { children: "Offers, deliveries and completed trips" })] }), _jsx(Segmented, { label: "Filter jobs", value: filter, onChange: setFilter, options: filterOptions(jobs, (j) => j.status) })] }), ov.loading && !ov.data ? _jsx(SkeletonRows, { rows: 3 }) : list.length ? (_jsx("ul", { className: "list", children: list.map((j) => (_jsxs("li", { className: "list-row job", "data-selected": selected === j.o.order_id, children: [_jsxs("div", { className: "row wrap", style: { gap: 8 }, children: [_jsx("strong", { className: "num", children: j.o.order_id }), isTransfer(j.o) && _jsxs(Badge, { children: [_jsx(ArrowLeftRight, { size: 11 }), " Plant transfer"] }), j.stage === "offer" ? _jsx(Badge, { tone: "warning", children: "New offer" }) : _jsx(StatusBadge, { status: j.status }), j.stage === "offer" && j.o.offer_expires_at && _jsx(Countdown, { until: j.o.offer_expires_at })] }), _jsxs("div", { className: "job-legs", children: [_jsxs("span", { children: [_jsx("i", { className: "leg-dot pick" }), _jsx("em", { children: j.o.stp_name || j.o.source_stp_name || "Pickup plant" })] }), _jsxs("span", { children: [_jsx("i", { className: "leg-dot drop" }), _jsx("em", { children: j.o.location || "Drop-off" })] })] }), _jsxs("div", { className: "req-facts", children: [_jsxs("span", { className: "num", children: [_jsx("b", { children: num(j.o.quantity_kld) }), " KLD"] }), j.o.quality && _jsx("span", { children: j.o.quality }), j.o.distance_km && _jsxs("span", { className: "num", children: [num(j.o.distance_km, 1), " km haul"] }), j.stage === "done" && _jsxs("span", { children: ["Delivered ", when(j.o.delivered_at)] })] }), _jsxs("div", { className: "job-actions", children: [j.stage !== "done" && (_jsxs("button", { className: "btn btn-sm btn-ghost", onClick: () => view(j.o.order_id), children: [_jsx(MapPinned, {}), " View on map"] })), (j.stage === "pickup" || j.stage === "deliver") && nextStop(j) && (_jsxs("button", { className: "btn btn-sm btn-secondary", onClick: () => void startJourney(j), children: [_jsx(Navigation, {}), " Navigate"] })), _jsx(JobActions, { job: j, busy: busy, act: act, onReport: setReporting })] })] }, `${j.stage}-${j.o.order_id}`))) })) : (_jsx(Empty, { icon: Inbox, title: filter === "completed" ? "No completed trips yet" : filter === "active" ? "No active jobs" : "No offers right now", children: "New pickup offers near you appear here automatically. This page refreshes every 20 seconds." }))] }), _jsx(FleetPanel, { vehicles: ov.data?.vehicles ?? [], free: ov.data?.available_tankers ?? 0, total: ov.data?.operational_tankers ?? 0, onJob: ov.data?.active_tankers ?? 0, onRemoved: ov.reload })] })] })] }), _jsx(ChatWidget, { role: "tanker" }), reporting && (_jsx(ReportDialog, { o: reporting, onClose: () => setReporting(null), onDone: () => { setReporting(null); setSelected(null); ov.reload(); } }))] }));
}
function CurrentJob({ job, route, tripOn, starting, busy, act, onNavigate, onView, onReport }) {
    const o = job.o;
    const stop = nextStop(job);
    const toPickup = job.stage === "pickup";
    const km = route?.km || Number(o.distance_km) || 0;
    return (_jsxs("section", { className: "card current-job", "data-stage": job.stage, "aria-label": "Current job", children: [_jsxs("header", { className: "current-head", children: [_jsx("span", { className: "current-step", children: toPickup ? "Step 1 of 2 · Head to pickup" : "Step 2 of 2 · Deliver" }), _jsx("button", { type: "button", className: "current-id num", onClick: onView, title: "Show on map", children: o.order_id })] }), _jsxs("div", { className: "current-dest", children: [_jsx("span", { className: "current-icon", "data-kind": stop?.kind ?? (toPickup ? "pickup" : "drop"), children: toPickup ? _jsx(Truck, { size: 18 }) : _jsx(PackageCheck, { size: 18 }) }), _jsxs("div", { children: [_jsx("small", { children: toPickup ? "Collect water at" : "Drop off at" }), _jsx("strong", { children: toPickup ? o.stp_name || o.source_stp_name || "Pickup plant" : o.location || "Drop-off" })] })] }), _jsxs("div", { className: "current-facts", children: [_jsxs("span", { className: "num", children: [_jsx("b", { children: num(o.quantity_kld) }), " KLD"] }), km > 0 && _jsxs("span", { className: "num", children: [_jsx("b", { children: num(km, 1) }), " km"] }), km > 0 && _jsxs("span", { className: "num", children: ["~", _jsx("b", { children: Math.round((km / 28) * 60) }), " min"] }), o.buyer_phone && (_jsxs("a", { className: "current-call", href: `tel:${o.buyer_phone}`, "aria-label": `Call ${o.buyer_name || "buyer"}`, children: [_jsx(Phone, { size: 15 }), " Call"] }))] }), _jsxs("div", { className: "current-actions", children: [_jsxs("button", { type: "button", className: "btn btn-lg btn-primary", onClick: onNavigate, disabled: starting || !stop, children: [starting ? _jsx(Spinner, {}) : _jsx(Navigation, {}), tripOn ? "Navigate" : "Start trip"] }), _jsx(JobActions, { job: job, busy: busy, act: act, onReport: onReport })] }), !tripOn && stop && _jsx("p", { className: "current-hint", children: "Opens Google Maps and shares your live location with the buyer." })] }));
}
function JobActions({ job, busy, act, onReport }) {
    const o = job.o;
    // Demand orders and plant transfers on the road can be reported as undeliverable.
    const report = (job.stage === "pickup" || job.stage === "deliver") && (_jsxs("button", { className: "btn btn-sm btn-ghost report-btn", disabled: !!busy, onClick: () => onReport(o), children: [_jsx(TriangleAlert, {}), " Report problem"] }));
    if (job.stage === "offer") {
        return (_jsxs(_Fragment, { children: [_jsxs("button", { className: "btn btn-sm btn-secondary", disabled: !!busy, onClick: () => act(o, "reject"), children: [busy === `${o.order_id}:reject` ? _jsx(Spinner, {}) : _jsx(X, {}), " Decline"] }), _jsxs("button", { className: "btn btn-sm btn-primary", disabled: !!busy, onClick: () => act(o, "accept"), children: [busy === `${o.order_id}:accept` ? _jsx(Spinner, {}) : _jsx(Check, {}), " Accept"] })] }));
    }
    if (job.stage === "pickup") {
        return _jsxs(_Fragment, { children: [report, _jsxs("button", { className: "btn btn-sm btn-primary", disabled: !!busy, onClick: () => act(o, "pickup"), children: [busy === `${o.order_id}:pickup` ? _jsx(Spinner, {}) : _jsx(Truck, {}), " Mark picked up"] })] });
    }
    if (job.stage === "deliver") {
        return _jsxs(_Fragment, { children: [report, _jsxs("button", { className: "btn btn-sm btn-success", disabled: !!busy, onClick: () => act(o, "deliver"), children: [busy === `${o.order_id}:deliver` ? _jsx(Spinner, {}) : _jsx(PackageCheck, {}), " Confirm delivery"] })] });
    }
    return null;
}
function Countdown({ until }) {
    const end = new Date(String(until).replace(" ", "T")).getTime();
    const [now, setNow] = useState(Date.now());
    useEffect(() => {
        const t = window.setInterval(() => setNow(Date.now()), 1000);
        return () => window.clearInterval(t);
    }, []);
    if (!Number.isFinite(end))
        return null;
    const left = Math.max(0, Math.round((end - now) / 1000));
    return (_jsxs("span", { className: `countdown num${left < 60 ? " urgent" : ""}`, title: `Offer expires ${when(until)}`, children: [_jsx(Clock, { size: 12 }), " ", left ? `${Math.floor(left / 60)}:${String(left % 60).padStart(2, "0")}` : "Expired"] }));
}
/** Share GPS while a trip is active: watchPosition + POST every 5 s. */
function useLiveTrip() {
    const [on, setOn] = useState(false);
    const [starting, setStarting] = useState(false);
    const [pos, setPos] = useState(null);
    const [message, setMessage] = useState("Start a trip to share your location with buyers.");
    const watch = useRef(null);
    const timer = useRef(null);
    const latest = useRef(null);
    useEffect(() => {
        getJSON("/api/tanker/location/latest")
            .then(({ location: l }) => {
            if (l?.latitude && l.longitude) {
                setPos([Number(l.latitude), Number(l.longitude)]);
                if (l.recorded_at)
                    setMessage(`Last shared ${when(l.recorded_at)}`);
            }
        })
            .catch(() => { });
    }, []);
    const stop = useCallback(() => {
        if (watch.current !== null)
            navigator.geolocation.clearWatch(watch.current);
        if (timer.current !== null)
            window.clearInterval(timer.current);
        watch.current = timer.current = null;
        setOn(false);
        setStarting(false);
        setMessage("Trip ended. Location sharing is off.");
    }, []);
    const send = useCallback(async () => {
        const p = latest.current;
        if (!p)
            return;
        try {
            await postJSON("/api/tanker/location", {
                latitude: p.coords.latitude, longitude: p.coords.longitude, accuracy: p.coords.accuracy, speed: p.coords.speed, heading: p.coords.heading,
            });
            setMessage(`Updated ${new Date().toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit", second: "2-digit" })}`);
        }
        catch {
            setMessage("Couldn't send location — retrying.");
        }
    }, []);
    /** Resolves once the first GPS fix arrives (true) or location fails (false).
        Waits at most 10 s so directions still open on a slow fix. */
    const start = useCallback(() => {
        if (!navigator.geolocation) {
            setMessage("Location isn't available in this browser.");
            return Promise.resolve(false);
        }
        if (watch.current !== null)
            return Promise.resolve(true);
        setStarting(true);
        setMessage("Waiting for GPS…");
        return new Promise((resolve) => {
            const giveUp = window.setTimeout(() => {
                setStarting(false);
                resolve(false);
            }, 10000);
            watch.current = navigator.geolocation.watchPosition((p) => {
                latest.current = p;
                setPos([p.coords.latitude, p.coords.longitude]);
                if (timer.current === null) {
                    setOn(true);
                    setStarting(false);
                    void send();
                    timer.current = window.setInterval(() => void send(), SEND_MS);
                    window.clearTimeout(giveUp);
                    resolve(true);
                }
            }, (err) => {
                stop();
                setMessage(err.code === err.PERMISSION_DENIED ? "Location permission denied." : "Couldn't get a GPS fix.");
                window.clearTimeout(giveUp);
                resolve(false);
            }, { enableHighAccuracy: true, maximumAge: 5000, timeout: 20000 });
        });
    }, [send, stop]);
    useEffect(() => stop, [stop]);
    return { on, starting, pos, message, start, stop };
}
/** Same keys as INCIDENT_REASONS in app.py. */
const INCIDENT_REASONS = [
    ["accident", "Road accident"],
    ["breakdown", "Vehicle breakdown"],
    ["road_blocked", "Road blocked or closed"],
    ["weather", "Flooding or severe weather"],
    ["spill", "Water spilled or contaminated"],
    ["other", "Other unforeseen event"],
];
function ReportDialog({ o, onClose, onDone }) {
    const toast = useToast();
    const [reason, setReason] = useState("");
    const [note, setNote] = useState("");
    const [busy, setBusy] = useState(false);
    const needsNote = reason === "other";
    const transfer = isTransfer(o);
    const id = transfer ? o.transfer_id || o.order_id : o.order_id;
    async function submit(e) {
        e.preventDefault();
        if (!reason || (needsNote && !note.trim()))
            return;
        setBusy(true);
        try {
            await postForm(`/tanker/${transfer ? "transfer" : "order"}/${encodeURIComponent(id)}/report_incident`, { reason, note: note.trim() });
            toast(`Reported. ${id} is closed as delivery failed and ${transfer ? "both plants" : "the buyer"} can see it.`, "success");
            onDone();
        }
        catch (err) {
            toast(err instanceof Error ? err.message : "Couldn't send the report.", "danger");
            setBusy(false);
        }
    }
    return (_jsx(Dialog, { title: "Can't deliver this order?", onClose: onClose, children: _jsxs("form", { className: "stack report-form", onSubmit: submit, children: [_jsxs("p", { className: "muted", children: ["If something unforeseen stops this delivery, report it here. ", transfer ? "Transfer" : "Order", " ", _jsx("strong", { className: "num", children: id }), " closes as ", _jsx("strong", { children: "Delivery failed" }), ".", " ", transfer
                            ? "Both plants see it, and the water reserved at the source plant goes back to its free capacity."
                            : "The buyer sees it on their tracking page and isn't charged for this order.", " ", "If you're in an accident, make sure everyone is safe and call 112 first."] }), _jsxs("fieldset", { className: "report-reasons", children: [_jsx("legend", { children: "What happened?" }), INCIDENT_REASONS.map(([value, label]) => (_jsxs("label", { className: "report-reason", "data-on": reason === value, children: [_jsx("input", { type: "radio", name: "reason", value: value, checked: reason === value, onChange: () => setReason(value) }), label] }, value)))] }), _jsxs("label", { className: "field", children: [_jsxs("span", { className: "field-label", children: ["Details ", needsNote ? "" : _jsx("span", { className: "muted", children: "(optional)" })] }), _jsx("textarea", { className: "input", rows: 3, maxLength: 500, value: note, onChange: (e) => setNote(e.target.value), placeholder: "Where it happened, whether the water can still be delivered later\u2026", required: needsNote })] }), _jsxs("div", { className: "dialog-actions", children: [_jsx("button", { type: "button", className: "btn btn-secondary", onClick: onClose, children: "Cancel" }), _jsxs("button", { type: "submit", className: "btn btn-danger", disabled: busy || !reason || (needsNote && !note.trim()), children: [busy ? _jsx(Spinner, {}) : _jsx(TriangleAlert, {}), " Report delivery failed"] })] })] }) }));
}
