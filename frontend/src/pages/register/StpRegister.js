import { jsx as _jsx, jsxs as _jsxs, Fragment as _Fragment } from "react/jsx-runtime";
import { useState } from "react";
import { ArrowRight, Factory, Gauge, ShieldCheck } from "lucide-react";
import { LocationPicker } from "../../components/LocationPicker";
import { Notice, Spinner } from "../../components/ui";
import { submitForm } from "../../lib/api";
import { GRADES } from "../../lib/grades";
import { Checklist, digits, EMAIL_RE, Field, PHONE_RE, RegisterHero, RegisterShell, Section, SuccessView, ConsentCheck } from "./shared";
export default function StpRegister() {
    const [f, setF] = useState({
        owner_name: "", phone: "", email: "", company_name: "",
        stp_name: "", technology: "", quality_grade: "",
        total_capacity_kld: "", current_load_kld: "", treatment_cost_per_kl: "",
    });
    const [loc, setLoc] = useState(null);
    const [tried, setTried] = useState(false);
    const [agreed, setAgreed] = useState(false);
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState(null);
    const [done, setDone] = useState(null);
    const set = (k) => (e) => setF((x) => ({ ...x, [k]: e.target.value }));
    const total = Number(f.total_capacity_kld), load = Number(f.current_load_kld);
    const errors = {
        owner_name: !f.owner_name.trim() && "Enter the owner's name.",
        phone: !PHONE_RE.test(f.phone) && "Enter a 10-digit mobile number.",
        email: !EMAIL_RE.test(f.email) && "Enter a valid email address.",
        stp_name: !f.stp_name.trim() && "Enter the plant name.",
        technology: !f.technology.trim() && "Describe the treatment technology.",
        quality_grade: !f.quality_grade && "Choose a quality grade.",
        total_capacity_kld: !(total > 0) && "Capacity must be greater than zero.",
        current_load_kld: (f.current_load_kld === "" || load < 0) ? "Enter the current load (0 or more)." : load > total ? "Load can't exceed capacity." : false,
        treatment_cost_per_kl: f.treatment_cost_per_kl === "" && "Enter the treatment cost.",
        location: !loc && "Place the plant on the map.",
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
        Object.entries(f).forEach(([k, v]) => body.append(k, v.trim()));
        body.append("accept_terms", agreed ? "yes" : "");
        body.append("latitude", String(loc.lat));
        body.append("longitude", String(loc.lon));
        setSaving(true);
        try {
            setDone(await submitForm("/stp/register", body));
            window.scrollTo({ top: 0, behavior: "smooth" });
        }
        catch (err) {
            setError(err instanceof Error ? err.message : "Registration failed. Please try again.");
        }
        finally {
            setSaving(false);
        }
    }
    if (done) {
        return (_jsx(RegisterShell, { title: "Register a plant", subtitle: "Treatment plant onboarding", children: _jsxs(SuccessView, { tone: "teal", title: `${done.stp_name} is registered`, idLabel: "Registration ID", id: done.registration_id, actions: _jsxs(_Fragment, { children: [_jsx("a", { className: "btn btn-secondary", href: "/", children: "Back to home" }), _jsxs("a", { className: "btn btn-primary", href: "/signup", children: ["Create your account ", _jsx(ArrowRight, {})] })] }), children: [_jsx("p", { children: "An administrator will verify the plant details. Once approved, the plant appears on the network and can receive orders." }), _jsx("p", { className: "muted", children: "Keep the registration ID for any follow-up with the team." })] }) }));
    }
    return (_jsxs(RegisterShell, { title: "Register a plant", subtitle: "Treatment plant onboarding", back: { href: "/", label: "Home" }, children: [_jsx(RegisterHero, { tone: "teal", icon: Factory, eyebrow: "Plant operators", title: "Put your treated water to work", children: "Register your sewage treatment plant to list available capacity, receive orders from demand sites and report water quality." }), _jsxs("div", { className: "reg-layout", children: [_jsxs("form", { className: "card reg-form", onSubmit: submit, noValidate: true, children: [_jsx(Section, { n: 1, title: "Owner", hint: "Who we contact about this plant", children: _jsxs("div", { className: "grid grid-2", children: [_jsx(Field, { label: "Owner name", required: true, error: show("owner_name"), children: _jsx("input", { className: "input", value: f.owner_name, onChange: set("owner_name"), "aria-invalid": !!show("owner_name"), autoComplete: "name" }) }), _jsx(Field, { label: "Company / organisation", hint: "Optional", children: _jsx("input", { className: "input", value: f.company_name, onChange: set("company_name"), autoComplete: "organization" }) }), _jsx(Field, { label: "Mobile number", required: true, error: show("phone"), children: _jsxs("div", { className: "input-prefix", children: [_jsx("span", { children: "+91" }), _jsx("input", { className: "input num", style: { paddingLeft: 44 }, inputMode: "numeric", maxLength: 10, value: f.phone, onChange: (e) => setF((x) => ({ ...x, phone: digits(e.target.value) })), "aria-invalid": !!show("phone"), autoComplete: "tel-national" })] }) }), _jsx(Field, { label: "Email", required: true, error: show("email"), children: _jsx("input", { className: "input", type: "email", value: f.email, onChange: set("email"), "aria-invalid": !!show("email"), autoComplete: "email" }) })] }) }), _jsx(Section, { n: 2, title: "Plant", hint: "How the plant appears on the network", children: _jsxs("div", { className: "grid grid-2", children: [_jsx(Field, { label: "Plant name", required: true, error: show("stp_name"), children: _jsx("input", { className: "input", value: f.stp_name, onChange: set("stp_name"), "aria-invalid": !!show("stp_name"), placeholder: "e.g. GreenFlow Hebbal STP" }) }), _jsx(Field, { label: "Technology", required: true, error: show("technology"), children: _jsx("input", { className: "input", value: f.technology, onChange: set("technology"), "aria-invalid": !!show("technology"), placeholder: "e.g. 450 KLD SBR" }) }), _jsx(Field, { label: "Quality grade", required: true, error: show("quality_grade"), children: _jsxs("select", { className: "select", value: f.quality_grade, onChange: set("quality_grade"), "aria-invalid": !!show("quality_grade"), children: [_jsx("option", { value: "", children: "Choose a grade\u2026" }), GRADES.map((g) => _jsx("option", { children: g }, g))] }) }), _jsx(Field, { label: "Treatment cost", required: true, error: show("treatment_cost_per_kl"), hint: "Per kilolitre", children: _jsxs("div", { className: "input-prefix", children: [_jsx("span", { children: "\u20B9" }), _jsx("input", { className: "input num", inputMode: "decimal", value: f.treatment_cost_per_kl, onChange: (e) => setF((x) => ({ ...x, treatment_cost_per_kl: e.target.value.replace(/[^\d.]/g, "") })), "aria-invalid": !!show("treatment_cost_per_kl") })] }) })] }) }), _jsxs(Section, { n: 3, title: "Capacity", hint: "Daily treated-water capacity and today's load", children: [_jsxs("div", { className: "grid grid-2", children: [_jsx(Field, { label: "Total capacity", required: true, error: show("total_capacity_kld"), children: _jsxs("div", { className: "input-suffix", children: [_jsx("input", { className: "input num", inputMode: "decimal", value: f.total_capacity_kld, onChange: (e) => setF((x) => ({ ...x, total_capacity_kld: e.target.value.replace(/[^\d.]/g, "") })), "aria-invalid": !!show("total_capacity_kld") }), _jsx("span", { children: "KLD" })] }) }), _jsx(Field, { label: "Current load", required: true, error: show("current_load_kld"), children: _jsxs("div", { className: "input-suffix", children: [_jsx("input", { className: "input num", inputMode: "decimal", value: f.current_load_kld, onChange: (e) => setF((x) => ({ ...x, current_load_kld: e.target.value.replace(/[^\d.]/g, "") })), "aria-invalid": !!show("current_load_kld") }), _jsx("span", { children: "KLD" })] }) })] }), total > 0 && load >= 0 && load <= total && (_jsxs("div", { className: "cap-preview", children: [_jsx(Gauge, { size: 15 }), _jsxs("span", { children: [_jsx("b", { className: "num", children: (total - load).toLocaleString("en-IN") }), " KLD would be available to the network"] }), _jsx("span", { className: "meter", "aria-hidden": "true", children: _jsx("span", { style: { width: `${(load / total) * 100}%` } }) })] }))] }), _jsxs(Section, { n: 4, title: "Location", hint: "Drop the pin exactly on the plant \u2014 tankers navigate here", children: [_jsx(LocationPicker, { value: loc, onChange: setLoc, invalid: !!show("location") }), show("location") && _jsx("span", { className: "field-error", children: errors.location })] }), _jsxs(ConsentCheck, { checked: agreed, onChange: setAgreed, error: show("consent"), children: ["I operate this plant or am authorised by its owner, the details above are accurate, and the plant holds the consents needed to supply treated water. I agree to the ", _jsx("a", { href: "/terms", target: "_blank", rel: "noopener", children: "Terms of Use" }), " and have read the ", _jsx("a", { href: "/privacy", target: "_blank", rel: "noopener", children: "Privacy Policy" }), "."] }), error && _jsx("div", { style: { padding: "0 24px" }, children: _jsx(Notice, { tone: "danger", children: error }) }), _jsxs("footer", { className: "reg-foot", children: [_jsxs("span", { className: "muted", children: [_jsx(ShieldCheck, { size: 14 }), " Details are reviewed before the plant goes live."] }), _jsxs("button", { className: "btn btn-primary btn-lg", disabled: saving, children: [saving && _jsx(Spinner, {}), " Submit registration ", _jsx(ArrowRight, {})] })] })] }), _jsxs("aside", { className: "reg-aside", children: [_jsx(Checklist, { items: [
                                    { label: "Owner details", done: !errors.owner_name && !errors.phone && !errors.email },
                                    { label: "Plant details", done: !errors.stp_name && !errors.technology && !errors.quality_grade && !errors.treatment_cost_per_kl },
                                    { label: "Capacity", done: !errors.total_capacity_kld && !errors.current_load_kld },
                                    { label: "Location", done: !!loc },
                                ] }), _jsxs("div", { className: "card reg-next", children: [_jsx("strong", { children: "What happens next" }), _jsxs("ol", { children: [_jsx("li", { children: "An administrator reviews your registration." }), _jsx("li", { children: "Once approved, your plant appears on the network map." }), _jsx("li", { children: "Create an account to manage orders, pricing and OCEMS reports." })] })] })] })] })] }));
}
