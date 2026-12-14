import { jsx as _jsx, jsxs as _jsxs, Fragment as _Fragment } from "react/jsx-runtime";
import { useEffect, useMemo, useState } from "react";
import { Marker, Polyline, Popup } from "react-leaflet";
import { ClipboardList, Clock, Droplets, FileText, MapPinned, Phone, RefreshCw, RotateCcw, Search, Truck, X, CircleCheck, } from "lucide-react";
import { AppShell } from "../components/AppShell";
import { roleNav } from "../components/nav";
import { UserMenu } from "../components/UserMenu";
import { FitBounds, InvalidateOnResize, MapFrame, pinIcon } from "../components/map";
import { Dialog } from "../components/Dialog";
import { Badge, Empty, Notice, Segmented, SkeletonRows, Spinner, Stat, StatusBadge } from "../components/ui";
import { ApiError, getJSON } from "../lib/api";
import { useSession } from "../lib/session";
import { useToast } from "../lib/toast";
import { useAsync } from "../lib/useAsync";
import { num, when } from "../lib/format";
import { applyFilter, bucketOf, filterOptions } from "../lib/orders";
import { toPoint, useRoute } from "../lib/route";
import "./orders.css";
const POLL_MS = 10000;
const GPS_MS = 5000;
const STEPS = ["Order placed", "Plant accepted", "Out for delivery", "Delivered"];
const norm = (s) => String(s ?? "").trim().toLowerCase().replace(/_/g, " ");
function stepOf(status) {
    const s = norm(status);
    if (s === "rejected")
        return -1;
    if (s === "delivery failed")
        return -3;
    if (["expired", "cancelled", "canceled", "failed"].includes(s))
        return -2;
    if (s === "accepted")
        return 1;
    if (s === "out for delivery")
        return 2;
    if (s === "delivered")
        return 3;
    return 0;
}
const rupees = (v) => {
    const n = Number(v);
    return v && Number.isFinite(n) ? `₹${n.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}` : "—";
};
/** "14:05" for today, "19 Nov, 14:05" otherwise. */
function stamp(v) {
    if (!v)
        return "";
    const d = new Date(String(v).replace(" ", "T"));
    if (Number.isNaN(d.getTime()))
        return "";
    const t = d.toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit", hour12: false });
    return d.toDateString() === new Date().toDateString() ? t : when(v);
}
function clock(d) {
    return d.toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit", hour12: true });
}
const parse = (v) => {
    const d = new Date(String(v ?? "").replace(" ", "T"));
    return v && !Number.isNaN(d.getTime()) ? d : null;
};
/** Re-render every 30 s so "arrives in" counts down between polls. */
function useNow(ms = 30000) {
    const [now, setNow] = useState(() => Date.now());
    useEffect(() => {
        const t = window.setInterval(() => setNow(Date.now()), ms);
        return () => window.clearInterval(t);
    }, [ms]);
    return now;
}
function EtaBanner({ o }) {
    const now = useNow();
    const eta = parse(o.eta_at);
    const left = eta ? Math.round((eta.getTime() - now) / 60000) : null;
    return (_jsxs("div", { className: "order-eta", role: "status", children: [_jsx(Clock, { size: 18 }), _jsxs("div", { children: [eta ? (left > 0 ? _jsxs("strong", { children: ["Arriving around ", clock(eta), " ", _jsxs("span", { className: "muted", children: ["\u00B7 in about ", left, " min"] })] })
                        : _jsxs("strong", { children: ["Expected by ", clock(eta), " ", _jsx("span", { className: "muted", children: "\u00B7 running a little late" })] })) : _jsx("strong", { children: "On the way" }), _jsxs("span", { className: "muted", children: ["Left the plant ", stamp(o.pickup_at) || "recently", o.assigned_operator_name ? ` with ${o.assigned_operator_name}` : "", ". Open Track for the live position."] })] })] }));
}
function FailedNotice({ o, isPlant }) {
    const refund = norm(o.refund_status);
    const amount = rupees(o.refund_amount);
    return (_jsxs(Notice, { tone: "danger", children: [_jsxs("strong", { children: ["Delivery failed", o.failure_reason ? `: ${o.failure_reason}` : ""] }), " ", "\u00B7 reported by the tanker ", stamp(o.failed_at), ".", o.failure_note && _jsxs(_Fragment, { children: [" \u201C", o.failure_note, "\u201D"] }), _jsx("br", {}), refund === "refunded" ? `${amount} has been refunded to the original payment method${o.refund_resolved_at ? ` (${stamp(o.refund_resolved_at)})` : ""}.`
                : refund === "refund pending" ? (isPlant ? `The buyer gets a full refund of ${amount}.` : `You get a full refund of ${amount} to your original payment method, usually within 5–7 working days.`)
                    : "Nothing was charged for this order.", !isPlant && " Use Reorder to send water again."] }));
}
function payment(p, refund) {
    const r = norm(refund);
    if (r === "refunded")
        return _jsx(Badge, { tone: "success", children: "Refunded" });
    if (r === "refund pending")
        return _jsx(Badge, { tone: "warning", children: "Refund pending" });
    if (r === "not charged")
        return _jsx(Badge, { tone: "neutral", children: "Not charged" });
    const s = norm(p);
    if (s === "paid")
        return _jsx(Badge, { tone: "neutral", children: "Marked paid (demo)" });
    if (s.includes("bank"))
        return _jsx(Badge, { tone: "info", children: "Bank transfer" });
    if (s.includes("cash") || s.includes("cod"))
        return _jsx(Badge, { tone: "info", children: "Pay on delivery" });
    return _jsx(Badge, { tone: "warning", children: "Not chosen" });
}
export default function Orders() {
    const user = useSession();
    const isPlant = window.location.pathname.startsWith("/stp_track");
    const params = new URLSearchParams(window.location.search);
    const stpId = params.get("stp_id") ?? "";
    const endpoint = isPlant ? `/api/stp_orders${stpId ? `?stp_id=${encodeURIComponent(stpId)}` : ""}` : "/api/my_orders";
    const load = (s) => getJSON(endpoint, s).then((d) => (Array.isArray(d) ? d : d.orders ?? []));
    const r = useAsync(load);
    const [updated, setUpdated] = useState(null);
    const [filter, setFilter] = useState("all");
    const [query, setQuery] = useState("");
    const [open, setOpen] = useState(params.get("order_id"));
    // Quiet refresh: keep the list (and any open map) in place while new data arrives.
    useEffect(() => { if (r.data)
        setUpdated(new Date()); }, [r.data]);
    useEffect(() => {
        const t = window.setInterval(() => {
            if (document.hidden)
                return;
            load().then((d) => r.setData(d)).catch(() => { });
        }, POLL_MS);
        return () => window.clearInterval(t);
    }, [endpoint]); // eslint-disable-line react-hooks/exhaustive-deps
    // A 403 means the wrong role's page; send people to their own.
    useEffect(() => {
        if (r.error && user?.logged_in) {
            if (isPlant && user.role !== "stp")
                window.location.replace("/track");
        }
    }, [r.error, user]); // eslint-disable-line react-hooks/exhaustive-deps
    const orders = r.data ?? [];
    const delivered = orders.filter((o) => norm(o.status) === "delivered");
    const kld = delivered.reduce((a, o) => a + (Number(o.quantity_kld) || 0), 0);
    const active = orders.filter((o) => bucketOf(o.status) === "active").length;
    const pending = orders.filter((o) => bucketOf(o.status) === "pending").length;
    const q = query.trim().toLowerCase();
    const visible = applyFilter(orders, filter, (o) => o.status).filter((o) => !q || [o.order_id, o.stp_name, o.location, o.buyer_name].some((f) => String(f ?? "").toLowerCase().includes(q)));
    const nav = roleNav[isPlant ? "stp" : "demand"];
    return (_jsx(AppShell, { nav: nav, title: isPlant ? "Order tracking" : "My orders", subtitle: isPlant ? "Orders for your plant and the tankers delivering them" : "Track your water deliveries and order summaries", actions: _jsxs(_Fragment, { children: [_jsx("button", { type: "button", className: "btn btn-ghost btn-icon", onClick: r.reload, "aria-label": "Refresh", title: "Refresh", children: r.loading ? _jsx(Spinner, {}) : _jsx(RefreshCw, {}) }), _jsx(UserMenu, {})] }), children: _jsxs("main", { className: "page orders-page", children: [r.error && _jsx(Notice, { tone: "danger", children: r.error }), _jsxs("section", { className: "grid grid-4 stat-strip", children: [_jsx(Stat, { icon: ClipboardList, label: isPlant ? "Orders" : "Orders placed", value: r.data ? orders.length : "—", hint: `${pending} awaiting acceptance` }), _jsx(Stat, { icon: Truck, label: "In progress", value: r.data ? active : "—", hint: "Accepted or on the way" }), _jsx(Stat, { icon: CircleCheck, label: "Delivered", value: r.data ? delivered.length : "—", hint: "Completed orders" }), _jsx(Stat, { icon: Droplets, label: isPlant ? "Water supplied" : "Water received", value: r.data ? num(kld) : "—", unit: "KLD", hint: "Across delivered orders" })] }), _jsxs("section", { className: "card mt-16", children: [_jsxs("header", { className: "card-head wrap", children: [_jsxs("div", { children: [_jsx("h2", { children: "Orders" }), _jsx("p", { children: updated ? `Updated ${updated.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })} · refreshes automatically` : "Newest first" })] }), _jsxs("div", { className: "row wrap orders-tools", children: [_jsxs("div", { className: "input-group orders-search", children: [_jsx(Search, { size: 15 }), _jsx("input", { className: "input", value: query, onChange: (e) => setQuery(e.target.value), placeholder: isPlant ? "Search order, buyer or place" : "Search order, plant or place", "aria-label": "Search orders" })] }), _jsx(Segmented, { label: "Filter orders", value: filter, onChange: setFilter, options: filterOptions(orders, (o) => o.status) })] })] }), r.loading && !r.data ? _jsx(SkeletonRows, { rows: 4 }) : visible.length ? (_jsx("ul", { className: "list", children: visible.map((o) => (_jsx(OrderRow, { o: o, isPlant: isPlant, stpId: stpId, open: open === o.order_id, onToggle: () => setOpen((v) => (v === o.order_id ? null : o.order_id)) }, o.order_id))) })) : orders.length ? (_jsx(Empty, { icon: Search, title: "No matching orders", children: "Try another filter or search." })) : (_jsx(Empty, { icon: ClipboardList, title: "No orders yet", action: !isPlant ? _jsx("a", { className: "btn btn-primary", href: "/demand", children: "Order water" }) : undefined, children: isPlant ? "Orders placed with your plant appear here." : "Orders you place appear here, with live tracking once a tanker is on the way." }))] })] }) }));
}
function OrderRow({ o, isPlant, stpId, open, onToggle }) {
    const step = stepOf(o.status);
    const [reorder, setReorder] = useState(false);
    return (_jsxs("li", { className: "list-row order-row", "data-open": open, children: [_jsxs("div", { className: "order-top", children: [_jsxs("div", { className: "order-id", children: [_jsx("span", { className: "order-icon", children: _jsx(ClipboardList, { size: 16 }) }), _jsxs("div", { children: [_jsx("strong", { className: "num", children: o.order_id }), _jsx("span", { className: "muted", children: when(o.created_at) })] })] }), _jsx(StatusBadge, { status: o.status })] }), _jsxs("dl", { className: "order-facts", children: [_jsxs("div", { children: [_jsx("dt", { children: isPlant ? "Buyer" : "Plant" }), _jsx("dd", { children: (isPlant ? o.buyer_name : o.stp_name) || "—" })] }), _jsxs("div", { children: [_jsx("dt", { children: "Quantity" }), _jsxs("dd", { className: "num", children: [num(o.quantity_kld), " KLD", o.quality ? ` · ${o.quality}` : ""] })] }), _jsxs("div", { className: "wide", children: [_jsx("dt", { children: "Deliver to" }), _jsx("dd", { title: o.location, children: o.location || "—" })] }), _jsxs("div", { children: [_jsx("dt", { children: "Amount" }), _jsx("dd", { className: "num", children: rupees(o.total) })] }), _jsxs("div", { children: [_jsx("dt", { children: "Payment" }), _jsx("dd", { children: payment(o.payment_status, o.refund_status) })] })] }), step === -3 ? (_jsx(FailedNotice, { o: o, isPlant: isPlant })) : step === -1 ? (_jsx(Notice, { tone: "danger", children: "This order was rejected by the plant." })) : step === -2 ? (_jsxs(Notice, { tone: "warning", children: ["This order ", norm(o.status) === "expired" ? "expired before it was accepted and delivered" : `was ${norm(o.status)}`, ". Use Reorder to place it again."] })) : (_jsx("ol", { className: "order-steps", "aria-label": "Order progress", children: STEPS.map((label, i) => {
                    const at = [o.created_at, o.accepted_at, o.pickup_at, o.delivered_at][i];
                    const reached = i <= step;
                    const eta = i === 3 && step === 2 ? parse(o.eta_at) : null;
                    return (_jsxs("li", { "data-state": i < step || step === 3 ? "done" : i === step ? "current" : "todo", children: [_jsx("span", { className: "dot", children: i < step || step === 3 ? _jsx(CircleCheck, { size: 14 }) : i + 1 }), _jsx("span", { className: "label", children: label }), reached && stamp(at) ? _jsx("span", { className: "time num", children: stamp(at) })
                                : eta ? _jsxs("span", { className: "time num eta", children: ["ETA ", clock(eta)] }) : null] }, label));
                }) })), step === 2 && _jsx(EtaBanner, { o: o }), _jsxs("div", { className: "order-actions", children: [step >= 0 && (_jsx("button", { type: "button", className: `btn btn-sm ${open ? "btn-secondary" : "btn-primary"}`, onClick: onToggle, "aria-expanded": open, children: open ? _jsxs(_Fragment, { children: [_jsx(X, {}), " Hide map"] }) : _jsxs(_Fragment, { children: [_jsx(MapPinned, {}), " Track"] }) })), _jsxs("a", { className: "btn btn-sm btn-secondary", href: `/invoice?order_id=${encodeURIComponent(o.order_id)}`, children: [_jsx(FileText, {}), " Order summary"] }), isPlant && o.buyer_phone && _jsxs("a", { className: "btn btn-sm btn-ghost", href: `tel:${o.buyer_phone}`, children: [_jsx(Phone, {}), " Call buyer"] }), !isPlant && _jsxs("button", { type: "button", className: "btn btn-sm btn-ghost", onClick: () => setReorder(true), children: [_jsx(RotateCcw, {}), " Reorder"] })] }), open && _jsx(TrackPanel, { o: o, stpId: stpId }), reorder && _jsx(ReorderDialog, { o: o, onClose: () => setReorder(false) })] }));
}
/* ---------- Live tracking ---------- */
async function geocode(q) {
    try {
        const r = await fetch(`https://nominatim.openstreetmap.org/search?format=json&limit=1&q=${encodeURIComponent(q)}`, { headers: { Accept: "application/json" } });
        const d = await r.json();
        return d.length ? [Number(d[0].lat), Number(d[0].lon)] : null;
    }
    catch {
        return null;
    }
}
function km(a, b) {
    const R = 6371, t = (v) => (v * Math.PI) / 180;
    const h = Math.sin(t(b[0] - a[0]) / 2) ** 2 + Math.cos(t(a[0])) * Math.cos(t(b[0])) * Math.sin(t(b[1] - a[1]) / 2) ** 2;
    return 2 * R * Math.asin(Math.sqrt(h));
}
function TrackPanel({ o, stpId }) {
    const [ends, setEnds] = useState(null);
    const [err, setErr] = useState(null);
    const [fix, setFix] = useState(null);
    const onTheWay = norm(o.status) === "out for delivery";
    const done = norm(o.status) === "delivered";
    useEffect(() => {
        let live = true;
        (async () => {
            try {
                const t = await getJSON(`/api/order_tracking/${encodeURIComponent(o.order_id)}${stpId ? `?stp_id=${encodeURIComponent(stpId)}` : ""}`);
                if (!live)
                    return;
                const stp = toPoint(t.stp?.latitude, t.stp?.longitude);
                const drop = toPoint(t.delivery?.latitude, t.delivery?.longitude);
                if (stp && drop)
                    return setEnds({ stp, drop, stpName: t.stp?.name || o.stp_name || "Plant", dropName: t.delivery?.location || o.location || "Delivery point" });
                throw new Error("no coordinates");
            }
            catch (e) {
                // Older orders have only an address: look it up, as the old page did.
                if (e instanceof ApiError && e.status === 401)
                    return;
                const [stp, drop] = await Promise.all([
                    geocode(`${o.stp_name ?? ""}, Bengaluru, Karnataka, India`),
                    geocode(`${o.location ?? ""}, Bengaluru, Karnataka, India`),
                ]);
                if (!live)
                    return;
                if (stp && drop)
                    setEnds({ stp, drop, stpName: o.stp_name || "Plant", dropName: o.location || "Delivery point" });
                else
                    setErr("The plant or delivery location for this order couldn't be found on the map.");
            }
        })();
        return () => { live = false; };
    }, [o.order_id]); // eslint-disable-line react-hooks/exhaustive-deps
    // Live GPS of the tanker assigned to this order, while it is on the way.
    useEffect(() => {
        if (!onTheWay) {
            setFix(null);
            return;
        }
        let live = true;
        const poll = () => getJSON(`/api/order_tracking/${encodeURIComponent(o.order_id)}/tanker_location`)
            .then((d) => live && setFix(d)).catch(() => live && setFix({ success: false }));
        poll();
        const t = window.setInterval(() => !document.hidden && poll(), GPS_MS);
        return () => { live = false; window.clearInterval(t); };
    }, [o.order_id, onTheWay]);
    const { route, loading } = useRoute(ends?.stp, ends?.drop);
    const truck = toPoint(fix?.location?.latitude, fix?.location?.longitude);
    // Split the road route at the tanker: covered part muted, the rest highlighted.
    const split = useMemo(() => {
        if (!route || !truck)
            return null;
        let best = 0, bestD = Infinity;
        route.coords.forEach((p, i) => { const d = (p[0] - truck[0]) ** 2 + (p[1] - truck[1]) ** 2; if (d < bestD) {
            bestD = d;
            best = i;
        } });
        const ahead = route.coords.slice(best);
        let left = 0;
        for (let i = 0; i < ahead.length - 1; i++)
            left += km(ahead[i], ahead[i + 1]);
        const speed = Number(fix?.location?.speed);
        const kmh = Number.isFinite(speed) && speed > 1 ? speed * 3.6 : 25;
        return { behind: route.coords.slice(0, best + 1), ahead, left, mins: Math.max(1, Math.round((left / kmh) * 60)) };
    }, [route, truck?.[0], truck?.[1]]); // eslint-disable-line react-hooks/exhaustive-deps
    const status = done ? "Delivered"
        : onTheWay ? (truck ? "Tanker on the way · live" : fix?.tanker_assigned === false ? "Waiting for a tanker" : "Waiting for the tanker's GPS")
            : norm(o.status) === "accepted" ? "Plant accepted · waiting for pickup"
                : "Waiting for the plant to accept";
    const bounds = useMemo(() => (ends ? [ends.stp, ends.drop] : null), [ends]);
    return (_jsx("div", { className: "track-panel", children: err ? _jsx(Notice, { tone: "warning", children: err }) : (_jsxs(_Fragment, { children: [_jsxs("div", { className: "track-map", children: [_jsxs(MapFrame, { height: "100%", scrollZoom: true, children: [_jsx(InvalidateOnResize, {}), _jsx(FitBounds, { bounds: bounds, fitKey: o.order_id + (ends ? "1" : "0") }), route && !split && _jsx(Polyline, { positions: route.coords, pathOptions: { color: "#1463d6", weight: 5, opacity: 0.9 } }), split && _jsx(Polyline, { positions: split.behind, pathOptions: { color: "#8a97a8", weight: 5, opacity: 0.8 } }), split && _jsx(Polyline, { positions: split.ahead, pathOptions: { color: "#1463d6", weight: 5, opacity: 0.95 } }), ends && _jsx(Marker, { position: ends.stp, icon: pinIcon("plant", "success"), children: _jsxs(Popup, { children: [_jsx("strong", { children: "Pickup" }), _jsx("br", {}), ends.stpName] }) }), ends && _jsx(Marker, { position: ends.drop, icon: pinIcon("home", "brand"), children: _jsxs(Popup, { children: [_jsx("strong", { children: "Delivery" }), _jsx("br", {}), ends.dropName] }) }), truck && _jsx(Marker, { position: truck, icon: pinIcon("truck", "ink"), zIndexOffset: 1000 }), done && ends && !truck && _jsx(Marker, { position: ends.drop, icon: pinIcon("truck", "ink"), zIndexOffset: 1000 })] }), !ends && _jsxs("div", { className: "track-loading", children: [_jsx(Spinner, {}), " Loading route\u2026"] })] }), _jsxs("dl", { className: "track-figs", children: [_jsxs("div", { children: [_jsx("dt", { children: split ? "Distance left" : "Distance" }), _jsx("dd", { className: "num", children: split ? `${num(split.left, 1)} km` : route ? `${num(route.km, 1)} km` : loading ? "…" : "—" })] }), onTheWay ? (_jsxs("div", { children: [_jsx("dt", { children: "Expected arrival" }), _jsx("dd", { className: "num", children: split ? `${clock(new Date(Date.now() + split.mins * 60000))} · ${split.mins} min` : parse(o.eta_at) ? clock(parse(o.eta_at)) : "—" })] })) : (_jsxs("div", { children: [_jsx("dt", { children: "Drive time" }), _jsx("dd", { className: "num", children: route ? `${Math.max(1, Math.round(route.mins))} min` : "—" })] })), _jsxs("div", { className: "wide", children: [_jsx("dt", { children: "Status" }), _jsxs("dd", { children: [_jsx("span", { className: "track-live", "data-on": !!truck }), status] })] })] })] })) }));
}
function ReorderDialog({ o, onClose }) {
    const toast = useToast();
    const [busy, setBusy] = useState(false);
    async function go() {
        setBusy(true);
        try {
            const res = await fetch(`/reorder/${encodeURIComponent(o.order_id)}`, { method: "POST", credentials: "same-origin", headers: { Accept: "application/json" } });
            if (res.status === 401) {
                window.location.href = "/login";
                return;
            }
            const data = await res.json().catch(() => ({}));
            if (!res.ok || !data.success || !data.new_order_id)
                throw new Error(data.error || "Unable to reorder. Please try again.");
            window.location.href = `/invoice?order_id=${encodeURIComponent(data.new_order_id)}`;
        }
        catch (e) {
            toast(e instanceof Error ? e.message : "Unable to reorder.", "danger");
            setBusy(false);
        }
    }
    return (_jsx(Dialog, { title: "Reorder", onClose: onClose, children: _jsxs("div", { className: "stack", children: [_jsx("p", { children: "Place a new order with the same plant, quantity, quality and delivery location?" }), _jsxs("dl", { className: "order-facts compact", children: [_jsxs("div", { children: [_jsx("dt", { children: "Plant" }), _jsx("dd", { children: o.stp_name || "—" })] }), _jsxs("div", { children: [_jsx("dt", { children: "Quantity" }), _jsxs("dd", { className: "num", children: [num(o.quantity_kld), " KLD"] })] }), _jsxs("div", { className: "wide", children: [_jsx("dt", { children: "Deliver to" }), _jsx("dd", { children: o.location || "—" })] })] }), _jsxs("div", { className: "dialog-actions", children: [_jsx("button", { type: "button", className: "btn btn-secondary", onClick: onClose, children: "Cancel" }), _jsxs("button", { type: "button", className: "btn btn-primary", onClick: go, disabled: busy, children: [busy ? _jsx(Spinner, {}) : _jsx(RotateCcw, {}), " Place order"] })] })] }) }));
}
