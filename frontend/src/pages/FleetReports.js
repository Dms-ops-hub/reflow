import { jsx as _jsx, jsxs as _jsxs, Fragment as _Fragment } from "react/jsx-runtime";
import { useRef, useState } from "react";
import { CircleAlert, CircleCheck, Clock, Droplets, FileText, FileUp, Gauge, Mail, MapPin, Phone, Radar, RefreshCw, ShieldCheck, Truck, Upload, } from "lucide-react";
import { AppShell } from "../components/AppShell";
import { roleNav } from "../components/nav";
import { UserMenu } from "../components/UserMenu";
import { TankerArt } from "../components/Fleet";
import { Empty, Notice, Spinner, StatusBadge } from "../components/ui";
import { getJSON, postForm } from "../lib/api";
import { useAsync } from "../lib/useAsync";
import { useToast } from "../lib/toast";
import { num, when } from "../lib/format";
import "./fleet-reports.css";
const DOC_TYPES = [
    { key: "rc", label: "Registration certificate", short: "RC" },
    { key: "insurance", label: "Insurance", short: "Insurance" },
    { key: "puc", label: "Pollution certificate", short: "PUC" },
    { key: "permit", label: "Permit", short: "Permit" },
];
const SEG_COLORS = ["#1463d6", "#0d9488", "#7c3aed", "#d97706", "#0284c7", "#e11d48", "#64748b"];
const docState = (d) => {
    const s = String(d?.verification_status ?? "").toLowerCase();
    if (!d)
        return "missing";
    if (s === "verified" || s === "approved")
        return "verified";
    if (s === "rejected")
        return "rejected";
    return "pending";
};
export default function FleetReports() {
    const r = useAsync((s) => getJSON("/api/tanker/reports", s));
    const d = r.data;
    const op = d?.operator ?? {};
    const vehicles = d?.vehicles ?? [];
    const caps = vehicles.map((v) => Number(v.capacity_kl) || 0);
    const totalKl = caps.reduce((a, b) => a + b, 0);
    const states = vehicles.flatMap((v) => DOC_TYPES.map((t) => docState(d?.documents?.[v.vehicle_id]?.[t.key])));
    const count = (s) => states.filter((x) => x === s).length;
    const required = states.length;
    const verifiedPct = required ? (count("verified") / required) * 100 : 0;
    return (_jsx(AppShell, { nav: roleNav.tanker, title: "Fleet & documents", subtitle: "Vehicles, capacity and compliance for your operation", actions: _jsxs(_Fragment, { children: [_jsx("button", { type: "button", className: "btn btn-ghost btn-icon", onClick: r.reload, "aria-label": "Refresh", title: "Refresh", children: r.loading ? _jsx(Spinner, {}) : _jsx(RefreshCw, {}) }), _jsx(UserMenu, {})] }), children: _jsxs("main", { className: "page fleet-page", children: [r.error && _jsx(Notice, { tone: "danger", children: r.error }), _jsxs("section", { className: "fleet-hero", children: [_jsxs("div", { className: "fleet-hero-id", children: [_jsx("span", { className: "fleet-hero-icon", children: _jsx(Truck, { size: 22 }) }), _jsxs("div", { children: [_jsxs("div", { className: "row wrap", style: { gap: 8 }, children: [_jsx("h2", { children: op.operator_name ?? " " }), op.verification_status && _jsx(StatusBadge, { status: String(op.verification_status) })] }), _jsxs("p", { className: "num", children: [op.operator_id, " \u00B7 ", d?.operator_type === "contracted" ? "Contracted partner" : "Independent operator"] }), _jsxs("ul", { className: "fleet-contact", children: [op.phone && _jsxs("li", { children: [_jsx(Phone, { size: 13 }), " ", op.phone] }), op.email && _jsxs("li", { children: [_jsx(Mail, { size: 13 }), " ", op.email] }), op.area && _jsxs("li", { children: [_jsx(MapPin, { size: 13 }), " ", op.area, op.pincode ? ` · ${op.pincode}` : ""] })] })] })] }), _jsxs("div", { className: "fleet-hero-stats", children: [_jsx(Ring, { value: d?.available_tankers ?? 0, total: Math.max(d?.operational_tankers ?? 0, d?.available_tankers ?? 0), label: "free", color: "#5eead4" }), _jsxs("dl", { children: [_jsxs("div", { children: [_jsx("dt", { children: "Operational" }), _jsx("dd", { className: "num", children: d ? d.operational_tankers : "—" })] }), _jsxs("div", { children: [_jsx("dt", { children: "On a job" }), _jsx("dd", { className: "num", children: d ? d.active_tankers : "—" })] }), _jsxs("div", { children: [_jsx("dt", { children: "Available" }), _jsx("dd", { className: "num", children: d ? d.available_tankers : "—" })] })] })] })] }), _jsxs("section", { className: "fleet-summary-grid", children: [_jsxs("article", { className: "card fs-card", children: [_jsxs("header", { children: [_jsx("span", { className: "fs-icon", "data-tone": "blue", children: _jsx(Gauge, { size: 16 }) }), _jsx("h3", { children: "Fleet capacity" })] }), _jsxs("div", { className: "fs-figure num", children: [num(totalKl), " ", _jsx("small", { children: "KL per trip" })] }), _jsx("div", { className: "cap-stack", role: "img", "aria-label": "Capacity by vehicle", children: vehicles.map((v, i) => (_jsx("span", { style: { flexGrow: Number(v.capacity_kl) || 0, background: SEG_COLORS[i % SEG_COLORS.length] }, title: `${v.registration_number}: ${v.capacity_kl} KL` }, v.vehicle_id))) }), _jsx("ul", { className: "cap-legend", children: vehicles.map((v, i) => (_jsxs("li", { children: [_jsx("i", { style: { background: SEG_COLORS[i % SEG_COLORS.length] } }), _jsx("span", { className: "num", children: v.registration_number }), _jsxs("b", { className: "num", children: [num(v.capacity_kl), " KL"] })] }, v.vehicle_id))) })] }), _jsxs("article", { className: "card fs-card", children: [_jsxs("header", { children: [_jsx("span", { className: "fs-icon", "data-tone": "teal", children: _jsx(ShieldCheck, { size: 16 }) }), _jsx("h3", { children: "Document compliance" })] }), _jsxs("div", { className: "compliance", children: [_jsx(Ring, { value: count("verified"), total: required, label: "verified", color: "var(--success)", track: "var(--surface-3)", dark: true }), _jsxs("ul", { className: "comp-list", children: [_jsx(CompRow, { tone: "success", label: "Verified", n: count("verified"), total: required }), _jsx(CompRow, { tone: "warning", label: "Under review", n: count("pending"), total: required }), _jsx(CompRow, { tone: "danger", label: "Rejected", n: count("rejected"), total: required }), _jsx(CompRow, { tone: "neutral", label: "Missing", n: count("missing"), total: required })] })] }), _jsx("p", { className: "fs-note", children: required ? `${Math.round(verifiedPct)}% of ${required} required documents verified` : "Add vehicles to track documents" })] }), _jsxs("article", { className: "card fs-card", children: [_jsxs("header", { children: [_jsx("span", { className: "fs-icon", "data-tone": "violet", children: _jsx(Radar, { size: 16 }) }), _jsx("h3", { children: "Service area" })] }), _jsxs("div", { className: "radius-art", "aria-hidden": "true", children: [_jsxs("svg", { viewBox: "0 0 200 120", children: [_jsx("circle", { cx: "100", cy: "60", r: "54", fill: "var(--violet-tint)", stroke: "var(--violet)", strokeOpacity: ".25", strokeDasharray: "4 5" }), _jsx("circle", { cx: "100", cy: "60", r: "34", fill: "var(--violet-tint)", stroke: "var(--violet)", strokeOpacity: ".3" }), _jsx("circle", { cx: "100", cy: "60", r: "14", fill: "var(--violet-tint)" }), _jsx("circle", { cx: "100", cy: "60", r: "6", fill: "var(--violet)" }), _jsx("line", { x1: "100", y1: "60", x2: "154", y2: "60", stroke: "var(--violet)", strokeWidth: "1.5" }), _jsx("circle", { cx: "154", cy: "60", r: "3", fill: "var(--violet)" })] }), _jsx("span", { className: "radius-label num", children: op.service_radius_km ? `${num(op.service_radius_km)} km` : "—" })] }), _jsxs("dl", { className: "svc-facts", children: [_jsxs("div", { children: [_jsxs("dt", { children: [_jsx(Droplets, { size: 13 }), " Water type"] }), _jsx("dd", { children: String(op.water_type_supported || "—") })] }), _jsxs("div", { children: [_jsxs("dt", { children: [_jsx(MapPin, { size: 13 }), " Base"] }), _jsx("dd", { children: String(op.area || "—") })] })] })] })] }), _jsxs("div", { className: "section-title", children: [_jsxs("h2", { children: ["Vehicles ", _jsxs("span", { className: "muted num", children: ["(", vehicles.length, ")"] })] }), _jsx("span", { className: "muted", style: { fontSize: 12.5 }, children: "Upload each document as a PDF; the team verifies it." })] }), vehicles.length ? (_jsx("div", { className: "vehicle-list", children: vehicles.map((v, i) => (_jsx(VehicleCard, { v: v, index: i, docs: d?.documents?.[v.vehicle_id] ?? {}, onUploaded: r.reload }, v.vehicle_id))) })) : !r.loading && (_jsx("div", { className: "card", children: _jsx(Empty, { icon: Truck, title: "No vehicles registered", children: "Vehicles added at registration appear here with their documents." }) }))] }) }));
}
function Ring({ value, total, label, color, track = "rgba(255,255,255,.14)", dark }) {
    const r = 34, c = 2 * Math.PI * r, frac = total > 0 ? Math.min(1, value / total) : 0;
    return (_jsxs("svg", { viewBox: "0 0 84 84", className: "ring", role: "img", "aria-label": `${value} of ${total} ${label}`, children: [_jsx("circle", { cx: "42", cy: "42", r: r, fill: "none", stroke: track, strokeWidth: "8" }), frac > 0 && _jsx("circle", { cx: "42", cy: "42", r: r, fill: "none", stroke: color, strokeWidth: "8", strokeLinecap: frac < 1 ? "round" : "butt", strokeDasharray: `${c * frac} ${c}`, transform: "rotate(-90 42 42)" }), _jsx("text", { x: "42", y: "41", textAnchor: "middle", fontSize: "18", fontWeight: "700", fill: dark ? "var(--ink-900)" : "#fff", style: { fontVariantNumeric: "tabular-nums" }, children: value }), _jsxs("text", { x: "42", y: "55", textAnchor: "middle", fontSize: "9.5", fill: dark ? "var(--ink-500)" : "rgba(255,255,255,.75)", children: ["of ", total, " ", label] })] }));
}
function CompRow({ tone, label, n, total }) {
    return (_jsxs("li", { "data-tone": tone, children: [_jsx("span", { className: "comp-dot" }), _jsx("span", { children: label }), _jsx("b", { className: "num", children: n }), _jsx("span", { className: "comp-bar", children: _jsx("span", { style: { width: `${total ? (n / total) * 100 : 0}%` } }) })] }));
}
function VehicleCard({ v, index, docs, onUploaded }) {
    const cap = Number(v.capacity_kl) || 0;
    const active = String(v.vehicle_status || "active").toLowerCase() === "active";
    const verified = DOC_TYPES.filter((t) => docState(docs[t.key]) === "verified").length;
    return (_jsxs("article", { className: "card vcard", children: [_jsxs("div", { className: "vcard-side", children: [_jsx("span", { className: "vcard-n num", children: String(index + 1).padStart(2, "0") }), _jsx(TankerArt, { capacity: cap, active: active }), _jsxs("div", { className: "vcard-id", children: [_jsx("span", { className: "plate num", children: v.registration_number }), _jsx("span", { className: active ? "v-on" : "v-off", children: active ? "In service" : String(v.vehicle_status || "Inactive") })] }), _jsxs("dl", { className: "vcard-facts", children: [_jsxs("div", { children: [_jsx("dt", { children: "Capacity" }), _jsxs("dd", { className: "num", children: [num(cap), " KL"] })] }), _jsxs("div", { children: [_jsx("dt", { children: "Model" }), _jsx("dd", { children: v.vehicle_model || "—" })] }), _jsxs("div", { children: [_jsx("dt", { children: "Added" }), _jsx("dd", { children: v.created_at ? new Date(v.created_at.replace(" ", "T")).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" }) : "—" })] })] }), _jsxs("div", { className: "vcard-comp", children: [_jsx("span", { children: "Documents verified" }), _jsxs("span", { className: "num", children: [_jsx("b", { children: verified }), "/", DOC_TYPES.length] }), _jsx("span", { className: "comp-steps", children: DOC_TYPES.map((t) => _jsx("i", { "data-state": docState(docs[t.key]), title: `${t.short}: ${docState(docs[t.key])}` }, t.key)) })] })] }), _jsx("div", { className: "doc-grid", children: DOC_TYPES.map((t) => _jsx(DocTile, { vehicleId: v.vehicle_id, type: t, doc: docs[t.key], onUploaded: onUploaded }, t.key)) })] }));
}
function DocTile({ vehicleId, type, doc, onUploaded }) {
    const toast = useToast();
    const input = useRef(null);
    const [busy, setBusy] = useState(false);
    const state = docState(doc);
    const Icon = { verified: CircleCheck, pending: Clock, rejected: CircleAlert, missing: FileText }[state];
    async function upload(file) {
        if (file.type && file.type !== "application/pdf")
            return toast("Please choose a PDF file.", "danger");
        setBusy(true);
        try {
            await postForm(`/tanker/vehicle/${encodeURIComponent(vehicleId)}/document/${type.key}/upload`, { document: file });
            toast(`${type.label} uploaded. It's now waiting for verification.`, "success");
            onUploaded();
        }
        catch (e) {
            toast(e instanceof Error ? e.message : "Upload failed", "danger");
        }
        finally {
            setBusy(false);
            if (input.current)
                input.current.value = "";
        }
    }
    return (_jsxs("div", { className: "doc-tile", "data-state": state, children: [_jsxs("div", { className: "doc-head", children: [_jsx("span", { className: "doc-icon", children: _jsx(Icon, { size: 16 }) }), _jsxs("div", { style: { minWidth: 0 }, children: [_jsx("strong", { children: type.label }), _jsx("span", { className: "doc-file", children: doc ? doc.original_filename : "No PDF uploaded" })] })] }), _jsxs("div", { className: "doc-meta", children: [_jsx("span", { className: "doc-state", children: { verified: "Verified", pending: "Under review", rejected: "Rejected", missing: "Missing" }[state] }), doc && _jsx("span", { className: "muted", children: when(doc.verified_at || doc.uploaded_at) })] }), doc?.admin_remark && _jsxs("p", { className: "doc-remark", children: ["\u201C", doc.admin_remark, "\u201D"] }), _jsx("input", { ref: input, type: "file", accept: "application/pdf,.pdf", hidden: true, onChange: (e) => e.target.files?.[0] && void upload(e.target.files[0]) }), _jsxs("button", { type: "button", className: `btn btn-sm ${state === "missing" || state === "rejected" ? "btn-primary" : "btn-secondary"}`, onClick: () => input.current?.click(), disabled: busy, children: [busy ? _jsx(Spinner, {}) : state === "missing" ? _jsx(Upload, {}) : _jsx(FileUp, {}), " ", state === "missing" ? "Upload PDF" : "Replace"] })] }));
}
