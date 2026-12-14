import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { own } from "../lib/lookup";
import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { ChevronDown, LayoutGrid, LogOut, Mail, ShieldCheck, UserRound } from "lucide-react";
import { useSession } from "../lib/session";
import { ThemeSwitch } from "../lib/theme";
export const ROLE_META = {
    demand: { label: "Demand site", home: "/demand", tone: "sky" },
    stp: { label: "Plant operator", home: "/supply", tone: "teal" },
    tanker: { label: "Tanker partner", home: "/tanker", tone: "violet" },
    superadmin: { label: "Super admin", home: "/admin", tone: "amber" },
    admin: { label: "Administrator", home: "/admin", tone: "amber" },
};
export function Avatar({ initials, role, size = 30 }) {
    const ok = initials && /^[A-Z]{1,2}$/.test(initials);
    return (_jsx("span", { className: "avatar", "data-tone": own(ROLE_META, role)?.tone, style: { width: size, height: size, flexBasis: size, fontSize: size * 0.38 }, children: ok ? initials : _jsx(UserRound, { size: size * 0.5 }) }));
}
export function UserMenu() {
    const user = useSession();
    const [open, setOpen] = useState(false);
    const ref = useRef(null);
    useEffect(() => {
        if (!open)
            return;
        const close = (e) => !ref.current?.contains(e.target) && setOpen(false);
        const esc = (e) => e.key === "Escape" && setOpen(false);
        document.addEventListener("mousedown", close);
        document.addEventListener("keydown", esc);
        return () => {
            document.removeEventListener("mousedown", close);
            document.removeEventListener("keydown", esc);
        };
    }, [open]);
    if (!user)
        return _jsx("div", { className: "skeleton", style: { width: 120, height: 30, borderRadius: 999 } });
    if (!user.logged_in) {
        return _jsx("a", { className: "btn btn-sm btn-primary", href: "/login", children: "Sign in" });
    }
    const meta = own(ROLE_META, user.role);
    return (_jsxs("div", { ref: ref, style: { position: "relative" }, children: [_jsxs("button", { type: "button", className: "user-btn", onClick: () => setOpen((o) => !o), "aria-haspopup": "menu", "aria-expanded": open, children: [_jsx(Avatar, { initials: user.initials, role: user.role }), _jsxs("span", { className: "user-btn-text", children: [_jsx("strong", { children: user.first_name || user.name || "Account" }), meta && _jsx("small", { children: meta.label })] }), _jsx(ChevronDown, { size: 14, className: "muted" })] }), open && (_jsxs("div", { className: "menu account-menu", role: "menu", children: [_jsxs("div", { className: "account-head", children: [_jsx(Avatar, { initials: user.initials, role: user.role, size: 44 }), _jsxs("div", { style: { minWidth: 0 }, children: [_jsx("strong", { children: user.name || "Account" }), user.email && _jsxs("span", { className: "account-email", children: [_jsx(Mail, { size: 12 }), " ", user.email] }), meta && _jsx("span", { className: "role-chip", "data-tone": meta.tone, children: meta.label })] })] }), meta && (_jsxs("a", { href: meta.home, role: "menuitem", children: [_jsx(LayoutGrid, { size: 15 }), " Dashboard"] })), _jsxs(Link, { to: "/profile", role: "menuitem", onClick: () => setOpen(false), children: [_jsx(UserRound, { size: 15 }), " Profile & account"] }), _jsxs(Link, { to: "/privacy", role: "menuitem", onClick: () => setOpen(false), children: [_jsx(ShieldCheck, { size: 15 }), " Privacy & terms"] }), _jsx("div", { className: "menu-sep" }), _jsxs("div", { className: "menu-theme", children: [_jsx("span", { children: "Theme" }), _jsx(ThemeSwitch, {})] }), _jsx("div", { className: "menu-sep" }), _jsxs("a", { href: "/logout", role: "menuitem", className: "danger", children: [_jsx(LogOut, { size: 15 }), " Sign out"] })] }))] }));
}
