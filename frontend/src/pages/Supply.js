import { jsx as _jsx, jsxs as _jsxs, Fragment as _Fragment } from "react/jsx-runtime";
import { useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { Marker, Polyline, Popup } from "react-leaflet";
import { ArrowLeftRight, ArrowRight, CalendarClock, Check, Clock, ClipboardList, Droplets, Factory, Gauge, Inbox, MapPinned, Navigation, Pencil, Phone, Plus, RefreshCw, Timer, TrendingUp, X, Wifi, } from "lucide-react";
import { AppShell } from "../components/AppShell";
import { roleNav } from "../components/nav";
import { UserMenu } from "../components/UserMenu";
import { ChatWidget } from "../components/ChatWidget";
import { ForecastChart } from "../components/ForecastChart";
import { FitBounds, MapFrame, pinIcon, dotIcon } from "../components/map";
import { MapSheet, setSheet, useIsPhone } from "../components/MapSheet";
import { OcemsGrid } from "../components/OcemsGrid";
import { OcemsAlertBanner, OcemsAlertsButton, useOcemsAlerts } from "../components/OcemsAlerts";
import { Dialog } from "../components/Dialog";
import { Empty, Notice, Segmented, SkeletonRows, Spinner, Stat, StatusBadge } from "../components/ui";
import { getJSON, postForm, postJSON } from "../lib/api";
import { useAsync } from "../lib/useAsync";
import { useToast } from "../lib/toast";
import { num, when, paymentLabel } from "../lib/format";
import { applyFilter, bucketOf, BUCKET_COLOR, filterOptions } from "../lib/orders";
import { toPoint, useRoute } from "../lib/route";
import { GRADES } from "../lib/grades";
import "./supply.css";
const isOutgoing = (t) => t.direction === "outgoing";
export default function Supply() {
    const toast = useToast();
    const [params, setParams] = useSearchParams();
    const stpParam = params.get("stp_id") ?? "";
    const ov = useAsync((s) => getJSON(`/api/supply/overview${stpParam ? `?stp_id=${encodeURIComponent(stpParam)}` : ""}`, s), [stpParam]);
    const stp = ov.data?.selected_stp ?? null;
    const ocems = useAsync((s) => (stp ? getJSON(`/api/ocems_summary/${encodeURIComponent(stp.stp_id)}`, s) : Promise.resolve(null)), [stp?.stp_id]);
    // Limit alerts: only for the plant this user runs (the server scopes them).
    const ocemsAlerts = useOcemsAlerts(ov.data?.bound_stp_id || null);
    // The server polls the OCEMS vendor every minute; pick up new readings
    // quietly (no skeleton) while the tab is visible.
    const setOcems = ocems.setData;
    useEffect(() => {
        if (!stp)
            return;
        const url = `/api/ocems_summary/${encodeURIComponent(stp.stp_id)}`;
        const check = () => {
            if (document.hidden)
                return;
            getJSON(url)
                .then((d) => setOcems((cur) => (d?.available && d.timestamp !== cur?.timestamp ? d : cur)))
                .catch(() => { });
        };
        const id = window.setInterval(check, 60_000);
        document.addEventListener("visibilitychange", check);
        return () => { window.clearInterval(id); document.removeEventListener("visibilitychange", check); };
    }, [stp?.stp_id, setOcems]);
    const [filter, setFilter] = useState("pending");
    const [busy, setBusy] = useState(null);
    const [focus, setFocus] = useState(null);
    const [pricingOpen, setPricingOpen] = useState(false);
    const [requestOpen, setRequestOpen] = useState(false);
    const mapRef = useRef(null);
    const phone = useIsPhone();
    const SHEET_PEEK = 230;
    const demands = useMemo(() => [...(ov.data?.demands ?? [])].sort((a, b) => String(b.created_at).localeCompare(String(a.created_at))), [ov.data]);
    const transfers = ov.data?.transfer_requests ?? [];
    const visible = applyFilter(demands, filter, (d) => d.status);
    const pendingCount = demands.filter((d) => d.status === "Pending").length + transfers.filter((t) => !isOutgoing(t) && t.status === "Pending").length;
    const activeCount = demands.filter((d) => bucketOf(d.status) === "active").length;
    const deliveredCount = demands.filter((d) => d.status === "Delivered").length;
    const plantPt = stp ? toPoint(stp.latitude, stp.longitude) : null;
    const focusedOrder = focus?.kind === "order" ? demands.find((d) => d.request_id === focus.id) ?? null : null;
    const focusedTransfer = focus?.kind === "transfer" ? transfers.find((t) => t.transfer_id === focus.id) ?? null : null;
    // The other end of the transfer: the destination for requests we received, the source for ones we made.
    const destStp = focusedTransfer
        ? isOutgoing(focusedTransfer)
            ? ov.data?.stps.find((s) => s.stp_id === focusedTransfer.source_stp_id || s.stp_name === focusedTransfer.source_stp_name)
            : ov.data?.stps.find((s) => s.stp_id === focusedTransfer.destination_stp_id || s.stp_name === focusedTransfer.destination_stp_name)
        : null;
    const focusPt = focusedOrder ? toPoint(focusedOrder.delivery_lat, focusedOrder.delivery_lon) : destStp ? toPoint(destStp.latitude, destStp.longitude) : null;
    const { route, loading: routing } = useRoute(plantPt, focusPt);
    function view(next) {
        setFocus(next);
        if (phone)
            setSheet("peek");
        else
            mapRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    }
    async function act(kind, id, action) {
        setBusy(`${id}:${action}`);
        try {
            if (kind === "order")
                await postForm("/handle_request", { request_id: id, action });
            else
                await postForm("/handle_transfer_request", { transfer_id: id, action });
            toast(`${kind === "order" ? "Order" : "Transfer"} ${id} ${action === "accept" ? "accepted" : "rejected"}.`, "success");
            ov.reload();
        }
        catch (e) {
            toast(e instanceof Error ? e.message : "Action failed", "danger");
        }
        finally {
            setBusy(null);
        }
    }
    const availKld = (Number(stp?.available_capacity_mld) || 0) * 1000;
    const totalKld = (Number(stp?.total_capacity_mld) || 0) * 1000;
    const usedPct = totalKld > 0 ? Math.min(100, Math.max(0, ((totalKld - availKld) / totalKld) * 100)) : 0;
    const mapped = demands.map((d) => ({ d, pt: toPoint(d.delivery_lat, d.delivery_lon) })).filter((x) => x.pt);
    const fit = useMemo(() => {
        if (route)
            return route.coords;
        const pts = [plantPt, ...mapped.filter((x) => bucketOf(x.d.status) !== "completed").map((x) => x.pt)].filter(Boolean);
        return pts.length ? pts : null;
    }, [route, plantPt?.[0], mapped.length]); // eslint-disable-line react-hooks/exhaustive-deps
    const selector = !ov.data?.bound_stp_id && (ov.data?.stps?.length ?? 0) > 0 && (_jsxs("select", { className: "select plant-select", value: stp?.stp_id ?? "", onChange: (e) => {
            const p = new URLSearchParams(params);
            if (e.target.value)
                p.set("stp_id", e.target.value);
            else
                p.delete("stp_id");
            setFocus(null);
            setParams(p);
        }, "aria-label": "Plant", children: [_jsx("option", { value: "", children: "Select a plant\u2026" }), ov.data.stps.map((s) => _jsx("option", { value: s.stp_id, children: s.stp_name }, s.stp_id))] }));
    const panel = (focusedOrder || focusedTransfer) && (_jsxs("aside", { className: "map-panel", "aria-live": "polite", children: [_jsxs("header", { className: "row-between", children: [_jsxs("div", { className: "row", style: { gap: 8 }, children: [_jsx("strong", { className: "num", children: focusedOrder?.request_id ?? focusedTransfer?.transfer_id }), _jsx(StatusBadge, { status: focusedOrder?.status ?? focusedTransfer?.status })] }), _jsx("button", { type: "button", className: "btn btn-ghost btn-sm btn-icon", onClick: () => setFocus(null), "aria-label": "Close details", children: _jsx(X, { size: 15 }) })] }), _jsx("p", { className: "panel-dest", children: focusedOrder
                    ? focusedOrder.site_name
                    : isOutgoing(focusedTransfer)
                        ? `From ${focusedTransfer.source_stp_name} (your request)`
                        : `${focusedTransfer.destination_stp_name} (plant transfer)` }), _jsxs("dl", { className: "panel-figs", children: [_jsxs("div", { children: [_jsxs("dt", { children: [_jsx(Navigation, { size: 13 }), " Route"] }), _jsx("dd", { className: "num", children: route ? `${num(route.km, 1)} km` : routing ? "…" : focusPt ? "—" : "No location" })] }), _jsxs("div", { children: [_jsxs("dt", { children: [_jsx(Timer, { size: 13 }), " Travel"] }), _jsx("dd", { className: "num", children: route ? `${Math.round(route.mins)} min` : "—" })] }), _jsxs("div", { children: [_jsxs("dt", { children: [_jsx(Droplets, { size: 13 }), " Quantity"] }), _jsxs("dd", { className: "num", children: [num(focusedOrder?.quantity ?? focusedTransfer?.quantity_kld), " KLD"] })] })] }), _jsxs("div", { className: "panel-meta", children: [_jsxs("span", { children: [focusedOrder?.quality_required || focusedTransfer?.quality || "Any", " grade"] }), _jsx("span", { children: when(focusedOrder?.created_at ?? focusedTransfer?.requested_at) }), focusedOrder?.payment_status && _jsx("span", { children: paymentLabel(focusedOrder.payment_status) })] }), focusedOrder?.buyer_name && (_jsxs("div", { className: "req-buyer", children: [focusedOrder.buyer_name, focusedOrder.buyer_phone && _jsxs("a", { href: `tel:${focusedOrder.buyer_phone}`, children: [_jsx(Phone, { size: 13 }), " ", focusedOrder.buyer_phone] })] })), focusedTransfer?.assigned_operator_name && _jsxs("div", { className: "req-buyer", children: ["Tanker: ", focusedTransfer.assigned_operator_name] }), (focusedOrder?.status ?? focusedTransfer?.status) === "Pending" && !(focusedTransfer && isOutgoing(focusedTransfer)) && (_jsxs("div", { className: "panel-actions", children: [_jsxs("button", { className: "btn btn-sm btn-secondary", disabled: !!busy, onClick: () => focusedOrder ? act("order", focusedOrder.request_id, "reject") : act("transfer", focusedTransfer.transfer_id, "reject"), children: [_jsx(X, {}), " Reject"] }), _jsxs("button", { className: "btn btn-sm btn-primary", disabled: !!busy, onClick: () => focusedOrder ? act("order", focusedOrder.request_id, "accept") : act("transfer", focusedTransfer.transfer_id, "accept"), children: [_jsx(Check, {}), " Accept"] })] }))] }));
    return (_jsxs(AppShell, { mapFirst: !(!ov.loading && !stp), nav: roleNav.stp, title: stp ? stp.stp_name : "Plant overview", subtitle: stp ? `${stp.stp_id} · ${stp.quality_grade || "General"} grade${stp.technology && stp.technology !== "Not Specified" ? ` · ${stp.technology}` : ""}` : "Capacity, orders and quality for your plant", actions: _jsxs(_Fragment, { children: [selector, ov.data?.bound_stp_id && _jsx(OcemsAlertsButton, { alerts: ocemsAlerts }), _jsx("button", { type: "button", className: "btn btn-ghost btn-icon", onClick: ov.reload, "aria-label": "Refresh", title: "Refresh", children: ov.loading ? _jsx(Spinner, {}) : _jsx(RefreshCw, {}) }), _jsx(UserMenu, {})] }), children: [_jsxs("main", { className: "page supply", children: [ov.error && _jsx(Notice, { tone: "danger", children: ov.error }), !ov.loading && !stp ? (_jsx("div", { className: "card", children: _jsx(Empty, { icon: Factory, title: "Choose your plant", children: "Select the treatment plant you operate from the menu at the top to see its orders and capacity." }) })) : (_jsxs(_Fragment, { children: [_jsxs("section", { className: "card hero-map-card", ref: mapRef, "aria-label": "Delivery map", children: [_jsxs(MapFrame, { className: "hero-map", center: plantPt ?? undefined, zoom: 12, scrollZoom: true, children: [_jsx(FitBounds, { padRight: focus && !phone ? 352 : 0, padTop: phone ? 80 : 0, padBottom: phone ? SHEET_PEEK : 0, bounds: fit, fitKey: `${stp?.stp_id}|${focus?.id ?? ""}|${route ? 1 : 0}|${mapped.length}` }), route && _jsx(Polyline, { positions: route.coords, pathOptions: { color: "#ffffff", weight: 9, opacity: 0.9 } }), route && _jsx(Polyline, { positions: route.coords, pathOptions: { color: "#1463d6", weight: 5 } }), mapped.map(({ d, pt }) => {
                                                const b = bucketOf(d.status);
                                                const on = focusedOrder?.request_id === d.request_id;
                                                if (b === "completed" && !on)
                                                    return null;
                                                return (_jsx(Marker, { position: pt, icon: on ? pinIcon("drop", "brand") : dotIcon(BUCKET_COLOR[b]), zIndexOffset: on ? 800 : 0, eventHandlers: { click: () => setFocus({ kind: "order", id: d.request_id }) }, children: _jsxs(Popup, { children: [_jsx("strong", { children: d.request_id }), _jsx("br", {}), num(d.quantity), " KLD \u00B7 ", d.status] }) }, d.request_id));
                                            }), destStp && focusPt && _jsx(Marker, { position: focusPt, icon: pinIcon("plant", "ink"), zIndexOffset: 800 }), plantPt && _jsx(Marker, { position: plantPt, icon: pinIcon("plant", "success"), zIndexOffset: 900, children: _jsxs(Popup, { children: [_jsx("strong", { children: stp?.stp_name }), _jsx("br", {}), "Your plant"] }) })] }), _jsxs("div", { className: "map-chip", children: [_jsx("span", { className: "live-dot" }), " ", stp?.stp_name ?? "Plant", _jsxs("span", { className: "muted num", children: ["\u00B7 ", num(availKld), " KLD free"] })] }), _jsxs("div", { className: "map-overlay", children: [_jsxs("span", { children: [_jsx("span", { className: "legend-dot", style: { background: "var(--success)" } }), "Your plant"] }), _jsxs("span", { children: [_jsx("span", { className: "legend-dot", style: { background: BUCKET_COLOR.pending } }), "Pending"] }), _jsxs("span", { children: [_jsx("span", { className: "legend-dot", style: { background: BUCKET_COLOR.active } }), "In delivery"] })] }), !phone && panel] }), _jsxs(MapSheet, { peek: SHEET_PEEK, label: "Plant orders and capacity", children: [phone && panel, _jsxs("section", { className: "grid grid-4 mt-16 stat-strip supply-stats", children: [_jsx(Stat, { icon: Droplets, label: "Available today", value: ov.data ? num(availKld) : "—", unit: "KLD", hint: totalKld ? _jsx(Meter, { pct: usedPct, label: `${Math.round(usedPct)}% of ${num(totalKld)} KLD allocated` }) : "Capacity not set" }), _jsx(Stat, { icon: Inbox, label: "Pending requests", value: ov.data ? pendingCount : "—", hint: "Orders and transfers to review" }), _jsx(Stat, { icon: ClipboardList, label: "In delivery", value: ov.data ? activeCount : "—", hint: `${deliveredCount} delivered so far` }), _jsx(Stat, { icon: TrendingUp, label: "Forecast tomorrow", value: ov.data?.prediction != null ? num(ov.data.prediction) : "—", unit: ov.data?.prediction != null ? "KLD" : undefined, hint: ov.data?.prediction != null ? "Predicted demand" : "Not enough history yet" })] }), _jsxs("div", { className: "split mt-16", children: [_jsxs("div", { className: "stack", children: [_jsxs("section", { className: "card", children: [_jsxs("header", { className: "card-head wrap", children: [_jsxs("div", { children: [_jsx("h2", { children: "Orders" }), _jsx("p", { children: "Requests from demand sites for your plant" })] }), _jsx(Segmented, { label: "Filter orders", value: filter, onChange: setFilter, options: filterOptions(demands, (d) => d.status) })] }), ov.loading && !ov.data ? _jsx(SkeletonRows, { rows: 3 }) : visible.length ? (_jsx("ul", { className: "list", children: visible.map((d) => (_jsxs("li", { className: "list-row req", "data-selected": focusedOrder?.request_id === d.request_id, children: [_jsxs("div", { className: "req-main", children: [_jsxs("div", { className: "row wrap", style: { gap: 8 }, children: [_jsx("strong", { className: "num", children: d.request_id }), _jsx(StatusBadge, { status: d.status }), d.payment_status && _jsx("span", { className: "muted req-meta", children: paymentLabel(d.payment_status) })] }), _jsx("p", { className: "req-site", children: d.site_name }), _jsxs("div", { className: "req-facts", children: [_jsxs("span", { className: "num", children: [_jsx("b", { children: num(d.quantity) }), " KLD"] }), _jsxs("span", { children: [d.quality_required || "Any", " grade"] }), d.distance_km && _jsxs("span", { className: "num", children: [num(d.distance_km, 1), " km"] }), _jsx("span", { children: when(d.created_at) })] }), _jsxs("div", { className: "req-buyer", children: [d.buyer_name, d.buyer_phone && _jsxs("a", { href: `tel:${d.buyer_phone}`, children: [_jsx(Phone, { size: 13 }), " ", d.buyer_phone] }), d.assigned_operator_name && _jsxs("span", { className: "muted", children: ["\u00B7 Tanker: ", d.assigned_operator_name] })] })] }), _jsxs("div", { className: "req-actions", children: [_jsxs("button", { className: "btn btn-sm btn-ghost", onClick: () => view({ kind: "order", id: d.request_id }), children: [_jsx(MapPinned, {}), " View info"] }), d.status === "Pending" && (_jsxs(_Fragment, { children: [_jsxs("button", { className: "btn btn-sm btn-secondary", disabled: !!busy, onClick: () => act("order", d.request_id, "reject"), children: [busy === `${d.request_id}:reject` ? _jsx(Spinner, {}) : _jsx(X, {}), " Reject"] }), _jsxs("button", { className: "btn btn-sm btn-primary", disabled: !!busy, onClick: () => act("order", d.request_id, "accept"), children: [busy === `${d.request_id}:accept` ? _jsx(Spinner, {}) : _jsx(Check, {}), " Accept"] })] }))] })] }, d.request_id))) })) : (_jsx(Empty, { icon: Inbox, title: filter === "pending" ? "No pending orders" : "Nothing here", children: filter === "pending" ? "New requests from demand sites will appear here." : "No orders in this state." }))] }), _jsxs("section", { className: "card", children: [_jsxs("header", { className: "card-head", children: [_jsxs("div", { children: [_jsx("h2", { children: "Plant-to-plant transfers" }), _jsx("p", { children: "Requests from other plants, and water you've requested" })] }), _jsxs("button", { className: "btn btn-sm btn-secondary", onClick: () => setRequestOpen(true), disabled: !stp, children: [_jsx(Plus, {}), " Request water"] })] }), transfers.length ? (_jsx("ul", { className: "list", children: transfers.map((t) => (_jsxs("li", { className: "list-row req", "data-selected": focusedTransfer?.transfer_id === t.transfer_id, children: [_jsxs("div", { className: "req-main", children: [_jsxs("div", { className: "row wrap", style: { gap: 8 }, children: [_jsx("strong", { className: "num", children: t.transfer_id }), _jsx(StatusBadge, { status: t.status })] }), _jsx("p", { className: "req-site row", style: { gap: 6 }, children: isOutgoing(t) ? (_jsxs(_Fragment, { children: [_jsx("span", { className: "muted", children: "You requested from" }), " ", t.source_stp_name] })) : (_jsxs(_Fragment, { children: [t.destination_stp_name, " ", _jsx(ArrowLeftRight, { size: 13, className: "muted" }), " ", _jsx("span", { className: "muted", children: "your plant" })] })) }), _jsxs("div", { className: "req-facts", children: [_jsxs("span", { className: "num", children: [_jsx("b", { children: num(t.quantity_kld) }), " KLD"] }), _jsxs("span", { children: [t.quality, " grade"] }), t.distance_km && _jsxs("span", { className: "num", children: [num(t.distance_km, 1), " km"] }), _jsx("span", { children: when(t.requested_at) }), t.assigned_operator_name && _jsxs("span", { children: ["Tanker: ", t.assigned_operator_name] })] }), _jsx(TransferProgress, { t: t })] }), _jsxs("div", { className: "req-actions", children: [_jsxs("button", { className: "btn btn-sm btn-ghost", onClick: () => view({ kind: "transfer", id: t.transfer_id }), children: [_jsx(MapPinned, {}), " View info"] }), t.status === "Pending" && !isOutgoing(t) && (_jsxs(_Fragment, { children: [_jsxs("button", { className: "btn btn-sm btn-secondary", disabled: !!busy, onClick: () => act("transfer", t.transfer_id, "reject"), children: [busy === `${t.transfer_id}:reject` ? _jsx(Spinner, {}) : _jsx(X, {}), " Reject"] }), _jsxs("button", { className: "btn btn-sm btn-primary", disabled: !!busy, onClick: () => act("transfer", t.transfer_id, "accept"), children: [busy === `${t.transfer_id}:accept` ? _jsx(Spinner, {}) : _jsx(Check, {}), " Accept"] })] }))] })] }, t.transfer_id))) })) : (_jsx(Empty, { icon: ArrowLeftRight, title: "No transfer requests", children: "Requests from other plants, and water you request from them, show up here." }))] })] }), _jsxs("aside", { className: "stack", children: [_jsxs("section", { className: "card", children: [_jsxs("header", { className: "card-head", children: [_jsxs("div", { children: [_jsx("h2", { children: "7-day demand forecast" }), _jsx("p", { children: "Model prediction for this plant" })] }), _jsx(CalendarClock, { size: 16, className: "muted" })] }), _jsx("div", { className: "card-body", children: ov.data?.weekly_forecast?.length ? _jsx(ForecastChart, { values: ov.data.weekly_forecast }) : (_jsx("p", { className: "muted", style: { fontSize: 13.5 }, children: "No forecast available for this plant yet." })) })] }), _jsxs("section", { className: "card", children: [_jsxs("header", { className: "card-head", children: [_jsxs("div", { children: [_jsx("h2", { children: "Water quality" }), _jsx("p", { children: "Latest OCEMS readings" })] }), _jsxs("a", { href: "/supply_ocems", className: "btn btn-sm btn-ghost", children: ["Details ", _jsx(ArrowRight, {})] })] }), _jsxs("div", { className: "card-body stack", style: { gap: 14 }, children: [ov.data?.bound_stp_id === stp?.stp_id && _jsx(OcemsAlertBanner, { alerts: ocemsAlerts }), _jsx(OcemsGrid, { reading: ocems.data, loading: ocems.loading }), !ocems.loading && !ocems.data?.available && (_jsxs("div", { className: "upload-row", children: [_jsx("span", { className: "muted", children: "No live feed connected" }), _jsxs("a", { className: "btn btn-sm btn-secondary", href: "/profile", children: [_jsx(Wifi, {}), " Connect feed"] })] }))] })] }), _jsx(PricingCard, { pricing: ov.data?.pricing ?? null, onEdit: () => setPricingOpen(true) })] })] })] })] }))] }), pricingOpen && stp && ov.data?.pricing && (_jsx(PricingDialog, { stpId: stp.stp_id, pricing: ov.data.pricing, onClose: () => setPricingOpen(false), onSaved: () => { setPricingOpen(false); ov.reload(); } })), requestOpen && stp && (_jsx(RequestDialog, { me: stp, stps: ov.data?.stps ?? [], onClose: () => setRequestOpen(false), onSaved: () => { setRequestOpen(false); ov.reload(); } })), _jsx(ChatWidget, { role: "stp" })] }));
}
function Meter({ pct, label }) {
    return (_jsxs("span", { className: "meter-wrap", children: [_jsx("span", { className: "meter", "aria-hidden": "true", children: _jsx("span", { style: { width: `${pct}%` } }) }), label] }));
}
function PricingCard({ pricing, onEdit }) {
    const base = Number(pricing?.base_price_per_kld) || 0;
    const peak = Number(pricing?.peak_incentive) || 0;
    const off = Number(pricing?.off_peak_incentive) || 0;
    return (_jsxs("section", { className: "card", children: [_jsxs("header", { className: "card-head", children: [_jsxs("div", { children: [_jsx("h2", { children: "Pricing" }), _jsx("p", { children: "Per KLD, by delivery window" })] }), _jsxs("button", { className: "btn btn-sm btn-ghost", onClick: onEdit, disabled: !pricing, children: [_jsx(Pencil, {}), " Edit"] })] }), pricing ? (_jsxs("div", { className: "card-body", children: [_jsxs("div", { className: "price-main", children: [_jsxs("span", { className: "num", children: ["\u20B9", num(base)] }), _jsx("small", { children: "base / KLD" })] }), _jsxs("dl", { className: "price-rows", children: [_jsxs("div", { children: [_jsxs("dt", { children: ["Peak ", _jsxs("span", { className: "muted", children: [pricing.peak_start, "\u2013", pricing.peak_end] })] }), _jsxs("dd", { className: "num", children: ["\u20B9", num(base + peak)] })] }), _jsxs("div", { children: [_jsxs("dt", { children: ["Off-peak ", _jsxs("span", { className: "muted", children: [pricing.off_peak_start, "\u2013", pricing.off_peak_end] })] }), _jsxs("dd", { className: "num", children: ["\u20B9", num(Math.max(0, base - off))] })] }), _jsxs("div", { children: [_jsx("dt", { children: "Sustainability credit" }), _jsxs("dd", { className: "num", children: ["\u20B9", num(pricing.sustainability_credit)] })] }), _jsxs("div", { children: [_jsx("dt", { children: "Reliability bonus" }), _jsxs("dd", { className: "num", children: ["\u20B9", num(pricing.reliability_bonus)] })] })] })] })) : (_jsx(Empty, { icon: Gauge, title: "No pricing set" }))] }));
}
function PricingDialog({ stpId, pricing, onClose, onSaved }) {
    const toast = useToast();
    const [f, setF] = useState(() => ({ ...pricing, stp_id: stpId }));
    const [saving, setSaving] = useState(false);
    const set = (k) => (e) => setF((x) => ({ ...x, [k]: e.target.value }));
    async function save(e) {
        e.preventDefault();
        setSaving(true);
        try {
            await postJSON("/api/update_pricing", f);
            toast("Pricing updated.", "success");
            onSaved();
        }
        catch (err) {
            toast(err instanceof Error ? err.message : "Could not save pricing", "danger");
            setSaving(false);
        }
    }
    const money = (k, label) => (_jsxs("label", { className: "field", children: [_jsx("span", { className: "field-label", children: label }), _jsxs("div", { className: "input-prefix", children: [_jsx("span", { children: "\u20B9" }), _jsx("input", { className: "input num", inputMode: "decimal", required: true, value: String(f[k] ?? ""), onChange: set(k) })] })] }));
    const time = (k, label) => (_jsxs("label", { className: "field", children: [_jsx("span", { className: "field-label", children: label }), _jsx("input", { className: "input", value: String(f[k] ?? ""), onChange: set(k), placeholder: "06:00 AM" })] }));
    return (_jsx(Dialog, { title: "Edit pricing", onClose: onClose, children: _jsxs("form", { onSubmit: save, className: "stack", children: [_jsxs("div", { className: "grid grid-2", children: [money("base_price_per_kld", "Base price / KLD"), money("peak_incentive", "Peak surcharge")] }), _jsxs("div", { className: "grid grid-2", children: [time("peak_start", "Peak starts"), time("peak_end", "Peak ends")] }), _jsxs("div", { className: "grid grid-2", children: [money("off_peak_incentive", "Off-peak discount"), _jsx("span", {})] }), _jsxs("div", { className: "grid grid-2", children: [time("off_peak_start", "Off-peak starts"), time("off_peak_end", "Off-peak ends")] }), _jsxs("div", { className: "grid grid-2", children: [money("sustainability_credit", "Sustainability credit"), money("reliability_bonus", "Reliability bonus")] }), _jsxs("div", { className: "dialog-actions", children: [_jsx("button", { type: "button", className: "btn btn-secondary", onClick: onClose, children: "Cancel" }), _jsxs("button", { className: "btn btn-primary", disabled: saving, children: [saving && _jsx(Spinner, {}), " Save pricing"] })] })] }) }));
}
function RequestDialog({ me, stps, onClose, onSaved }) {
    const toast = useToast();
    const sources = stps.filter((s) => s.stp_id !== me.stp_id);
    const [source, setSource] = useState("");
    const [qty, setQty] = useState("");
    const [quality, setQuality] = useState("");
    const [saving, setSaving] = useState(false);
    const src = sources.find((s) => s.stp_id === source);
    const srcAvail = src ? (Number(src.available_capacity_mld) || 0) * 1000 : null;
    const qtyN = Number(qty);
    const overCap = srcAvail !== null && qtyN > srcAvail;
    async function save(e) {
        e.preventDefault();
        setSaving(true);
        try {
            await postJSON("/request-water/create", {
                source_stp_id: source, destination_stp_id: me.stp_id, quantity_kld: qtyN, quality, water_type: "Treated Water",
            });
            toast("Transfer requested. The source plant will be notified.", "success");
            onSaved();
        }
        catch (err) {
            toast(err instanceof Error ? err.message : "Could not create the request", "danger");
            setSaving(false);
        }
    }
    return (_jsx(Dialog, { title: "Request water from another plant", onClose: onClose, children: _jsxs("form", { onSubmit: save, className: "stack", children: [_jsxs("label", { className: "field", children: [_jsx("span", { className: "field-label", children: "Source plant" }), _jsxs("select", { className: "select", required: true, value: source, onChange: (e) => setSource(e.target.value), children: [_jsx("option", { value: "", children: "Choose a plant\u2026" }), sources.map((s) => (_jsxs("option", { value: s.stp_id, children: [s.stp_name, " \u2014 ", num((Number(s.available_capacity_mld) || 0) * 1000), " KLD free"] }, s.stp_id)))] }), src && _jsxs("span", { className: "field-hint", children: [src.quality_grade || "General", " grade \u00B7 ", num(srcAvail), " KLD available today"] })] }), _jsxs("div", { className: "grid grid-2", children: [_jsxs("label", { className: "field", children: [_jsx("span", { className: "field-label", children: "Quantity" }), _jsxs("div", { className: "input-suffix", children: [_jsx("input", { className: "input num", inputMode: "decimal", required: true, value: qty, onChange: (e) => setQty(e.target.value.replace(/[^\d.]/g, "")), "aria-invalid": overCap }), _jsx("span", { children: "KLD" })] }), overCap && _jsx("span", { className: "field-error", children: "Exceeds what this plant has available." })] }), _jsxs("label", { className: "field", children: [_jsx("span", { className: "field-label", children: "Quality grade" }), _jsxs("select", { className: "select", required: true, value: quality, onChange: (e) => setQuality(e.target.value), children: [_jsx("option", { value: "", children: "Choose\u2026" }), GRADES.map((q) => _jsx("option", { children: q }, q))] })] })] }), _jsxs("div", { className: "dialog-actions", children: [_jsx("button", { type: "button", className: "btn btn-secondary", onClick: onClose, children: "Cancel" }), _jsxs("button", { className: "btn btn-primary", disabled: saving || !source || !qtyN || !quality || overCap, children: [saving && _jsx(Spinner, {}), " Send request"] })] })] }) }));
}
/** Same keys as INCIDENT_REASONS in app.py. */
const INCIDENT_LABELS = {
    accident: "Road accident", breakdown: "Vehicle breakdown", road_blocked: "Road blocked or closed",
    weather: "Flooding or severe weather", spill: "Water spilled or contaminated", other: "Other unforeseen event",
};
const clockTime = (v) => {
    const d = new Date(String(v ?? "").replace(" ", "T"));
    return v && !Number.isNaN(d.getTime()) ? d.toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit", hour12: true }) : "";
};
/** Timestamps, expected arrival and failure details for one transfer. */
function TransferProgress({ t }) {
    const s = String(t.status ?? "").toLowerCase();
    if (s === "delivery failed") {
        const reason = INCIDENT_LABELS[t.failure_reason ?? ""] ?? t.failure_reason;
        return (_jsxs(Notice, { tone: "danger", children: [_jsxs("strong", { children: ["Delivery failed", reason ? `: ${reason}` : ""] }), " \u00B7 reported by the tanker ", when(t.failed_at), ".", t.failure_note && _jsxs(_Fragment, { children: [" \u201C", t.failure_note, "\u201D"] }), _jsx("br", {}), t.capacity_returned === "True"
                    ? `The ${num(t.quantity_kld)} KLD reserved at ${isOutgoing(t) ? t.source_stp_name : "your plant"} went back to its free capacity. Request the water again if you still need it.`
                    : "No charge applies to plant transfers."] }));
    }
    const eta = s === "out for delivery" ? t.eta_at : "";
    const etaMs = eta ? new Date(String(eta).replace(" ", "T")).getTime() - Date.now() : NaN;
    const steps = [
        t.accepted_at && `Accepted ${when(t.accepted_at)}`,
        t.assigned_at && `On the way ${when(t.assigned_at)}`,
        t.delivered_at && `Delivered ${when(t.delivered_at)}`,
    ].filter(Boolean);
    if (!steps.length && !eta)
        return null;
    return (_jsxs("div", { className: "transfer-progress", children: [steps.length > 0 && _jsx("span", { className: "muted", children: steps.join(" · ") }), eta && clockTime(eta) && (_jsxs("span", { className: "transfer-eta", children: [_jsx(Clock, { size: 13 }), etaMs > 0
                        ? _jsxs(_Fragment, { children: ["Arriving at ", isOutgoing(t) ? "your plant" : t.destination_stp_name, " around ", _jsx("b", { children: clockTime(eta) }), " \u00B7 in about ", Math.round(etaMs / 60000), " min"] })
                        : _jsxs(_Fragment, { children: ["Expected by ", _jsx("b", { children: clockTime(eta) }), " \u00B7 running a little late"] })] }))] }));
}
