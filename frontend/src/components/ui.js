import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { CircleAlert, Info } from "lucide-react";
import { statusTone } from "../lib/format";
export function StatusBadge({ status }) {
    const label = status ? status.charAt(0).toUpperCase() + status.slice(1) : "Unknown";
    return _jsx("span", { className: "badge", "data-tone": statusTone(status), children: label });
}
export function Badge({ tone = "neutral", children }) {
    return _jsx("span", { className: "badge", "data-tone": tone, children: children });
}
export function Stat({ label, value, unit, hint, icon: Icon }) {
    return (_jsxs("div", { className: "card stat", children: [_jsxs("div", { className: "stat-label", children: [Icon && _jsx(Icon, { size: 15 }), label] }), _jsxs("div", { className: "stat-value", children: [value, unit && _jsx("small", { children: unit })] }), hint && _jsx("div", { className: "stat-hint", children: hint })] }));
}
export function Empty({ icon: Icon, title, children, action }) {
    return (_jsxs("div", { className: "empty", children: [_jsx("span", { className: "empty-icon", children: _jsx(Icon, { size: 20 }) }), _jsx("strong", { children: title }), children && _jsx("p", { children: children }), action] }));
}
export function Notice({ tone = "info", children }) {
    const I = tone === "info" ? Info : CircleAlert;
    return (_jsxs("div", { className: "notice", "data-tone": tone, children: [_jsx(I, { size: 16 }), _jsx("div", { children: children })] }));
}
export function Spinner() {
    return _jsx("span", { className: "spinner", "aria-hidden": "true" });
}
export function SkeletonRows({ rows = 3 }) {
    return (_jsx("div", { className: "list", children: Array.from({ length: rows }, (_, i) => (_jsxs("div", { className: "list-row", children: [_jsx("div", { className: "skeleton", style: { height: 14, width: "40%" } }), _jsx("div", { className: "skeleton mt-8", style: { height: 12, width: "70%" } })] }, i))) }));
}
export function Segmented({ value, onChange, options, label }) {
    return (_jsx("div", { className: "segmented", role: "group", "aria-label": label, children: options.map((o) => (_jsxs("button", { type: "button", "aria-pressed": value === o.value, onClick: () => onChange(o.value), children: [o.label, o.count !== undefined && _jsx("span", { className: "count", children: o.count })] }, o.value))) }));
}
