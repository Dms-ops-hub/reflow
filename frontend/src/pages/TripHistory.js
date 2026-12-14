import { jsx as _jsx, jsxs as _jsxs, Fragment as _Fragment } from "react/jsx-runtime";
import { useLayoutEffect, useMemo, useRef, useState } from "react";
import { Marker, Polyline, Popup } from "react-leaflet";
import { ArrowLeftRight, Check, Droplets, MapPinned, Navigation, RefreshCw, Route, Search, Truck, X } from "lucide-react";
import { AppShell } from "../components/AppShell";
import { roleNav } from "../components/nav";
import { UserMenu } from "../components/UserMenu";
import { FitBounds, MapFrame, pinIcon } from "../components/map";
import { Badge, Empty, Notice, Segmented, SkeletonRows, Spinner, Stat, StatusBadge } from "../components/ui";
import { getJSON } from "../lib/api";
import { useAsync } from "../lib/useAsync";
import { num, when } from "../lib/format";
import { applyFilter, bucketOf, filterOptions } from "../lib/orders";
import { toPoint } from "../lib/route";
import "./trip-history.css";
const DAYS = 30;
const isTransfer = (t) => t.request_type === "stp_transfer";
const parse = (v) => (v ? new Date(String(v).replace(" ", "T")) : null);
const dayKey = (d) => `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
export default function TripHistory() {
    const r = useAsync((s) => getJSON("/api/tanker/trips", s));
    const [filter, setFilter] = useState("all");
    const [query, setQuery] = useState("");
    const [selected, setSelected] = useState(null);
    const mapRef = useRef(null);
    const trips = r.data?.trips ?? [];
    const delivered = trips.filter((t) => t.trip_status === "Delivered");
    const totalKld = delivered.reduce((a, t) => a + (Number(t.quantity_kld) || 0), 0);
    const totalKm = trips.reduce((a, t) => a + (Number(t.trip_distance_km) || 0), 0);
    const activeCount = trips.filter((t) => bucketOf(t.trip_status) === "active").length;
    const q = query.trim().toLowerCase();
    const visible = applyFilter(trips, filter, (t) => t.trip_status).filter((t) => !q || [t.trip_id, t.pickup_name, t.destination_name].some((f) => String(f ?? "").toLowerCase().includes(q)));
    const legs = trips
        .map((t) => ({ t, a: toPoint(t.pickup_lat, t.pickup_lon), b: toPoint(t.drop_lat, t.drop_lon) }))
        .filter((x) => x.a && x.b);
    const sel = legs.find((x) => x.t.trip_id === selected) ?? null;
    const fit = useMemo(() => {
        if (sel)
            return [sel.a, sel.b];
        const pts = legs.flatMap((x) => [x.a, x.b]);
        return pts.length ? pts : null;
    }, [selected, legs.length]); // eslint-disable-line react-hooks/exhaustive-deps
    function view(id) {
        setSelected(id);
        mapRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    }
    return (_jsx(AppShell, { nav: roleNav.tanker, title: "Trip history", subtitle: r.data ? `${r.data.operator_name || "Your operation"} · ${r.data.operator_id}` : "Every trip assigned to your tankers", actions: _jsxs(_Fragment, { children: [_jsx("button", { type: "button", className: "btn btn-ghost btn-icon", onClick: r.reload, "aria-label": "Refresh", title: "Refresh", children: r.loading ? _jsx(Spinner, {}) : _jsx(RefreshCw, {}) }), _jsx(UserMenu, {})] }), children: _jsxs("main", { className: "page trips", children: [r.error && _jsx(Notice, { tone: "danger", children: r.error }), _jsxs("section", { className: "grid grid-4", children: [_jsx(Stat, { icon: Route, label: "Trips", value: r.data ? trips.length : "—", hint: `${delivered.length} delivered` }), _jsx(Stat, { icon: Droplets, label: "Water delivered", value: r.data ? num(totalKld) : "—", unit: "KLD", hint: "Across completed trips" }), _jsx(Stat, { icon: Navigation, label: "Distance hauled", value: r.data ? num(totalKm, 1) : "—", unit: "km", hint: "Plant to drop-off" }), _jsx(Stat, { icon: Truck, label: "In progress", value: r.data ? activeCount : "—", hint: "Accepted or out for delivery" })] }), _jsxs("div", { className: "trips-top mt-16", children: [_jsxs("section", { className: "card card-pad", children: [_jsx("header", { className: "trips-card-head", children: _jsxs("div", { children: [_jsx("h2", { children: "Water delivered" }), _jsxs("p", { children: ["KLD per day, last ", DAYS, " days"] })] }) }), r.loading && !r.data ? _jsx(SkeletonRows, { rows: 3 }) : _jsx(DeliveryBars, { trips: delivered })] }), _jsxs("section", { className: "card hero-map-card trips-map-card", ref: mapRef, "aria-label": "Trip routes", children: [_jsxs(MapFrame, { className: "trips-map", scrollZoom: true, children: [_jsx(FitBounds, { bounds: fit, fitKey: `${selected ?? ""}|${legs.length}` }), legs.map(({ t, a, b }) => {
                                            const on = !selected || selected === t.trip_id;
                                            return (_jsx(Polyline, { positions: [a, b], eventHandlers: { click: () => setSelected(t.trip_id) }, pathOptions: { color: on ? "#1463d6" : "#8a97a8", weight: selected === t.trip_id ? 5 : 3, opacity: on ? 0.85 : 0.35, dashArray: isTransfer(t) ? "6 6" : undefined } }, t.trip_id));
                                        }), legs.map(({ t, a, b }) => (!selected || selected === t.trip_id) && (_jsxs("span", { children: [_jsx(Marker, { position: a, icon: pinIcon("plant", "success"), children: _jsxs(Popup, { children: [_jsx("strong", { children: "Pickup" }), _jsx("br", {}), t.pickup_name] }) }), _jsx(Marker, { position: b, icon: pinIcon(isTransfer(t) ? "plant" : "drop", "brand"), children: _jsxs(Popup, { children: [_jsx("strong", { children: "Drop-off" }), _jsx("br", {}), t.destination_name] }) })] }, t.trip_id)))] }), _jsxs("div", { className: "map-overlay", children: [_jsxs("span", { children: [_jsx("span", { className: "legend-dot", style: { background: "var(--success)" } }), "Pickup"] }), _jsxs("span", { children: [_jsx("span", { className: "legend-dot", style: { background: "var(--brand)" } }), "Drop-off"] })] }), sel && (_jsxs("div", { className: "map-chip trips-chip", children: [_jsx("span", { className: "num", children: sel.t.trip_id }), _jsx("button", { type: "button", className: "btn btn-ghost btn-sm btn-icon", onClick: () => setSelected(null), "aria-label": "Show all routes", children: _jsx(X, { size: 14 }) })] }))] })] }), _jsxs("section", { className: "card mt-16", children: [_jsxs("header", { className: "card-head wrap", children: [_jsxs("div", { children: [_jsx("h2", { children: "Trips" }), _jsx("p", { children: "Newest first" })] }), _jsxs("div", { className: "row wrap", style: { gap: 10 }, children: [_jsxs("div", { className: "input-group trips-search", children: [_jsx(Search, { size: 15 }), _jsx("input", { className: "input", value: query, onChange: (e) => setQuery(e.target.value), placeholder: "Search trip, pickup or drop-off", "aria-label": "Search trips" })] }), _jsx(Segmented, { label: "Filter trips", value: filter, onChange: setFilter, options: filterOptions(trips, (t) => t.trip_status) })] })] }), r.loading && !r.data ? _jsx(SkeletonRows, { rows: 4 }) : visible.length ? (_jsx("ul", { className: "list", children: visible.map((t) => _jsx(TripRow, { t: t, selected: selected === t.trip_id, onView: () => view(t.trip_id) }, t.trip_id)) })) : (_jsx(Empty, { icon: Route, title: trips.length ? "No trips match" : "No trips yet", children: trips.length ? "Try another filter or search term." : "Trips you accept from the dashboard appear here, with their delivery record." }))] })] }) }));
}
function TripRow({ t, selected, onView }) {
    const steps = [
        { label: "Assigned", at: t.assigned_at || t.trip_created_at },
        { label: "Picked up", at: t.pickup_at },
        { label: "Delivered", at: t.delivered_at },
    ];
    const reached = t.trip_status === "Delivered" ? 3 : t.trip_status === "Out for Delivery" ? 2 : 1;
    const hasRoute = toPoint(t.pickup_lat, t.pickup_lon) && toPoint(t.drop_lat, t.drop_lon);
    return (_jsxs("li", { className: "list-row trip", "data-selected": selected, children: [_jsxs("div", { className: "trip-head", children: [_jsxs("div", { className: "row wrap", style: { gap: 8 }, children: [_jsx("strong", { className: "num", children: t.trip_id }), isTransfer(t) && _jsxs(Badge, { children: [_jsx(ArrowLeftRight, { size: 11 }), " Plant transfer"] }), _jsx(StatusBadge, { status: t.trip_status })] }), hasRoute && _jsxs("button", { className: "btn btn-sm btn-ghost", onClick: onView, children: [_jsx(MapPinned, {}), " View route"] })] }), _jsxs("div", { className: "journey", children: [_jsxs("div", { className: "journey-end", children: [_jsx("i", { className: "leg-dot pick" }), _jsxs("span", { children: [_jsx("small", { children: "Pickup" }), t.pickup_name] })] }), _jsxs("div", { className: "journey-line", "data-done": reached >= 2, "aria-hidden": "true", children: [_jsx("span", { className: "journey-truck", "data-stage": reached, children: _jsx(Truck, { size: 14 }) }), t.trip_distance_km && _jsxs("em", { className: "num", children: [num(t.trip_distance_km, 1), " km"] })] }), _jsxs("div", { className: "journey-end", children: [_jsx("i", { className: "leg-dot drop" }), _jsxs("span", { children: [_jsx("small", { children: "Drop-off" }), t.destination_name] })] })] }), _jsxs("div", { className: "trip-foot", children: [_jsxs("div", { className: "req-facts", children: [_jsxs("span", { className: "num", children: [_jsx("b", { children: num(t.quantity_kld) }), " KLD"] }), t.quality && _jsxs("span", { children: [t.quality, " grade"] }), t.tankers_required && _jsxs("span", { className: "num", children: [t.tankers_required, " tanker", t.tankers_required === "1" ? "" : "s"] })] }), _jsx("ol", { className: "trip-steps", "aria-label": "Trip progress", children: steps.map((s, i) => (_jsxs("li", { "data-done": i < reached, children: [_jsx("span", { className: "step-dot", children: i < reached && _jsx(Check, { size: 11, strokeWidth: 3 }) }), _jsxs("span", { className: "step-text", children: [_jsx("b", { children: s.label }), i < reached && s.at ? when(s.at) : i < reached ? "Done" : "—"] })] }, s.label))) })] })] }));
}
/** Delivered KLD per day — one series, so no legend; hover a bar for the day's figures. */
function DeliveryBars({ trips }) {
    const boxRef = useRef(null);
    const [W, setW] = useState(520);
    const [hover, setHover] = useState(null);
    useLayoutEffect(() => {
        const el = boxRef.current;
        if (!el)
            return;
        setW(Math.max(260, Math.round(el.clientWidth))); // measure before first paint
        const ro = new ResizeObserver(([e]) => setW(Math.max(260, Math.round(e.contentRect.width))));
        ro.observe(el);
        return () => ro.disconnect();
    }, []);
    const days = useMemo(() => {
        const out = [];
        const today = new Date();
        today.setHours(0, 0, 0, 0);
        for (let i = DAYS - 1; i >= 0; i--) {
            const d = new Date(today);
            d.setDate(d.getDate() - i);
            out.push({ date: d, kld: 0, trips: 0 });
        }
        const idx = new Map(out.map((d, i) => [dayKey(d.date), i]));
        trips.forEach((t) => {
            const d = parse(t.delivered_at);
            const i = d ? idx.get(dayKey(d)) : undefined;
            if (i === undefined)
                return;
            out[i].kld += Number(t.quantity_kld) || 0;
            out[i].trips += 1;
        });
        return out;
    }, [trips]);
    const H = 190, pad = { t: 16, r: 8, b: 24, l: 34 };
    const max = Math.max(...days.map((d) => d.kld), 0);
    const top = max > 0 ? Math.ceil(max / 5) * 5 : 10;
    const ticks = [0, top / 2, top];
    const slot = (W - pad.l - pad.r) / DAYS;
    const bw = Math.max(3, slot - 2); // 2px surface gap between bars
    const y = (v) => pad.t + (1 - v / top) * (H - pad.t - pad.b);
    const total = days.reduce((a, d) => a + d.kld, 0);
    const active = hover !== null ? days[hover] : null;
    const fmtDay = (d) => d.toLocaleDateString("en-IN", { day: "numeric", month: "short" });
    return (_jsxs("div", { className: "bars", ref: boxRef, children: [_jsx("div", { className: "bars-readout", children: active ? (_jsxs(_Fragment, { children: [_jsxs("strong", { className: "num", children: [num(active.kld), " ", _jsx("small", { children: "KLD" })] }), _jsxs("span", { children: [fmtDay(active.date), " \u00B7 ", active.trips, " trip", active.trips === 1 ? "" : "s"] })] })) : (_jsxs(_Fragment, { children: [_jsxs("strong", { className: "num", children: [num(total), " ", _jsx("small", { children: "KLD" })] }), _jsxs("span", { children: ["delivered in the last ", DAYS, " days"] })] })) }), _jsxs("svg", { viewBox: `0 0 ${W} ${H}`, width: W, height: H, role: "img", style: { display: "block", touchAction: "pan-y" }, "aria-label": `Water delivered per day over the last ${DAYS} days, ${num(total)} KLD in total.`, onPointerLeave: () => setHover(null), children: [ticks.map((t) => (_jsxs("g", { children: [_jsx("line", { x1: pad.l, x2: W - pad.r, y1: y(t), y2: y(t), stroke: "var(--line)", strokeDasharray: t === 0 ? undefined : "3 4" }), _jsx("text", { x: pad.l - 6, y: y(t) + 4, textAnchor: "end", fontSize: "11", fill: "var(--ink-400)", style: { fontVariantNumeric: "tabular-nums" }, children: num(t) })] }, t))), days.map((d, i) => {
                        const x = pad.l + i * slot + (slot - bw) / 2;
                        const h = d.kld > 0 ? Math.max(4, y(0) - y(d.kld)) : 0;
                        const r = Math.min(4, bw / 2);
                        return (_jsxs("g", { onPointerEnter: () => setHover(i), children: [_jsx("rect", { x: pad.l + i * slot, y: pad.t, width: slot, height: H - pad.t - pad.b, fill: "transparent" }), h > 0 && (_jsx("path", { d: `M${x},${y(0)} V${y(0) - h + r} q0,-${r} ${r},-${r} h${bw - 2 * r} q${r},0 ${r},${r} V${y(0)} Z`, fill: "#1463d6", opacity: hover === null || hover === i ? 1 : 0.45 })), hover === i && _jsx("rect", { x: pad.l + i * slot, y: pad.t, width: slot, height: H - pad.t - pad.b, fill: "var(--brand-tint)", pointerEvents: "none" })] }, i));
                    }), [0, Math.floor(DAYS / 2), DAYS - 1].map((i) => (_jsx("text", { x: pad.l + i * slot + slot / 2, y: H - 6, textAnchor: i === 0 ? "start" : i === DAYS - 1 ? "end" : "middle", fontSize: "11", fill: "var(--ink-500)", children: i === DAYS - 1 ? "Today" : fmtDay(days[i].date) }, i)))] })] }));
}
