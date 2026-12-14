import { jsx as _jsx, jsxs as _jsxs, Fragment as _Fragment } from "react/jsx-runtime";
import { useEffect, useState } from "react";
import { Link, NavLink, useLocation } from "react-router-dom";
import { Menu, PanelLeftClose, X } from "lucide-react";
import { BrandMark, Wordmark } from "./BrandMark";
import { roleNav } from "./nav";
import { useSession } from "../lib/session";
const STORAGE_KEY = "reflow.sidebar.collapsed";
function readCollapsed() {
    try {
        return localStorage.getItem(STORAGE_KEY) === "1";
    }
    catch {
        return false;
    }
}
export function AppShell({ nav, title, subtitle, actions, sidebarFoot, mapFirst = false, children }) {
    // Signed-in users always get their role's phone tab bar, on every page.
    const user = useSession();
    const roleTabs = user?.logged_in ? roleNav[user.role] : undefined;
    const tabs = (roleTabs ?? (Object.values(roleNav).includes(nav) ? nav : [])).flatMap((s) => s.items).slice(0, 5);
    const [collapsed, setCollapsed] = useState(readCollapsed);
    const [mobileOpen, setMobileOpen] = useState(false);
    const location = useLocation();
    useEffect(() => {
        try {
            localStorage.setItem(STORAGE_KEY, collapsed ? "1" : "0");
        }
        catch {
            /* private mode */
        }
    }, [collapsed]);
    // Close the drawer on navigation and on Escape.
    useEffect(() => setMobileOpen(false), [location.pathname, location.hash]);
    useEffect(() => {
        const onKey = (e) => e.key === "Escape" && setMobileOpen(false);
        window.addEventListener("keydown", onKey);
        return () => window.removeEventListener("keydown", onKey);
    }, []);
    return (_jsxs("div", { className: "shell", "data-collapsed": collapsed, "data-mobile-open": mobileOpen, "data-tabs": tabs.length > 1, "data-map-first": mapFirst, children: [_jsx("a", { className: "skip-link", href: "#content", children: "Skip to main content" }), _jsxs("aside", { className: "sidebar", "aria-label": "Primary", children: [_jsxs("div", { className: "sidebar-head", children: [_jsxs(Link, { to: "/", className: "sidebar-brand", "aria-label": "ReFlow home", children: [_jsx(BrandMark, { size: 30 }), _jsxs("span", { className: "sidebar-brand-text", children: [_jsx("strong", { children: _jsx(Wordmark, {}) }), _jsx("span", { children: "Treated water network" })] })] }), _jsx("button", { type: "button", className: "collapse-btn", onClick: () => setCollapsed((c) => !c), "aria-label": collapsed ? "Expand sidebar" : "Collapse sidebar", "aria-expanded": !collapsed, title: collapsed ? "Expand sidebar" : "Collapse sidebar", children: _jsx(PanelLeftClose, { size: 17 }) }), _jsx("button", { type: "button", className: "collapse-btn menu-close", onClick: () => setMobileOpen(false), "aria-label": "Close menu", children: _jsx(X, { size: 17 }) })] }), _jsx("nav", { children: nav.map((section) => (_jsxs("div", { className: "nav-section", children: [_jsx("div", { className: "nav-label", children: section.label }), _jsx("div", { className: "nav-list", children: section.items.map((item) => {
                                        const Icon = item.icon;
                                        const inner = (_jsxs(_Fragment, { children: [_jsx(Icon, { size: 18, strokeWidth: 1.75, "aria-hidden": "true" }), _jsx("span", { className: "nav-text", children: item.label })] }));
                                        return item.spa ? (_jsx(NavLink, { to: item.href, end: true, className: "nav-item", "data-tip": item.label, children: inner }, item.href)) : (_jsx("a", { href: item.href, className: "nav-item", "data-tip": item.label, children: inner }, item.href));
                                    }) })] }, section.label))) }), sidebarFoot && _jsx("div", { className: "sidebar-foot", children: sidebarFoot })] }), _jsx("div", { className: "scrim", onClick: () => setMobileOpen(false), "aria-hidden": "true" }), _jsxs("div", { className: "main", id: "content", tabIndex: -1, children: [_jsxs("header", { className: "topbar", children: [_jsx("button", { type: "button", className: "btn btn-ghost btn-icon menu-btn", onClick: () => setMobileOpen(true), "aria-label": "Open menu", children: _jsx(Menu, { size: 18 }) }), _jsxs("div", { className: "topbar-title", children: [_jsx("h1", { children: title }), subtitle && _jsx("p", { children: subtitle })] }), _jsx("div", { className: "topbar-actions", children: actions })] }), children] }), tabs.length > 1 && (_jsx("nav", { className: "tabbar", "aria-label": "Sections", children: tabs.map((item) => {
                    const Icon = item.icon;
                    const inner = (_jsxs(_Fragment, { children: [_jsx(Icon, { size: 21, strokeWidth: 1.8, "aria-hidden": "true" }), _jsx("span", { children: item.short ?? item.label })] }));
                    return item.spa ? (_jsx(NavLink, { to: item.href, end: true, className: "tab", children: inner }, item.href)) : (_jsx("a", { href: item.href, className: "tab", children: inner }, item.href));
                }) }))] }));
}
