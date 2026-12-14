import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { Gauge } from "lucide-react";
import { Badge } from "./ui";
const PARAMS = [
    { key: "pH", unit: "", name: "pH" },
    { key: "BOD", unit: "mg/L", name: "BOD" },
    { key: "COD", unit: "mg/L", name: "COD" },
    { key: "TSS", unit: "mg/L", name: "TSS" },
];
/** Ranges arrive as "6.5 - 8.5", "<= 10" or {min, max}. */
function parseRange(r) {
    if (r && typeof r === "object") {
        const o = r;
        return { min: o.min ?? undefined, max: o.max ?? undefined };
    }
    const s = String(r ?? "").trim();
    let m = s.match(/^(-?\d+(?:\.\d+)?)\s*[-–]\s*(-?\d+(?:\.\d+)?)$/);
    if (m)
        return { min: Number(m[1]), max: Number(m[2]) };
    m = s.match(/^(?:<=|≤|<)\s*(-?\d+(?:\.\d+)?)$/);
    if (m)
        return { max: Number(m[1]) };
    m = s.match(/^(?:>=|≥|>)\s*(-?\d+(?:\.\d+)?)$/);
    if (m)
        return { min: Number(m[1]) };
    return null;
}
function withinRange(reading, key, value) {
    const n = Number(value);
    const r = parseRange(reading.permissible_ranges?.[key]);
    if (!Number.isFinite(n) || value === "" || value === null || !r)
        return null;
    if (r.min !== undefined && n < r.min)
        return false;
    if (r.max !== undefined && n > r.max)
        return false;
    return true;
}
export function rangeLabel(reading, key) {
    const r = reading?.permissible_ranges?.[key];
    return typeof r === "string" ? r.replace("<=", "≤").replace(">=", "≥").replace(/\s*-\s*/, "–") : "";
}
export function OcemsGrid({ reading, loading }) {
    if (loading) {
        return (_jsx("div", { className: "grid grid-4", style: { gap: 10 }, children: PARAMS.map((p) => _jsx("div", { className: "skeleton", style: { height: 64 } }, p.key)) }));
    }
    if (!reading?.available) {
        return (_jsxs("div", { className: "row muted", style: { fontSize: 13.5 }, children: [_jsx(Gauge, { size: 16 }), " No OCEMS readings reported for this plant yet."] }));
    }
    return (_jsxs("div", { children: [_jsx("div", { className: "ocems-grid", children: PARAMS.map((p) => {
                    const v = reading[p.key];
                    const ok = withinRange(reading, p.key, v);
                    return (_jsxs("div", { className: "ocems-tile", "data-ok": ok === null ? undefined : String(ok), children: [_jsx("span", { children: p.name }), _jsx("strong", { className: "num", children: v === null || v === undefined || v === "" ? "—" : String(v) }), _jsx("small", { title: rangeLabel(reading, p.key) ? `Permissible ${rangeLabel(reading, p.key)} ${p.unit}`.trim() : undefined, children: rangeLabel(reading, p.key) || p.unit || "scale" })] }, p.key));
                }) }), _jsxs("div", { className: "row-between mt-8", style: { fontSize: 12.5 }, children: [_jsx("span", { className: "muted", children: reading.timestamp ? `Reported ${reading.timestamp}` : "Timestamp unavailable" }), PARAMS.some((p) => withinRange(reading, p.key, reading[p.key]) === false) ? (_jsx(Badge, { tone: "warning", children: "Outside limits" })) : (_jsx(Badge, { tone: "success", children: "Within limits" }))] })] }));
}
