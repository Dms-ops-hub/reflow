import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { useState } from "react";
import { ArrowRight, Gauge, Trash2, Truck } from "lucide-react";
import { Empty, Spinner } from "./ui";
import { Dialog } from "./Dialog";
import { postJSON } from "../lib/api";
import { useToast } from "../lib/toast";
import { num } from "../lib/format";
const MAX_KL = 20; // largest tanker size offered at registration
/** Side-view tanker; the tank's water level shows capacity relative to the largest class. */
export function TankerArt({ capacity, active }) {
    const level = Math.max(0.12, Math.min(1, capacity / MAX_KL));
    const tankX = 10, tankY = 14, tankW = 92, tankH = 34;
    const waterTop = tankY + tankH * (1 - level);
    const id = `tank-${capacity}-${active ? 1 : 0}`;
    return (_jsxs("svg", { viewBox: "0 0 150 72", className: "tanker-art", "aria-hidden": "true", children: [_jsxs("defs", { children: [_jsx("clipPath", { id: `${id}-clip`, children: _jsx("rect", { x: tankX, y: tankY, width: tankW, height: tankH, rx: 17 }) }), _jsxs("linearGradient", { id: `${id}-water`, x1: "0", x2: "0", y1: "0", y2: "1", children: [_jsx("stop", { offset: "0%", stopColor: active ? "#38bdf8" : "#b8c2cf" }), _jsx("stop", { offset: "100%", stopColor: active ? "#1463d6" : "#8a97a8" })] })] }), _jsx("rect", { x: "6", y: "50", width: "134", height: "6", rx: "3", fill: "#334155" }), _jsx("rect", { x: tankX, y: tankY, width: tankW, height: tankH, rx: 17, fill: "#eef3f8", stroke: "#cbd5e1" }), _jsx("g", { clipPath: `url(#${id}-clip)`, children: _jsx("path", { d: `M${tankX} ${waterTop} q 11.5 -4 23 0 t 23 0 t 23 0 t 23 0 V ${tankY + tankH} H ${tankX} Z`, fill: `url(#${id}-water)` }) }), _jsx("rect", { x: tankX, y: tankY, width: tankW, height: tankH, rx: 17, fill: "none", stroke: "#94a3b8", strokeWidth: "1.2" }), _jsx("line", { x1: "40", y1: tankY, x2: "40", y2: tankY + tankH, stroke: "#cbd5e1" }), _jsx("line", { x1: "72", y1: tankY, x2: "72", y2: tankY + tankH, stroke: "#cbd5e1" }), _jsx("path", { d: "M108 50 V26 a6 6 0 0 1 6 -6 h12 l12 14 v16 z", fill: active ? "#0b1626" : "#5f6e82" }), _jsx("path", { d: "M116 25 h9 l8 10 h-17 z", fill: "#bfe0ff", opacity: "0.9" }), [26, 86, 124].map((cx) => (_jsxs("g", { children: [_jsx("circle", { cx: cx, cy: "58", r: "8", fill: "#1d2a3d" }), _jsx("circle", { cx: cx, cy: "58", r: "3.2", fill: "#cbd5e1" })] }, cx)))] }));
}
function Donut({ part, total }) {
    const r = 30, c = 2 * Math.PI * r;
    const frac = total > 0 ? part / total : 0;
    return (_jsxs("svg", { viewBox: "0 0 80 80", className: "donut", role: "img", "aria-label": `${part} of ${total} tankers free`, children: [_jsx("circle", { cx: "40", cy: "40", r: r, fill: "none", stroke: "var(--surface-3)", strokeWidth: "9" }), frac > 0 && (_jsx("circle", { cx: "40", cy: "40", r: r, fill: "none", stroke: "var(--teal)", strokeWidth: "9", strokeLinecap: frac < 1 ? "round" : "butt", strokeDasharray: `${Math.max(0.001, c * frac)} ${c}`, transform: "rotate(-90 40 40)" })), _jsx("text", { x: "40", y: "38", textAnchor: "middle", fontSize: "17", fontWeight: "700", fill: "var(--ink-900)", style: { fontVariantNumeric: "tabular-nums" }, children: part }), _jsxs("text", { x: "40", y: "52", textAnchor: "middle", fontSize: "9.5", fill: "var(--ink-500)", children: ["of ", total, " free"] })] }));
}
/** Confirms and removes one vehicle; the server refuses the last vehicle or one on an active order. */
function RemoveVehicleDialog({ vehicle, onClose, onRemoved }) {
    const toast = useToast();
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState(null);
    const plate = vehicle.registration_number || vehicle.vehicle_id || "this vehicle";
    const remove = async () => {
        setBusy(true);
        setError(null);
        try {
            await postJSON(`/api/tanker/vehicles/${encodeURIComponent(vehicle.vehicle_id ?? "")}/remove`, {});
            toast(`Removed ${plate} from your fleet.`, "success");
            onRemoved();
            onClose();
        }
        catch (e) {
            setError(e instanceof Error ? e.message : "Could not remove the vehicle.");
            setBusy(false);
        }
    };
    return (_jsx(Dialog, { title: "Remove vehicle", onClose: onClose, children: _jsxs("div", { className: "stack", children: [_jsxs("p", { children: ["Remove ", _jsx("strong", { className: "num", children: plate }), " (", vehicle.vehicle_model || "Water tanker", ", ", num(Number(vehicle.capacity_kl) || 0), " KL) from your fleet? Its uploaded documents are deleted too. This can't be undone."] }), error && _jsx("p", { className: "field-error", role: "alert", children: error }), _jsxs("div", { className: "dialog-actions", children: [_jsx("button", { type: "button", className: "btn btn-secondary", onClick: onClose, children: "Cancel" }), _jsxs("button", { type: "button", className: "btn btn-danger", onClick: remove, disabled: busy, children: [busy ? _jsx(Spinner, {}) : _jsx(Trash2, {}), " Remove"] })] })] }) }));
}
export function FleetPanel({ vehicles, free, total, onJob, onRemoved }) {
    const [removing, setRemoving] = useState(null);
    const canRemove = !!onRemoved && vehicles.length > 1;
    const caps = vehicles.map((v) => Number(v.capacity_kl) || 0);
    const totalKl = caps.reduce((a, b) => a + b, 0);
    return (_jsxs("section", { className: "card fleet", children: [_jsxs("header", { className: "card-head", children: [_jsxs("div", { children: [_jsx("h2", { children: "Fleet" }), _jsxs("p", { children: [vehicles.length, " registered vehicle", vehicles.length === 1 ? "" : "s"] })] }), _jsxs("a", { href: "/tanker/reports", className: "btn btn-sm btn-ghost", children: ["Documents ", _jsx(ArrowRight, {})] })] }), _jsxs("div", { className: "fleet-summary", children: [_jsx(Donut, { part: free, total: Math.max(total, free) }), _jsxs("dl", { children: [_jsxs("div", { children: [_jsxs("dt", { children: [_jsx(Truck, { size: 13 }), " On a job"] }), _jsx("dd", { className: "num", children: onJob })] }), _jsxs("div", { children: [_jsxs("dt", { children: [_jsx(Gauge, { size: 13 }), " Fleet capacity"] }), _jsxs("dd", { className: "num", children: [num(totalKl), " ", _jsx("small", { children: "KL" })] })] }), _jsxs("div", { children: [_jsx("dt", { children: "Largest tanker" }), _jsxs("dd", { className: "num", children: [caps.length ? num(Math.max(...caps)) : "—", " ", _jsx("small", { children: "KL" })] })] })] })] }), vehicles.length ? (_jsx("div", { className: "fleet-grid", children: vehicles.map((v, i) => {
                    const cap = Number(v.capacity_kl) || 0;
                    const active = String(v.vehicle_status || "active").toLowerCase() === "active";
                    return (_jsxs("article", { className: "vehicle", "data-active": active, children: [_jsx(TankerArt, { capacity: cap, active: active }), _jsxs("div", { className: "vehicle-meta", children: [_jsx("span", { className: "plate num", children: v.registration_number || v.vehicle_id }), _jsxs("span", { className: "vehicle-cap num", children: [num(cap), " KL"] })] }), _jsxs("div", { className: "vehicle-sub", children: [_jsx("span", { children: v.vehicle_model || "Water tanker" }), _jsx("span", { className: active ? "v-on" : "v-off", children: active ? "In service" : String(v.vehicle_status || "Inactive") })] }), _jsx("div", { className: "cap-bar", "aria-hidden": "true", children: _jsx("span", { style: { width: `${Math.min(100, (cap / MAX_KL) * 100)}%` } }) }), canRemove && v.vehicle_id && (_jsxs("button", { type: "button", className: "btn btn-ghost btn-sm vehicle-remove", onClick: () => setRemoving(v), children: [_jsx(Trash2, { size: 14 }), " Remove"] }))] }, v.vehicle_id ?? i));
                }) })) : (_jsx(Empty, { icon: Truck, title: "No vehicles yet", action: _jsx("a", { className: "btn btn-sm btn-secondary", href: "/tanker/reports", children: "Add a vehicle" }) })), removing && onRemoved && _jsx(RemoveVehicleDialog, { vehicle: removing, onClose: () => setRemoving(null), onRemoved: onRemoved })] }));
}
