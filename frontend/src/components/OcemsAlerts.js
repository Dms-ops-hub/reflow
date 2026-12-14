import { jsx as _jsx, jsxs as _jsxs, Fragment as _Fragment } from "react/jsx-runtime";
import { useCallback, useEffect, useRef, useState } from "react";
import { Bell, BellRing, TriangleAlert } from "lucide-react";
import { getJSON, postJSON } from "../lib/api";
import { useToast } from "../lib/toast";
import { enableNotifications, notify, notifyPermission } from "../lib/notify";
import { Dialog } from "./Dialog";
import { Badge } from "./ui";
const POLL_MS = 60_000;
const pretty = (limit) => limit.replace("<=", "≤").replace(">=", "≥").replace(/\s*-\s*/, "–");
/** "2026-11-24 10:15:00" -> "24 Nov, 10:15" */
function when(ts) {
    if (!ts)
        return "";
    const d = new Date(ts.replace(" ", "T"));
    if (Number.isNaN(d.getTime()))
        return ts;
    return d.toLocaleString("en-IN", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", hour12: false });
}
function seenKey(stpId) {
    return `reflow-ocems-alerts-seen-${stpId}`;
}
function loadSeen(stpId) {
    try {
        return new Set(JSON.parse(localStorage.getItem(seenKey(stpId)) || "[]"));
    }
    catch {
        return new Set();
    }
}
function saveSeen(stpId, seen) {
    try {
        localStorage.setItem(seenKey(stpId), JSON.stringify([...seen].slice(-200)));
    }
    catch { /* private mode */ }
}
/**
 * Polls the plant's OCEMS limit alerts every minute (the server checks the
 * feed on each poll) and raises a toast plus a phone/desktop notification
 * the first time this device sees a new alert.
 */
export function useOcemsAlerts(stpId) {
    const toast = useToast();
    const [data, setData] = useState(null);
    const seen = useRef(new Set());
    const load = useCallback(async () => {
        if (!stpId)
            return;
        try {
            const next = await getJSON("/api/ocems_alerts");
            setData(next);
            const fresh = next.alerts.filter((a) => a.status === "open" && !a.read && !seen.current.has(a.alert_id));
            for (const a of fresh) {
                seen.current.add(a.alert_id);
                toast(`OCEMS alert: ${a.message}`, "danger");
                void notify("OCEMS limit exceeded", a.message, a.alert_id);
            }
            if (fresh.length)
                saveSeen(stpId, seen.current);
        }
        catch { /* try again next poll */ }
    }, [stpId, toast]);
    useEffect(() => {
        if (!stpId)
            return;
        seen.current = loadSeen(stpId);
        void load();
        const id = window.setInterval(() => { if (!document.hidden)
            void load(); }, POLL_MS);
        const onVisible = () => { if (!document.hidden)
            void load(); };
        document.addEventListener("visibilitychange", onVisible);
        return () => { window.clearInterval(id); document.removeEventListener("visibilitychange", onVisible); };
    }, [stpId, load]);
    const markRead = useCallback(async () => {
        if (!data?.unread)
            return;
        try {
            await postJSON("/api/ocems_alerts/read", {});
            setData((d) => (d ? { ...d, unread: 0, alerts: d.alerts.map((a) => ({ ...a, read: true })) } : d));
        }
        catch { /* stays unread */ }
    }, [data?.unread]);
    return { data, reload: load, markRead };
}
/** Top-bar bell: unread count, opens the alert list. */
export function OcemsAlertsButton({ alerts }) {
    const [open, setOpen] = useState(false);
    const unread = alerts.data?.unread ?? 0;
    const active = (alerts.data?.open ?? 0) > 0;
    const Icon = active ? BellRing : Bell;
    return (_jsxs(_Fragment, { children: [_jsxs("button", { type: "button", className: "btn btn-ghost btn-icon alert-bell", "data-active": active || undefined, onClick: () => { setOpen(true); void alerts.markRead(); }, "aria-label": unread ? `Quality alerts, ${unread} new` : "Quality alerts", title: "Quality alerts", children: [_jsx(Icon, {}), unread > 0 && _jsx("span", { className: "alert-bell-count", children: unread > 9 ? "9+" : unread })] }), open && _jsx(OcemsAlertsDialog, { data: alerts.data, onClose: () => setOpen(false) })] }));
}
function OcemsAlertsDialog({ data, onClose }) {
    const [permission, setPermission] = useState(null);
    useEffect(() => { void notifyPermission().then(setPermission); }, []);
    return (_jsx(Dialog, { title: "Quality alerts", onClose: onClose, children: _jsxs("div", { className: "stack", style: { gap: 14 }, children: [permission === "prompt" && (_jsxs("div", { className: "alert-enable", children: [_jsx("span", { children: "Get a notification on this device when a reading goes outside its limit." }), _jsxs("button", { type: "button", className: "btn btn-sm btn-primary", onClick: () => void enableNotifications().then(setPermission), children: [_jsx(Bell, { size: 15 }), " Turn on"] })] })), permission === "denied" && (_jsx("p", { className: "muted", style: { fontSize: 13 }, children: "Notifications are blocked for ReFlow on this device. Allow them in the device or browser settings to be alerted." })), !data?.alerts.length ? (_jsx("p", { className: "muted", style: { fontSize: 13.5 }, children: "No readings outside the limits so far." })) : (_jsx("ul", { className: "alert-list", children: data.alerts.map((a) => (_jsxs("li", { "data-status": a.status, children: [_jsxs("div", { className: "row-between", children: [_jsx("strong", { children: a.parameter }), _jsx(Badge, { tone: a.status === "open" ? "danger" : "success", children: a.status === "open" ? "Outside limit" : "Back in limit" })] }), _jsxs("span", { children: [a.status === "open" ? `Now ${a.last_value}` : `Peaked at ${a.worst_value}`, a.unit ? ` ${a.unit}` : "", " \u00B7 limit ", pretty(a.limit), a.unit ? ` ${a.unit}` : "", a.status === "open" && a.worst_value !== a.last_value ? ` · worst ${a.worst_value}` : ""] }), _jsx("small", { className: "muted", children: a.status === "open" ? `Since ${when(a.started_at)}` : `${when(a.started_at)} – ${when(a.resolved_at)}` })] }, a.alert_id))) })), data?.limits && (_jsxs("p", { className: "muted", style: { fontSize: 12.5 }, children: ["Alert limits (reference values; your plant\u2019s KSPCB consent conditions apply):", " ", Object.entries(data.limits).map(([p, l]) => `${p} ${pretty(l)}${p === "pH" ? "" : " mg/L"}`).join(" · ")] }))] }) }));
}
/** Red banner above the OCEMS tiles while any parameter is outside its limit. */
export function OcemsAlertBanner({ alerts }) {
    const open = alerts.data?.alerts.filter((a) => a.status === "open") ?? [];
    if (!open.length)
        return null;
    return (_jsxs("div", { className: "alert-banner", role: "alert", children: [_jsx(TriangleAlert, { size: 16 }), _jsxs("div", { children: [_jsx("strong", { children: open.length === 1 ? "A reading is outside its limit" : `${open.length} readings are outside their limits` }), _jsx("ul", { children: open.map((a) => (_jsxs("li", { children: [a.message, ", since ", when(a.started_at)] }, a.alert_id))) })] })] }));
}
