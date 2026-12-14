import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { createContext, useCallback, useContext, useState } from "react";
import { CircleAlert, CircleCheck, Info, X } from "lucide-react";
const ToastCtx = createContext(() => { });
export function ToastProvider({ children }) {
    const [toasts, setToasts] = useState([]);
    const dismiss = (id) => setToasts((t) => t.filter((x) => x.id !== id));
    const push = useCallback((text, tone = "info") => {
        const id = Date.now() + Math.random();
        setToasts((t) => [...t.slice(-2), { id, tone, text }]);
        window.setTimeout(() => dismiss(id), tone === "danger" ? 7000 : 4500);
    }, []);
    const Icon = { success: CircleCheck, danger: CircleAlert, info: Info };
    return (_jsxs(ToastCtx.Provider, { value: push, children: [children, _jsx("div", { className: "toasts", role: "status", "aria-live": "polite", children: toasts.map((t) => {
                    const I = Icon[t.tone];
                    return (_jsxs("div", { className: "toast", "data-tone": t.tone, children: [_jsx(I, { size: 16 }), _jsx("span", { children: t.text }), _jsx("button", { type: "button", "aria-label": "Dismiss", onClick: () => dismiss(t.id), children: _jsx(X, { size: 14 }) })] }, t.id));
                }) })] }));
}
export const useToast = () => useContext(ToastCtx);
