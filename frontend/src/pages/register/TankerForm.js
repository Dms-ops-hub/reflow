import { jsxs as _jsxs, jsx as _jsx, Fragment as _Fragment } from "react/jsx-runtime";
import { useState } from "react";
import { ArrowRight, Building2, Minus, Plus, ShieldCheck, Truck } from "lucide-react";
import { LocationPicker } from "../../components/LocationPicker";
import { Notice, Spinner } from "../../components/ui";
import { submitForm } from "../../lib/api";
import { Checklist, digits, EMAIL_RE, Field, PHONE_RE, RegisterHero, RegisterShell, Section, SuccessView, ConsentCheck } from "./shared";
const CAPACITIES = [5, 6, 8, 10, 12, 16, 20];
const RADII = [2, 5, 7, 9, 10, 15];
const WATER = [{ v: "treated", l: "Treated water" }, { v: "fresh", l: "Fresh water" }, { v: "general", l: "General" }];
// Loose on purpose: the server only requires a unique, non-empty number (BH-series plates differ).
const REG_RE = /^[A-Z0-9][A-Z0-9 -]{4,14}$/;
const blank = () => ({ reg: "", cap: "", model: "" });
export default function TankerForm({ variant }) {
    const contracted = variant === "contracted";
    const [f, setF] = useState({
        operator_name: "", phone: "", email: "", area: "", pincode: "", water_type: "", radius: "",
        contract_id: "", contract_start: "", contract_end: "",
    });
    const [loc, setLoc] = useState(null);
    const [fleet, setFleet] = useState([blank()]);
    const [tried, setTried] = useState(false);
    const [agreed, setAgreed] = useState(false);
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState(null);
    const [done, setDone] = useState(null);
    const set = (k) => (e) => setF((x) => ({ ...x, [k]: e.target.value }));
    const setV = (i, k, v) => setFleet((list) => list.map((x, j) => (j === i ? { ...x, [k]: v } : x)));
    const resize = (n) => setFleet((list) => (n > list.length ? [...list, ...Array.from({ length: n - list.length }, blank)] : list.slice(0, n)));
    const regs = fleet.map((v) => v.reg.trim().toUpperCase());
    const dupes = new Set(regs.filter((r, i) => r && regs.indexOf(r) !== i));
    const vErr = fleet.map((v) => ({
        reg: !v.reg.trim() ? "Required" : !REG_RE.test(v.reg.trim().toUpperCase()) ? "Check the registration number" : dupes.has(v.reg.trim().toUpperCase()) ? "Duplicate number" : false,
        cap: !v.cap && "Required",
        model: !v.model.trim() && "Required",
    }));
    const errors = {
        operator_name: !f.operator_name.trim() && "Enter your full name.",
        phone: !PHONE_RE.test(f.phone) && "Enter a 10-digit mobile number.",
        email: !EMAIL_RE.test(f.email) && "Enter a valid email address.",
        area: !contracted && !f.area.trim() && "Enter your operating area.",
        pincode: !contracted && !/^\d{6}$/.test(f.pincode) && "Enter a 6-digit pincode.",
        water_type: !contracted && !f.water_type && "Choose a water type.",
        radius: !contracted && !f.radius && "Choose a service radius.",
        contract_id: contracted && !f.contract_id.trim() && "Enter your contract ID.",
        contract_start: contracted && !f.contract_start && "Choose a start date.",
        contract_end: contracted && (!f.contract_end ? "Choose an end date." : f.contract_start && f.contract_end < f.contract_start ? "End date is before the start date." : false),
        location: !loc && "Place your base on the map.",
        fleet: vErr.some((e) => e.reg || e.cap || e.model) && "Complete every vehicle.",
        consent: !agreed && "Tick the box to confirm and agree before submitting.",
    };
    const valid = Object.values(errors).every((e) => !e);
    const show = (k) => tried && errors[k];
    async function submit(e) {
        e.preventDefault();
        setTried(true);
        setError(null);
        if (!valid) {
            document.querySelector("[aria-invalid='true'], .picker[data-invalid]")?.scrollIntoView({ behavior: "smooth", block: "center" });
            return;
        }
        const body = new FormData();
        body.append("operator_name", f.operator_name.trim());
        body.append("phone", f.phone);
        body.append("email", f.email.trim());
        body.append("accept_terms", agreed ? "yes" : "");
        body.append("latitude", String(loc.lat));
        body.append("longitude", String(loc.lon));
        body.append("operational_tankers", String(fleet.length));
        if (contracted) {
            body.append("contract_id", f.contract_id.trim());
            body.append("contract_start", f.contract_start);
            body.append("contract_end", f.contract_end);
        }
        else {
            body.append("area", f.area.trim());
            body.append("pincode", f.pincode);
            body.append("water_type", f.water_type);
            body.append("radius", f.radius);
        }
        fleet.forEach((v) => {
            body.append("vehicle_registration_no[]", v.reg.trim().toUpperCase());
            body.append("vehicle_capacity[]", v.cap);
            body.append("vehicle_model[]", v.model.trim());
        });
        setSaving(true);
        try {
            setDone(await submitForm(`/tanker/register/${variant}`, body));
            window.scrollTo({ top: 0, behavior: "smooth" });
        }
        catch (err) {
            setError(err instanceof Error ? err.message : "Registration failed. Please try again.");
        }
        finally {
            setSaving(false);
        }
    }
    const title = contracted ? "Contracted partner" : "Independent operator";
    if (done) {
        return (_jsx(RegisterShell, { title: title, subtitle: "Tanker partner onboarding", children: _jsxs(SuccessView, { tone: contracted ? "violet" : "sky", title: "Registration received", idLabel: "Operator ID", id: done.operator_id, actions: _jsxs(_Fragment, { children: [_jsx("a", { className: "btn btn-secondary", href: "/tanker/status", children: "Check status" }), _jsxs("a", { className: "btn btn-primary", href: "/signup", children: ["Create your account ", _jsx(ArrowRight, {})] })] }), children: [_jsxs("p", { children: ["Your ", done.operator_type.toLowerCase(), " application and ", fleet.length, " vehicle", fleet.length === 1 ? "" : "s", " are pending verification."] }), _jsx("p", { className: "muted", children: "Use your operator ID or registered phone number to check the status." })] }) }));
    }
    const totalKl = fleet.reduce((a, v) => a + (Number(v.cap) || 0), 0);
    return (_jsxs(RegisterShell, { title: title, subtitle: "Tanker partner onboarding", back: { href: "/tanker/register", label: "All options" }, children: [_jsx(RegisterHero, { tone: contracted ? "violet" : "sky", icon: contracted ? Building2 : Truck, eyebrow: "Tanker partners", title: contracted ? "Register your contracted fleet" : "Join as an independent operator", children: contracted
                    ? "Link your Purvankara contract and register each tanker so pickups can be assigned to your fleet."
                    : "Tell us where you operate and which tankers you run — we'll send pickup offers within your service radius." }), _jsxs("div", { className: "reg-layout", children: [_jsxs("form", { className: "card reg-form", onSubmit: submit, noValidate: true, children: [_jsx(Section, { n: 1, title: "Operator", hint: "The person or business we contact", children: _jsxs("div", { className: "grid grid-2", children: [_jsx(Field, { label: contracted ? "Operator / company name" : "Full name", required: true, error: show("operator_name"), wide: true, children: _jsx("input", { className: "input", value: f.operator_name, onChange: set("operator_name"), "aria-invalid": !!show("operator_name"), autoComplete: "name" }) }), _jsx(Field, { label: "Mobile number", required: true, error: show("phone"), children: _jsxs("div", { className: "input-prefix", children: [_jsx("span", { children: "+91" }), _jsx("input", { className: "input num", style: { paddingLeft: 44 }, inputMode: "numeric", maxLength: 10, value: f.phone, onChange: (e) => setF((x) => ({ ...x, phone: digits(e.target.value) })), "aria-invalid": !!show("phone"), autoComplete: "tel-national" })] }) }), _jsx(Field, { label: "Email", required: true, error: show("email"), children: _jsx("input", { className: "input", type: "email", value: f.email, onChange: set("email"), "aria-invalid": !!show("email"), autoComplete: "email" }) })] }) }), contracted ? (_jsx(Section, { n: 2, title: "Contract", hint: "As printed on your Purvankara agreement", children: _jsxs("div", { className: "grid grid-3", children: [_jsx(Field, { label: "Contract ID", required: true, error: show("contract_id"), children: _jsx("input", { className: "input num", value: f.contract_id, onChange: set("contract_id"), "aria-invalid": !!show("contract_id") }) }), _jsx(Field, { label: "Start date", required: true, error: show("contract_start"), children: _jsx("input", { className: "input", type: "date", value: f.contract_start, onChange: set("contract_start"), "aria-invalid": !!show("contract_start") }) }), _jsx(Field, { label: "End date", required: true, error: show("contract_end"), children: _jsx("input", { className: "input", type: "date", value: f.contract_end, min: f.contract_start || undefined, onChange: set("contract_end"), "aria-invalid": !!show("contract_end") }) })] }) })) : (_jsxs(Section, { n: 2, title: "Service", hint: "Where and what you can deliver", children: [_jsxs("div", { className: "grid grid-2", children: [_jsx(Field, { label: "Operating area", required: true, error: show("area"), children: _jsx("input", { className: "input", value: f.area, onChange: set("area"), "aria-invalid": !!show("area"), placeholder: "e.g. Whitefield" }) }), _jsx(Field, { label: "Pincode", required: true, error: show("pincode"), children: _jsx("input", { className: "input num", inputMode: "numeric", maxLength: 6, value: f.pincode, onChange: (e) => setF((x) => ({ ...x, pincode: digits(e.target.value) })), "aria-invalid": !!show("pincode") }) })] }), _jsxs("div", { className: "field mt-12", children: [_jsxs("span", { className: "field-label", children: ["Water type", _jsx("span", { className: "req", children: " *" })] }), _jsx("div", { className: "choice-pills", role: "radiogroup", "aria-invalid": !!show("water_type"), children: WATER.map((w) => (_jsx("button", { type: "button", role: "radio", "aria-checked": f.water_type === w.v, onClick: () => setF((x) => ({ ...x, water_type: w.v })), children: w.l }, w.v))) }), show("water_type") && _jsx("span", { className: "field-error", children: errors.water_type })] }), _jsxs("div", { className: "field mt-12", children: [_jsxs("span", { className: "field-label", children: ["Service radius", _jsx("span", { className: "req", children: " *" })] }), _jsx("div", { className: "choice-pills", role: "radiogroup", "aria-invalid": !!show("radius"), children: RADII.map((r) => (_jsxs("button", { type: "button", role: "radio", "aria-checked": f.radius === String(r), onClick: () => setF((x) => ({ ...x, radius: String(r) })), children: [r, " km"] }, r))) }), show("radius") && _jsx("span", { className: "field-error", children: errors.radius })] })] })), _jsxs(Section, { n: 3, title: "Base location", hint: "Where your tankers usually start \u2014 offers are matched from here", children: [_jsx(LocationPicker, { value: loc, onChange: setLoc, icon: "truck", invalid: !!show("location") }), show("location") && _jsx("span", { className: "field-error", children: errors.location })] }), _jsxs(Section, { n: 4, title: "Fleet", hint: "One row per tanker, up to 15", children: [_jsxs("div", { className: "fleet-count", children: [_jsx("span", { className: "field-label", children: "Operational tankers" }), _jsxs("div", { className: "stepper", children: [_jsx("button", { type: "button", className: "btn btn-secondary btn-icon btn-sm", onClick: () => resize(Math.max(1, fleet.length - 1)), disabled: fleet.length <= 1, "aria-label": "Remove a tanker", children: _jsx(Minus, {}) }), _jsx("span", { className: "num", children: fleet.length }), _jsx("button", { type: "button", className: "btn btn-secondary btn-icon btn-sm", onClick: () => resize(Math.min(15, fleet.length + 1)), disabled: fleet.length >= 15, "aria-label": "Add a tanker", children: _jsx(Plus, {}) })] }), _jsx("span", { className: "muted num", children: totalKl ? `${totalKl} KL total capacity` : "" })] }), _jsx("div", { className: "vehicle-rows", children: fleet.map((v, i) => (_jsxs("div", { className: "vehicle-row", children: [_jsx("span", { className: "vehicle-n num", children: i + 1 }), _jsx(Field, { label: "Registration no.", required: true, error: tried && vErr[i].reg, children: _jsx("input", { className: "input num plate-input", value: v.reg, onChange: (e) => setV(i, "reg", e.target.value.toUpperCase()), placeholder: "KA-01-AB-1234", "aria-invalid": !!(tried && vErr[i].reg) }) }), _jsx(Field, { label: "Capacity", required: true, error: tried && vErr[i].cap, children: _jsxs("select", { className: "select", value: v.cap, onChange: (e) => setV(i, "cap", e.target.value), "aria-invalid": !!(tried && vErr[i].cap), children: [_jsx("option", { value: "", children: "KL\u2026" }), CAPACITIES.map((c) => _jsxs("option", { value: c, children: [c, " KL"] }, c))] }) }), _jsx(Field, { label: "Model", required: true, error: tried && vErr[i].model, children: _jsx("input", { className: "input", value: v.model, onChange: (e) => setV(i, "model", e.target.value), placeholder: "e.g. Tata 709", "aria-invalid": !!(tried && vErr[i].model) }) })] }, i))) })] }), _jsxs(ConsentCheck, { checked: agreed, onChange: setAgreed, error: show("consent"), children: ["The details above are accurate and every vehicle has valid registration, insurance, PUC and permits. I agree to the ", _jsx("a", { href: "/terms", target: "_blank", rel: "noopener", children: "Terms of Use" }), " and have read the ", _jsx("a", { href: "/privacy", target: "_blank", rel: "noopener", children: "Privacy Policy" }), "."] }), error && _jsx("div", { style: { padding: "0 24px" }, children: _jsx(Notice, { tone: "danger", children: error }) }), _jsxs("footer", { className: "reg-foot", children: [_jsxs("span", { className: "muted", children: [_jsx(ShieldCheck, { size: 14 }), " Applications are verified before offers start."] }), _jsxs("button", { className: "btn btn-primary btn-lg", disabled: saving, children: [saving && _jsx(Spinner, {}), " Submit application ", _jsx(ArrowRight, {})] })] })] }), _jsxs("aside", { className: "reg-aside", children: [_jsx(Checklist, { items: [
                                    { label: "Operator details", done: !errors.operator_name && !errors.phone && !errors.email },
                                    contracted
                                        ? { label: "Contract", done: !errors.contract_id && !errors.contract_start && !errors.contract_end }
                                        : { label: "Service area", done: !errors.area && !errors.pincode && !errors.water_type && !errors.radius },
                                    { label: "Base location", done: !!loc },
                                    { label: `Fleet (${fleet.length})`, done: !errors.fleet },
                                ] }), _jsxs("div", { className: "card reg-next", children: [_jsx("strong", { children: "What happens next" }), _jsxs("ol", { children: [_jsx("li", { children: "The team verifies your details and vehicles." }), _jsx("li", { children: "Track approval with your operator ID." }), _jsx("li", { children: "Create an account to start receiving pickup offers." })] })] })] })] })] }));
}
