import { jsx as _jsx, jsxs as _jsxs, Fragment as _Fragment } from "react/jsx-runtime";
import { ArrowLeft, CircleCheck, Copy } from "lucide-react";
import { AppShell } from "../../components/AppShell";
import { publicNav } from "../../components/nav";
import { useToast } from "../../lib/toast";
import "./register.css";
export function RegisterShell({ title, subtitle, back, children }) {
    return (_jsx(AppShell, { nav: publicNav, title: title, subtitle: subtitle, actions: _jsxs(_Fragment, { children: [back && _jsxs("a", { className: "btn btn-sm btn-ghost", href: back.href, children: [_jsx(ArrowLeft, {}), " ", back.label] }), _jsx("a", { className: "btn btn-sm btn-secondary", href: "/login", children: "Sign in" })] }), children: _jsx("main", { className: "page register", children: children }) }));
}
/** Coloured banner at the top of each registration form. */
export function RegisterHero({ tone, icon: Icon, eyebrow, title, children }) {
    return (_jsxs("header", { className: "reg-hero", "data-tone": tone, children: [_jsx("div", { className: "reg-hero-art", "aria-hidden": "true", children: _jsxs("svg", { viewBox: "0 0 400 160", preserveAspectRatio: "none", children: [_jsx("path", { d: "M0 110 C 70 80, 130 140, 200 110 S 330 80, 400 105 V160 H0 Z", fill: "rgba(255,255,255,0.10)" }), _jsx("path", { d: "M0 128 C 80 105, 150 150, 220 126 S 340 110, 400 124 V160 H0 Z", fill: "rgba(255,255,255,0.12)" })] }) }), _jsx("span", { className: "reg-hero-icon", children: _jsx(Icon, { size: 22 }) }), _jsxs("div", { children: [_jsx("span", { className: "reg-eyebrow", children: eyebrow }), _jsx("h2", { children: title }), _jsx("p", { children: children })] })] }));
}
export function Section({ n, title, hint, children }) {
    return (_jsxs("section", { className: "reg-section", children: [_jsxs("div", { className: "reg-section-head", children: [_jsx("span", { className: "reg-step num", children: n }), _jsxs("div", { children: [_jsx("h3", { children: title }), hint && _jsx("p", { children: hint })] })] }), _jsx("div", { className: "reg-section-body", children: children })] }));
}
export function Field({ label, required, hint, error, children, wide }) {
    return (_jsxs("label", { className: `field${wide ? " field-wide" : ""}`, children: [_jsxs("span", { className: "field-label", children: [label, required && _jsx("span", { className: "req", "aria-hidden": "true", children: " *" })] }), children, typeof error === "string" && error ? _jsx("span", { className: "field-error", children: error }) : hint ? _jsx("span", { className: "field-hint", children: hint }) : null] }));
}
export function Checklist({ items }) {
    const done = items.filter((i) => i.done).length;
    return (_jsxs("div", { className: "checklist", children: [_jsxs("div", { className: "row-between", children: [_jsx("strong", { children: "Progress" }), _jsxs("span", { className: "num muted", children: [done, "/", items.length] })] }), _jsx("div", { className: "meter", "aria-hidden": "true", children: _jsx("span", { style: { width: `${(done / items.length) * 100}%` } }) }), _jsx("ul", { children: items.map((i) => (_jsxs("li", { "data-done": i.done, children: [_jsx(CircleCheck, { size: 15 }), " ", i.label] }, i.label))) })] }));
}
export function SuccessView({ tone, title, idLabel, id, children, actions }) {
    const toast = useToast();
    return (_jsxs("div", { className: "card reg-success", "data-tone": tone, children: [_jsx("div", { className: "reg-success-mark", children: _jsx(CircleCheck, { size: 30 }) }), _jsx("h2", { children: title }), _jsxs("div", { className: "reg-id", children: [_jsx("span", { children: idLabel }), _jsx("strong", { className: "num", children: id }), _jsx("button", { type: "button", className: "btn btn-ghost btn-sm btn-icon", "aria-label": "Copy ID", onClick: () => { void navigator.clipboard?.writeText(id).then(() => toast("Copied to clipboard.", "success"), () => { }); }, children: _jsx(Copy, { size: 14 }) })] }), _jsx("div", { className: "reg-success-body", children: children }), _jsx("div", { className: "reg-success-actions", children: actions })] }));
}
export const PHONE_RE = /^[6-9]\d{9}$/;
// Linear: each domain label excludes dots, so there is nothing to backtrack over.
export const EMAIL_RE = /^[^\s@]+@[^\s@.]+(?:\.[^\s@.]+)+$/;
export const digits = (v) => v.replace(/\D/g, "");
/** Required "I agree" tick for registrations; the server checks it too. */
export function ConsentCheck({ checked, onChange, error, children }) {
    const message = typeof error === "string" && error ? error : null;
    return (_jsxs("div", { className: "consent-row", children: [_jsxs("label", { className: "consent-check", children: [_jsx("input", { type: "checkbox", checked: checked, onChange: (e) => onChange(e.target.checked), "aria-invalid": !!message, "aria-describedby": message ? "consent-error" : undefined }), _jsx("span", { children: children })] }), message && _jsx("span", { className: "field-error", id: "consent-error", children: message })] }));
}
