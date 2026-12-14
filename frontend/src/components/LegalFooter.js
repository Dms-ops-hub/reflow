import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { LEGAL_LINKS, OPERATOR } from "../lib/legal";
/** Footer with the legal links and who runs ReFlow. */
export function LegalFooter({ current } = {}) {
    return (_jsxs("footer", { className: "legal-foot", children: [_jsx("nav", { "aria-label": "Legal", children: _jsx("ul", { children: LEGAL_LINKS.map((l) => (_jsx("li", { children: _jsx("a", { href: l.href, "aria-current": l.href === current ? "page" : undefined, children: l.label }) }, l.href))) }) }), _jsxs("p", { children: ["\u00A9 ", new Date().getFullYear(), " ReFlow \u00B7 A pilot run by ", OPERATOR.name, ", ", OPERATOR.city, " \u00B7", " ", _jsx("a", { href: `mailto:${OPERATOR.email}`, children: OPERATOR.email })] }), _jsx("p", { children: "Treated water is for non-drinking uses only. Map data \u00A9 OpenStreetMap contributors." })] }));
}
