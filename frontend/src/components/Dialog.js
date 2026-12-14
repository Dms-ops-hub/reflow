import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { useEffect, useRef } from "react";
import { createPortal } from "react-dom";
import { X } from "lucide-react";
/** Modal task: dim the page to focus, Escape or scrim click to dismiss. */
export function Dialog({ title, onClose, children }) {
    const ref = useRef(null);
    useEffect(() => {
        const prev = document.activeElement;
        const first = ref.current?.querySelector("input, select, textarea, button:not(.dialog-close)");
        first?.focus();
        const onKey = (e) => e.key === "Escape" && onClose();
        document.addEventListener("keydown", onKey);
        document.body.style.overflow = "hidden";
        return () => {
            document.removeEventListener("keydown", onKey);
            document.body.style.overflow = "";
            prev?.focus();
        };
    }, [onClose]);
    return createPortal(_jsx("div", { className: "dialog-scrim", onMouseDown: (e) => e.target === e.currentTarget && onClose(), children: _jsxs("div", { className: "dialog", role: "dialog", "aria-modal": "true", "aria-labelledby": "dialog-title", ref: ref, children: [_jsxs("header", { className: "dialog-head", children: [_jsx("h2", { id: "dialog-title", children: title }), _jsx("button", { type: "button", className: "btn btn-ghost btn-sm btn-icon dialog-close", onClick: onClose, "aria-label": "Close", children: _jsx(X, { size: 16 }) })] }), _jsx("div", { className: "dialog-body", children: children })] }) }), document.body);
}
