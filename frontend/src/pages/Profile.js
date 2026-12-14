import { jsx as _jsx, jsxs as _jsxs, Fragment as _Fragment } from "react/jsx-runtime";
import { own } from "../lib/lookup";
import { useEffect, useRef, useState } from "react";
import { Marker } from "react-leaflet";
import { QRCodeSVG } from "qrcode.react";
import { AtSign, Building2, CircleCheck, ClipboardList, Droplets, Factory, Gauge, IdCard, LogOut, Pencil, Mail, MapPin, Phone, KeyRound, Radar, ShieldCheck, Smartphone, Truck, Unplug, Wifi, MonitorSmartphone, } from "lucide-react";
import { AppShell } from "../components/AppShell";
import { publicNav, roleNav } from "../components/nav";
import { Avatar, ROLE_META, UserMenu } from "../components/UserMenu";
import { InvalidateOnResize, MapFrame, pinIcon } from "../components/map";
import { Empty, Notice, SkeletonRows, StatusBadge } from "../components/ui";
import { Dialog } from "../components/Dialog";
import { LocationPicker } from "../components/LocationPicker";
import { getJSON, postJSON } from "../lib/api";
import { useToast } from "../lib/toast";
import { useAsync } from "../lib/useAsync";
import { initials, num, when } from "../lib/format";
import { ThemeSwitch } from "../lib/theme";
import { GRADES, isGrade } from "../lib/grades";
import "./profile.css";
export default function Profile() {
    const p = useAsync((s) => getJSON("/api/profile", s));
    const role = p.data?.role ?? "";
    const meta = own(ROLE_META, role);
    const nav = roleNav[role] ?? publicNav;
    const [editing, setEditing] = useState(false);
    return (_jsxs(AppShell, { nav: nav, title: "Profile", subtitle: "Your account and organisation details", actions: _jsx(UserMenu, {}), children: [_jsxs("main", { className: "page page-narrow profile", children: [p.error && _jsx(Notice, { tone: "danger", children: p.error }), _jsxs("section", { className: "card profile-hero", "data-tone": meta?.tone ?? "blue", children: [_jsx("div", { className: "profile-hero-band", "aria-hidden": "true" }), _jsxs("div", { className: "profile-hero-body", children: [p.data ? (_jsx(Avatar, { initials: initials(p.data.name), role: role, size: 76 })) : (_jsx("div", { className: "skeleton", style: { width: 76, height: 76, borderRadius: "50%" } })), _jsxs("div", { className: "profile-id", children: [_jsx("h2", { children: p.data?.name ?? " " }), _jsxs("div", { className: "row wrap", style: { gap: 8 }, children: [meta && _jsx("span", { className: "role-chip", "data-tone": meta.tone, children: meta.label }), _jsx("span", { className: "badge", "data-tone": "success", children: "Active" })] })] }), _jsxs("div", { className: "profile-actions", children: [p.data && _jsxs("button", { type: "button", className: "btn btn-secondary", onClick: () => setEditing(true), children: [_jsx(Pencil, {}), " Edit profile"] }), meta && _jsx("a", { className: "btn btn-secondary", href: meta.home, children: "Open dashboard" }), _jsxs("a", { className: "btn btn-danger", href: "/logout", children: [_jsx(LogOut, {}), " Sign out"] })] })] }), _jsxs("dl", { className: "profile-facts", children: [_jsx(Fact, { icon: Mail, label: "Email", value: p.data?.email }), _jsx(Fact, { icon: Phone, label: "Mobile", value: p.data?.mobile }), _jsx(Fact, { icon: AtSign, label: "Username", value: p.data?.username }), _jsx(Fact, { icon: IdCard, label: "Account ID", value: p.data?.user_id ? p.data.user_id.slice(0, 8).toUpperCase() : undefined, mono: true })] })] }), p.loading && !p.data ? (_jsx("div", { className: "card", children: _jsx(SkeletonRows, { rows: 3 }) })) : role === "demand" ? (_jsx(DemandSummary, {})) : role === "stp" ? (_jsxs(_Fragment, { children: [_jsx(PlantCard, { plant: p.data?.plant ?? null, onSaved: p.reload }), p.data?.plant && _jsx(OcemsFeedCard, {})] })) : role === "tanker" ? (_jsx(OperatorCard, { op: p.data?.operator ?? null })) : null, _jsx(TwoStepCard, {}), _jsx(SignOutEverywhereCard, {}), _jsxs("section", { className: "card", children: [_jsx("header", { className: "card-head", children: _jsxs("div", { children: [_jsx("h2", { children: "Appearance" }), _jsx("p", { children: "Choose how ReFlow looks on this device" })] }) }), _jsx("div", { style: { padding: "14px 20px 18px" }, children: _jsx(ThemeSwitch, {}) })] }), _jsxs("p", { className: "profile-note", children: [_jsx(ShieldCheck, { size: 14 }), " Your email is your sign-in and can't be changed here. Edits to your name apply to new orders and activity; existing records keep the name they were created with."] })] }), editing && p.data && (_jsx(EditDialog, { data: p.data, onClose: () => setEditing(false), onSaved: () => { setEditing(false); window.location.reload(); } }))] }));
}
/** Two-step sign-in is the user's choice (admins always have it). Turning it
 *  on needs a code from the new authenticator entry; turning it off needs a
 *  current code, so a borrowed signed-in phone can't switch it off. */
function TwoStepCard() {
    const s = useAsync((sig) => getJSON("/api/mfa", sig));
    const [dialog, setDialog] = useState(null);
    const on = !!s.data?.enabled;
    const locked = !!s.data?.required && on;
    return (_jsxs("section", { className: "card", children: [_jsxs("header", { className: "card-head", children: [_jsxs("div", { children: [_jsx("h2", { children: "Two-step sign-in" }), _jsx("p", { children: "Ask for a code from an authenticator app each time you sign in" })] }), s.data && (_jsx("button", { type: "button", role: "switch", "aria-checked": on, "aria-label": "Two-step sign-in", className: "switch", disabled: locked, onClick: () => setDialog(on ? "off" : "on"), children: _jsx("span", {}) }))] }), _jsx("div", { className: "mfa-body", children: s.loading && !s.data ? _jsx(SkeletonRows, { rows: 1 }) : s.error ? _jsx(Notice, { tone: "danger", children: s.error }) : (_jsxs("div", { className: "feed-row", children: [_jsx("span", { className: "mini-icon", "data-tone": on ? "teal" : "sky", children: _jsx(Smartphone, { size: 16 }) }), _jsxs("div", { className: "feed-main", children: [_jsxs("div", { className: "row wrap", style: { gap: 8 }, children: [_jsx("strong", { children: on ? "On" : "Off" }), on && _jsx("span", { className: "badge", "data-tone": "success", children: "Protected" }), locked && _jsx("span", { className: "badge", children: "Required for admins" })] }), _jsx("div", { className: "feed-meta", children: on
                                        ? _jsxs(_Fragment, { children: ["After your password, ReFlow asks for the ", "6\u2011digit", " code from your authenticator app", s.data?.enabled_at ? _jsxs(_Fragment, { children: [" \u00B7 on since ", when(s.data.enabled_at)] }) : null, "."] })
                                        : "Only your password is needed to sign in. Set it up so a leaked password alone can't open your account." })] }), !on && (_jsxs("button", { type: "button", className: "btn btn-sm btn-primary mfa-setup-btn", onClick: () => setDialog("on"), children: [_jsx(KeyRound, { size: 15 }), " Set up"] }))] })) }), dialog === "on" && _jsx(MfaSetupDialog, { onClose: () => setDialog(null), onDone: () => { setDialog(null); s.reload(); } }), dialog === "off" && _jsx(MfaDisableDialog, { onClose: () => setDialog(null), onDone: () => { setDialog(null); s.reload(); } })] }));
}
function CodeField({ value, onChange }) {
    return (_jsxs("label", { className: "field", children: [_jsx("span", { className: "field-label", children: "6-digit code" }), _jsx("input", { className: "input num mfa-code", required: true, autoFocus: true, inputMode: "numeric", autoComplete: "one-time-code", maxLength: 7, pattern: "[0-9 ]{6,7}", value: value, onChange: (e) => onChange(e.target.value.replace(/[^\d ]/g, "")) })] }));
}
function MfaSetupDialog({ onClose, onDone }) {
    const toast = useToast();
    // One setup request per dialog (the secret lives in the session cookie, so
    // a second request would race the first).
    const [setup, setSetup] = useState({});
    const started = useRef(false);
    useEffect(() => {
        if (started.current)
            return;
        started.current = true;
        postJSON("/api/mfa/setup", {})
            .then((data) => setSetup({ data }))
            .catch((err) => setSetup({ error: err instanceof Error ? err.message : "Could not start setup" }));
    }, []);
    const [code, setCode] = useState("");
    const [busy, setBusy] = useState(false);
    async function confirm(e) {
        e.preventDefault();
        setBusy(true);
        try {
            await postJSON("/api/mfa/enable", { code });
            toast("Two-step sign-in is on.", "success");
            onDone();
        }
        catch (err) {
            toast(err instanceof Error ? err.message : "Could not turn it on", "danger");
            setBusy(false);
        }
    }
    return (_jsx(Dialog, { title: "Turn on two-step sign-in", onClose: onClose, children: setup.error ? _jsx(Notice, { tone: "danger", children: setup.error }) : !setup.data ? _jsx(SkeletonRows, { rows: 3 }) : (_jsxs("form", { onSubmit: confirm, className: "stack", autoComplete: "off", children: [_jsxs("ol", { className: "mfa-steps", children: [_jsx("li", { children: "Install an authenticator app if you don't have one: Google Authenticator, Microsoft Authenticator or Authy." }), _jsxs("li", { children: ["Scan this code with the app, or choose ", _jsx("b", { children: "Enter a setup key" }), " and type the key below (time based).", _jsx("div", { className: "mfa-qr", children: _jsx(QRCodeSVG, { value: setup.data.otpauth, size: 156, marginSize: 2, bgColor: "#ffffff", fgColor: "#0b1626", title: "Setup code for your authenticator app" }) }), _jsx("code", { className: "mfa-key", children: setup.data.secret }), _jsx("a", { className: "mfa-link", href: setup.data.otpauth, children: "On this phone? Open it in your authenticator app" })] }), _jsx("li", { children: "Enter the 6-digit code the app shows for ReFlow." })] }), _jsx(CodeField, { value: code, onChange: setCode }), _jsxs("div", { className: "row", style: { justifyContent: "flex-end", gap: 8 }, children: [_jsx("button", { type: "button", className: "btn btn-ghost", onClick: onClose, children: "Cancel" }), _jsx("button", { type: "submit", className: "btn btn-primary", disabled: busy, children: busy ? "Checking…" : "Turn on" })] })] })) }));
}
function MfaDisableDialog({ onClose, onDone }) {
    const toast = useToast();
    const [code, setCode] = useState("");
    const [busy, setBusy] = useState(false);
    async function confirm(e) {
        e.preventDefault();
        setBusy(true);
        try {
            await postJSON("/api/mfa/disable", { code });
            toast("Two-step sign-in is off.", "success");
            onDone();
        }
        catch (err) {
            toast(err instanceof Error ? err.message : "Could not turn it off", "danger");
            setBusy(false);
        }
    }
    return (_jsx(Dialog, { title: "Turn off two-step sign-in?", onClose: onClose, children: _jsxs("form", { onSubmit: confirm, className: "stack", autoComplete: "off", children: [_jsx("p", { style: { margin: 0 }, children: "Enter the current code from your authenticator app to confirm. After this, only your password is needed to sign in." }), _jsx(CodeField, { value: code, onChange: setCode }), _jsxs("div", { className: "row", style: { justifyContent: "flex-end", gap: 8 }, children: [_jsx("button", { type: "button", className: "btn btn-ghost", onClick: onClose, children: "Cancel" }), _jsx("button", { type: "submit", className: "btn btn-danger", disabled: busy, children: busy ? "Checking…" : "Turn off" })] })] }) }));
}
/** "Sign out" in the menu ends only this device. This ends every session
 *  of the account (phones, other browsers, anything left signed in). */
function SignOutEverywhereCard() {
    const toast = useToast();
    const [confirming, setConfirming] = useState(false);
    const [busy, setBusy] = useState(false);
    async function signOutEverywhere() {
        setBusy(true);
        try {
            await postJSON("/api/logout_all", {});
            window.location.href = "/login";
        }
        catch (err) {
            toast(err instanceof Error ? err.message : "Could not sign out of all devices", "danger");
            setBusy(false);
        }
    }
    return (_jsxs("section", { className: "card", children: [_jsx("header", { className: "card-head", children: _jsxs("div", { children: [_jsx("h2", { children: "Signed-in devices" }), _jsx("p", { children: "Sign out on every phone and browser where this account is signed in" })] }) }), _jsxs("div", { className: "row wrap", style: { padding: "14px 20px 18px", gap: 12, justifyContent: "space-between" }, children: [_jsx("p", { className: "muted", style: { margin: 0, maxWidth: "52ch" }, children: "Use this if you signed in on a shared computer or lost a phone. \"Sign out\" in the menu only signs out this device." }), _jsxs("button", { type: "button", className: "btn btn-danger", onClick: () => setConfirming(true), children: [_jsx(MonitorSmartphone, {}), " Sign out of all devices"] })] }), confirming && (_jsx(Dialog, { title: "Sign out of all devices?", onClose: () => setConfirming(false), children: _jsxs("div", { className: "stack", children: [_jsx("p", { style: { margin: 0 }, children: "You'll be signed out here and on every other phone and browser. You can sign in again straight away." }), _jsxs("div", { className: "row", style: { justifyContent: "flex-end", gap: 8 }, children: [_jsx("button", { type: "button", className: "btn btn-ghost", onClick: () => setConfirming(false), children: "Cancel" }), _jsx("button", { type: "button", className: "btn btn-danger", disabled: busy, onClick: signOutEverywhere, children: busy ? "Signing out…" : "Sign out everywhere" })] })] }) }))] }));
}
function EditDialog({ data, onClose, onSaved }) {
    const toast = useToast();
    const [f, setF] = useState({ first_name: data.first_name, last_name: data.last_name, username: data.username, mobile: data.mobile });
    const [saving, setSaving] = useState(false);
    const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
    async function save(e) {
        e.preventDefault();
        setSaving(true);
        try {
            await postJSON("/api/profile", f);
            toast("Profile updated.", "success");
            onSaved();
        }
        catch (err) {
            toast(err instanceof Error ? err.message : "Could not save profile", "danger");
            setSaving(false);
        }
    }
    return (_jsx(Dialog, { title: "Edit profile", onClose: onClose, children: _jsxs("form", { onSubmit: save, className: "stack", children: [_jsxs("div", { className: "grid grid-2", children: [_jsxs("label", { className: "field", children: [_jsx("span", { className: "field-label", children: "First name" }), _jsx("input", { className: "input", required: true, value: f.first_name, onChange: set("first_name") })] }), _jsxs("label", { className: "field", children: [_jsx("span", { className: "field-label", children: "Last name" }), _jsx("input", { className: "input", value: f.last_name, onChange: set("last_name") })] })] }), _jsxs("label", { className: "field", children: [_jsx("span", { className: "field-label", children: "Username" }), _jsx("input", { className: "input", value: f.username, onChange: set("username") })] }), _jsxs("label", { className: "field", children: [_jsx("span", { className: "field-label", children: "Mobile" }), _jsx("input", { className: "input", inputMode: "tel", value: f.mobile, onChange: set("mobile"), placeholder: "+91 98765 43210" })] }), _jsxs("div", { className: "row", style: { justifyContent: "flex-end", gap: 8 }, children: [_jsx("button", { type: "button", className: "btn btn-ghost", onClick: onClose, children: "Cancel" }), _jsx("button", { type: "submit", className: "btn btn-primary", disabled: saving, children: saving ? "Saving…" : "Save changes" })] })] }) }));
}
function Fact({ icon: Icon, label, value, mono }) {
    return (_jsxs("div", { children: [_jsxs("dt", { children: [_jsx(Icon, { size: 14 }), " ", label] }), _jsx("dd", { className: mono ? "num" : undefined, children: value || _jsx("span", { className: "muted", children: "Not provided" }) })] }));
}
function DemandSummary() {
    const o = useAsync((s) => getJSON("/api/my_orders", s));
    const list = o.data ?? [];
    const active = list.filter((x) => ["Pending", "Accepted", "Out for Delivery"].includes(x.status)).length;
    const done = list.filter((x) => x.status === "Delivered");
    const kld = done.reduce((a, x) => a + (Number(x.quantity_kld) || 0), 0);
    return (_jsxs("section", { className: "card", children: [_jsxs("header", { className: "card-head", children: [_jsxs("div", { children: [_jsx("h2", { children: "Your water orders" }), _jsx("p", { children: "Lifetime activity for this account" })] }), _jsx("a", { className: "btn btn-sm btn-ghost", href: "/track", children: "All orders" })] }), _jsxs("div", { className: "mini-stats", children: [_jsx(Mini, { icon: ClipboardList, tone: "blue", label: "Orders placed", value: num(list.length) }), _jsx(Mini, { icon: Truck, tone: "amber", label: "In progress", value: num(active) }), _jsx(Mini, { icon: CircleCheck, tone: "teal", label: "Delivered", value: num(done.length) }), _jsx(Mini, { icon: Droplets, tone: "sky", label: "Water received", value: num(kld), unit: "KLD" })] }), list.length ? (_jsx("ul", { className: "list", children: list.slice(0, 5).map((x) => (_jsxs("li", { className: "list-row row-between", children: [_jsxs("span", { children: [_jsx("strong", { className: "num", style: { fontSize: 13.5 }, children: x.order_id }), _jsxs("span", { className: "muted", style: { display: "block", fontSize: 12.5 }, children: [num(x.quantity_kld), " KLD \u00B7 ", x.stp_name, " \u00B7 ", when(x.created_at)] })] }), _jsx(StatusBadge, { status: x.status })] }, x.order_id))) })) : !o.loading && _jsx(Empty, { icon: ClipboardList, title: "No orders yet", children: "Orders you place appear here." })] }));
}
function PlantCard({ plant, onSaved }) {
    const [editing, setEditing] = useState(false);
    if (!plant)
        return _jsx("div", { className: "card", children: _jsx(Empty, { icon: Factory, title: "No plant linked", children: "This account isn't linked to a treatment plant yet." }) });
    const total = (Number(plant.total_capacity_mld) || 0) * 1000;
    const avail = (Number(plant.available_capacity_mld) || 0) * 1000;
    return (_jsxs("section", { className: "card org-card", children: [_jsxs("div", { className: "org-body", children: [_jsxs("header", { className: "card-head", style: { borderBottom: 0, padding: "18px 20px 6px" }, children: [_jsxs("div", { children: [_jsx("h2", { children: plant.stp_name }), _jsx("p", { className: "num", children: plant.stp_id })] }), _jsxs("div", { className: "row wrap", style: { gap: 8 }, children: [_jsxs("span", { className: "role-chip", "data-tone": "teal", children: [plant.quality_grade || "General", " grade"] }), _jsxs("button", { type: "button", className: "btn btn-sm btn-secondary", onClick: () => setEditing(true), children: [_jsx(Pencil, { size: 15 }), " Edit details"] })] })] }), _jsxs("div", { className: "mini-stats", children: [_jsx(Mini, { icon: Gauge, tone: "teal", label: "Capacity", value: num(total), unit: "KLD" }), _jsx(Mini, { icon: Droplets, tone: "sky", label: "Available", value: num(avail), unit: "KLD" }), _jsx(Mini, { icon: Factory, tone: "violet", label: "Technology", value: plant.technology && plant.technology !== "Not Specified" ? plant.technology : "—", small: true }), _jsx(Mini, { icon: Building2, tone: "amber", label: "Treatment cost", value: plant.treatment_cost_per_kl != null ? `₹${num(plant.treatment_cost_per_kl, 1)}` : "—", unit: "/ KL" })] })] }), plant.latitude && plant.longitude && (_jsxs(MapFrame, { center: [plant.latitude, plant.longitude], zoom: 14, className: "org-map", children: [_jsx(InvalidateOnResize, {}), _jsx(Marker, { position: [plant.latitude, plant.longitude], icon: pinIcon("plant", "brand") })] })), editing && _jsx(PlantDialog, { plant: plant, onClose: () => setEditing(false), onSaved: () => { setEditing(false); onSaved(); } })] }));
}
function PlantDialog({ plant, onClose, onSaved }) {
    const toast = useToast();
    const kld = (mld) => (mld != null && Number.isFinite(Number(mld)) ? String(Math.round(Number(mld) * 1000 * 100) / 100) : "");
    const [f, setF] = useState({
        stp_name: plant.stp_name ?? "",
        technology: plant.technology && plant.technology !== "Not Specified" ? plant.technology : "",
        quality_grade: isGrade(plant.quality_grade) ? plant.quality_grade : "General",
        total_capacity_kld: kld(plant.total_capacity_mld),
        current_load_kld: kld(plant.current_load_mld ?? 0),
        treatment_cost_per_kl: plant.treatment_cost_per_kl != null ? String(plant.treatment_cost_per_kl) : "",
    });
    const [loc, setLoc] = useState(plant.latitude != null && plant.longitude != null ? { lat: plant.latitude, lon: plant.longitude, label: "Current location" } : null);
    const [saving, setSaving] = useState(false);
    const set = (k) => (e) => setF((x) => ({ ...x, [k]: e.target.value }));
    const total = Number(f.total_capacity_kld), load = Number(f.current_load_kld);
    const problem = !f.stp_name.trim() ? "Enter the plant name." :
        !f.technology.trim() ? "Describe the treatment technology." :
            !(total > 0) ? "Capacity must be greater than zero." :
                f.current_load_kld === "" || load < 0 ? "Enter the current load (0 or more)." :
                    load > total ? "Current load can't exceed capacity." :
                        f.treatment_cost_per_kl === "" || Number(f.treatment_cost_per_kl) < 0 ? "Enter the treatment cost." :
                            !loc ? "Place the plant on the map." : null;
    async function save(e) {
        e.preventDefault();
        if (problem)
            return toast(problem, "danger");
        setSaving(true);
        try {
            await postJSON("/api/stp/details", { stp_id: plant.stp_id, ...f, latitude: loc.lat, longitude: loc.lon });
            toast("Plant details saved.", "success");
            onSaved();
        }
        catch (err) {
            toast(err instanceof Error ? err.message : "Could not save", "danger");
            setSaving(false);
        }
    }
    return (_jsx(Dialog, { title: "Edit plant details", onClose: onClose, children: _jsxs("form", { onSubmit: save, className: "stack", autoComplete: "off", children: [_jsxs("label", { className: "field", children: [_jsx("span", { className: "field-label", children: "Plant name" }), _jsx("input", { className: "input", required: true, value: f.stp_name, onChange: set("stp_name") })] }), _jsxs("div", { className: "plant-edit-grid", children: [_jsxs("label", { className: "field", children: [_jsx("span", { className: "field-label", children: "Technology" }), _jsx("input", { className: "input", required: true, value: f.technology, onChange: set("technology"), placeholder: "e.g. 450 KLD SBR" })] }), _jsxs("label", { className: "field", children: [_jsx("span", { className: "field-label", children: "Quality grade" }), _jsx("select", { className: "select", value: f.quality_grade, onChange: set("quality_grade"), children: GRADES.map((g) => _jsx("option", { children: g }, g)) })] }), _jsxs("label", { className: "field", children: [_jsx("span", { className: "field-label", children: "Total capacity (KLD)" }), _jsx("input", { className: "input num", required: true, type: "number", min: "0", step: "any", inputMode: "decimal", value: f.total_capacity_kld, onChange: set("total_capacity_kld") })] }), _jsxs("label", { className: "field", children: [_jsx("span", { className: "field-label", children: "Current load (KLD)" }), _jsx("input", { className: "input num", required: true, type: "number", min: "0", step: "any", inputMode: "decimal", value: f.current_load_kld, onChange: set("current_load_kld") })] }), _jsxs("label", { className: "field", children: [_jsx("span", { className: "field-label", children: "Treatment cost (\u20B9 / KL)" }), _jsx("input", { className: "input num", required: true, type: "number", min: "0", step: "any", inputMode: "decimal", value: f.treatment_cost_per_kl, onChange: set("treatment_cost_per_kl") })] })] }), _jsxs("div", { className: "field", children: [_jsx("span", { className: "field-label", children: "Location" }), _jsx(LocationPicker, { value: loc, onChange: setLoc })] }), _jsxs("div", { className: "row", style: { justifyContent: "flex-end", gap: 8 }, children: [_jsx("button", { type: "button", className: "btn btn-ghost", onClick: onClose, children: "Cancel" }), _jsx("button", { type: "submit", className: "btn btn-primary", disabled: saving, children: saving ? "Saving…" : "Save details" })] })] }) }));
}
function OperatorCard({ op }) {
    if (!op)
        return _jsx("div", { className: "card", children: _jsx(Empty, { icon: Truck, title: "No operator record", children: "This account isn't linked to a tanker registration." }) });
    const lat = Number(op.latitude), lon = Number(op.longitude);
    return (_jsxs("section", { className: "card org-card", children: [_jsxs("div", { className: "org-body", children: [_jsxs("header", { className: "card-head", style: { borderBottom: 0, padding: "18px 20px 6px" }, children: [_jsxs("div", { children: [_jsx("h2", { children: op.operator_name }), _jsxs("p", { className: "num", children: [op.operator_id, " \u00B7 ", op.operator_type === "contracted" ? "Contracted partner" : "Independent operator"] })] }), _jsx(StatusBadge, { status: String(op.verification_status || "pending") })] }), _jsxs("div", { className: "mini-stats", children: [_jsx(Mini, { icon: Truck, tone: "violet", label: "Fleet size", value: num(op.operational_tankers), unit: "tankers" }), _jsx(Mini, { icon: Radar, tone: "sky", label: "Service radius", value: op.service_radius_km ? num(op.service_radius_km) : "—", unit: "km" }), _jsx(Mini, { icon: Droplets, tone: "teal", label: "Water type", value: String(op.water_type_supported || "—"), small: true }), _jsx(Mini, { icon: MapPin, tone: "amber", label: "Base area", value: `${op.area || "—"}${op.pincode ? ` · ${op.pincode}` : ""}`, small: true })] })] }), Number.isFinite(lat) && lat !== 0 && (_jsxs(MapFrame, { center: [lat, lon], zoom: 13, className: "org-map", children: [_jsx(InvalidateOnResize, {}), _jsx(Marker, { position: [lat, lon], icon: pinIcon("truck", "ink") })] }))] }));
}
function Mini({ icon: Icon, tone, label, value, unit, small }) {
    return (_jsxs("div", { className: "mini", children: [_jsx("span", { className: "mini-icon", "data-tone": tone, children: _jsx(Icon, { size: 16 }) }), _jsxs("div", { style: { minWidth: 0 }, children: [_jsx("div", { className: "stat-label", children: label }), _jsxs("div", { className: small ? "mini-value small" : "mini-value num", children: [value, unit && _jsx("small", { children: unit })] })] })] }));
}
function OcemsFeedCard() {
    const toast = useToast();
    const c = useAsync((s) => getJSON("/api/ocems/connection", s));
    const [open, setOpen] = useState(false);
    const active = c.data?.active ?? null;
    async function disconnect() {
        if (!window.confirm("Disconnect the live OCEMS feed? Your OCEMS page will show no readings until you connect again."))
            return;
        try {
            await postJSON("/api/ocems/connection/remove", {});
            toast("Live feed disconnected.", "success");
            c.reload();
        }
        catch (err) {
            toast(err instanceof Error ? err.message : "Could not disconnect", "danger");
        }
    }
    return (_jsxs("section", { className: "card", children: [_jsxs("header", { className: "card-head", children: [_jsxs("div", { children: [_jsx("h2", { children: "OCEMS live feed" }), _jsx("p", { children: "Connect your plant's online monitoring system so quality readings update on their own" })] }), c.data && (_jsxs("button", { type: "button", className: "btn btn-sm btn-secondary", onClick: () => setOpen(true), children: [_jsx(KeyRound, { size: 15 }), " ", active ? "Change key" : "Connect"] }))] }), _jsx("div", { className: "ocems-feed", children: c.loading && !c.data ? _jsx(SkeletonRows, { rows: 2 }) : c.error ? _jsx(Notice, { tone: "danger", children: c.error }) : (_jsx(_Fragment, { children: active ? (_jsx(ConnectionRow, { conn: active, action: _jsxs("button", { type: "button", className: "btn btn-sm btn-ghost", onClick: disconnect, children: [_jsx(Unplug, { size: 15 }), " Disconnect"] }) })) : (_jsx(Empty, { icon: Wifi, title: "No live feed connected", children: "Paste the OCEMS data link from your vendor (or the platform URL and API key). ReFlow checks that it returns readings and starts using it straight away." })) })) }), open && c.data && (_jsx(ConnectDialog, { providers: c.data.providers, onClose: () => setOpen(false), onSaved: () => { setOpen(false); c.reload(); } }))] }));
}
function ConnectionRow({ conn, action }) {
    return (_jsxs("div", { className: "feed-row", children: [_jsx("span", { className: "mini-icon", "data-tone": "teal", children: _jsx(Wifi, { size: 16 }) }), _jsxs("div", { className: "feed-main", children: [_jsxs("div", { className: "row wrap", style: { gap: 8 }, children: [_jsx("strong", { children: "Connected" }), _jsx("span", { className: "badge", "data-tone": "success", children: "Live" })] }), _jsxs("div", { className: "feed-meta", children: [_jsx("span", { className: "num", children: conn.base_url.replace("https://", "") }), " \u00B7 ", conn.provider_label, " \u00B7 ", conn.key_hint ? _jsxs(_Fragment, { children: ["key ", _jsx("span", { className: "num", children: conn.key_hint })] }) : "public link"] }), _jsx("div", { className: "feed-meta", children: conn.test_message }), _jsxs("div", { className: "feed-meta", children: ["Connected ", when(conn.submitted_at)] })] }), action] }));
}
function ConnectDialog({ providers, onClose, onSaved }) {
    const toast = useToast();
    const [provider, setProvider] = useState(providers[0]?.id ?? "trata");
    const [baseUrl, setBaseUrl] = useState("");
    const [apiKey, setApiKey] = useState("");
    const [saving, setSaving] = useState(false);
    const suffix = providers.find((x) => x.id === provider)?.host_suffix ?? "";
    async function save(e) {
        e.preventDefault();
        setSaving(true);
        try {
            await postJSON("/api/ocems/connection", { provider, base_url: baseUrl, api_key: apiKey });
            toast("Connected. Live OCEMS readings are now in use.", "success");
            onSaved();
        }
        catch (err) {
            toast(err instanceof Error ? err.message : "Could not connect", "danger");
            setSaving(false);
        }
    }
    return (_jsx(Dialog, { title: "Connect OCEMS live feed", onClose: onClose, children: _jsxs("form", { onSubmit: save, className: "stack", autoComplete: "off", children: [providers.length > 1 && (_jsxs("label", { className: "field", children: [_jsx("span", { className: "field-label", children: "Vendor" }), _jsx("select", { className: "input", value: provider, onChange: (e) => setProvider(e.target.value), children: providers.map((x) => _jsx("option", { value: x.id, children: x.label }, x.id)) })] })), providers.length === 1 && _jsxs("p", { className: "muted", style: { margin: 0, fontSize: 13 }, children: ["Vendor: ", providers[0].label] }), _jsxs("label", { className: "field", children: [_jsx("span", { className: "field-label", children: "OCEMS data link or platform URL" }), _jsx("input", { className: "input", required: true, value: baseUrl, onChange: (e) => setBaseUrl(e.target.value), placeholder: `https://yoursite${suffix}/api/data/single?…`, inputMode: "url", spellCheck: false }), _jsx("span", { className: "field-hint", children: "If your link already contains the key, paste it in full and leave the API key empty." })] }), _jsxs("label", { className: "field", children: [_jsxs("span", { className: "field-label", children: ["API key ", _jsx("span", { className: "muted", children: "(optional)" })] }), _jsx("input", { className: "input", type: "password", value: apiKey, onChange: (e) => setApiKey(e.target.value), spellCheck: false, autoComplete: "new-password" })] }), _jsxs("p", { className: "muted", style: { margin: 0, fontSize: 12.5, display: "flex", gap: 6 }, children: [_jsx(ShieldCheck, { size: 14, style: { flex: "0 0 14px", marginTop: 2 } }), "ReFlow checks that the link returns OCEMS data before saving it. The key (or the link holding it) is stored encrypted and only its last four characters are ever shown."] }), _jsxs("div", { className: "row", style: { justifyContent: "flex-end", gap: 8 }, children: [_jsx("button", { type: "button", className: "btn btn-ghost", onClick: onClose, children: "Cancel" }), _jsx("button", { type: "submit", className: "btn btn-primary", disabled: saving, children: saving ? "Checking…" : "Check and connect" })] })] }) }));
}
