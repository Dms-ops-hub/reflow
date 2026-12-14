import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { useState } from "react";
import { ArrowRight, CircleCheck, CircleX, ClipboardCheck, FileSearch, Hourglass, Search, Send } from "lucide-react";
import { TankerArt } from "../../components/Fleet";
import { Notice, Spinner, StatusBadge } from "../../components/ui";
import { postJSON } from "../../lib/api";
import { Field, RegisterHero, RegisterShell } from "./shared";
const outcomeOf = (s) => {
    const v = s.toLowerCase();
    if (v === "approved" || v === "verified")
        return "approved";
    if (v === "rejected")
        return "rejected";
    return "pending";
};
export default function TankerStatus() {
    const [operatorId, setOperatorId] = useState("");
    const [phone, setPhone] = useState("");
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState(null);
    const [reg, setReg] = useState(null);
    async function submit(e) {
        e.preventDefault();
        setBusy(true);
        setError(null);
        try {
            const res = await postJSON("/api/tanker/status", { operator_id: operatorId, phone });
            setReg(res.operator);
        }
        catch (err) {
            setReg(null);
            setError(err instanceof Error ? err.message : "Lookup failed");
        }
        finally {
            setBusy(false);
        }
    }
    return (_jsxs(RegisterShell, { title: "Registration status", subtitle: "Tanker partner onboarding", back: { href: "/tanker/register", label: "All options" }, children: [_jsx(RegisterHero, { tone: "amber", icon: FileSearch, eyebrow: "Tanker partners", title: "Check your registration", children: "Enter the operator ID from your confirmation and the phone number you registered with." }), _jsxs("div", { className: "status-layout", children: [_jsxs("form", { className: "card card-pad status-form", onSubmit: submit, children: [_jsx(Field, { label: "Operator ID", required: true, children: _jsx("input", { className: "input num", value: operatorId, onChange: (e) => setOperatorId(e.target.value), placeholder: "e.g. OP-BLR-0001", autoComplete: "off", required: true }) }), _jsx(Field, { label: "Registered phone number", required: true, children: _jsx("input", { className: "input", type: "tel", inputMode: "numeric", value: phone, onChange: (e) => setPhone(e.target.value), placeholder: "10-digit mobile number", required: true }) }), error && _jsx(Notice, { tone: "danger", children: error }), _jsxs("button", { className: "btn btn-primary btn-block", type: "submit", disabled: busy || !operatorId.trim() || !phone.trim(), children: [busy ? _jsx(Spinner, {}) : _jsx(Search, {}), " Check status"] })] }), reg ? _jsx(Result, { reg: reg }) : (_jsxs("section", { className: "card status-idle", "aria-hidden": "true", children: [_jsx("div", { className: "status-idle-art", children: _jsx(TankerArt, { capacity: 14, active: true }) }), _jsxs("p", { children: ["Your application moves from ", _jsx("b", { children: "submitted" }), " to ", _jsx("b", { children: "under review" }), " to ", _jsx("b", { children: "approved" }), ". Once approved, create an account to start receiving pickup offers."] })] }))] })] }));
}
function Result({ reg }) {
    const outcome = outcomeOf(reg.verification_status);
    const steps = [
        { label: "Submitted", icon: Send, done: true },
        { label: "Under review", icon: Hourglass, done: outcome !== "pending", current: outcome === "pending" },
        outcome === "rejected"
            ? { label: "Not approved", icon: CircleX, done: true, bad: true }
            : { label: "Approved", icon: CircleCheck, done: outcome === "approved" },
    ];
    const registered = reg.registration_date
        ? new Date(reg.registration_date.replace(" ", "T")).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" })
        : "—";
    return (_jsxs("section", { className: "card card-pad status-result", "aria-live": "polite", children: [_jsxs("header", { className: "row-between wrap", children: [_jsxs("div", { children: [_jsx("h2", { children: reg.operator_name }), _jsxs("p", { className: "muted num", children: [reg.operator_id, " \u00B7 ", reg.operator_type === "contracted" ? "Contracted partner" : "Independent operator"] })] }), _jsx(StatusBadge, { status: reg.verification_status || "Pending" })] }), _jsx("ol", { className: "status-steps", children: steps.map((s) => (_jsxs("li", { "data-done": s.done, "data-current": "current" in s && s.current, "data-bad": "bad" in s && s.bad, children: [_jsx("span", { className: "status-step-icon", children: _jsx(s.icon, { size: 16 }) }), _jsx("span", { children: s.label })] }, s.label))) }), _jsxs("dl", { className: "status-facts", children: [_jsxs("div", { children: [_jsx("dt", { children: "Registered" }), _jsx("dd", { children: registered })] }), _jsxs("div", { children: [_jsx("dt", { children: "Base area" }), _jsx("dd", { children: reg.area || "—" })] }), _jsxs("div", { children: [_jsx("dt", { children: "Tankers" }), _jsx("dd", { className: "num", children: reg.operational_tankers || "—" })] }), _jsxs("div", { children: [_jsx("dt", { children: "First vehicle" }), _jsx("dd", { className: "num", children: reg.tanker_registration_no || "—" })] })] }), outcome === "approved" ? (_jsxs("div", { className: "status-next", children: [_jsx(ClipboardCheck, { size: 18 }), _jsx("p", { children: "You're approved. Create an account with this phone number to start receiving pickup offers." }), _jsxs("a", { className: "btn btn-primary", href: "/signup", children: ["Create account ", _jsx(ArrowRight, {})] })] })) : outcome === "rejected" ? (_jsx(Notice, { tone: "danger", children: "This application wasn't approved. Contact the ReFlow team, or register again with corrected details." })) : (_jsx(Notice, { tone: "info", children: "The team is verifying your details and vehicles. Check back here for the result." }))] }));
}
