import { jsx as _jsx, jsxs as _jsxs, Fragment as _Fragment } from "react/jsx-runtime";
import { own } from "../lib/lookup";
import { useEffect, useRef, useState } from "react";
import { MessageCircle, Send, Sparkles, X } from "lucide-react";
const SUGGESTIONS = {
    demand: ["How do I place an order?", "What do the quality grades mean?", "Where is my order?"],
    stp: ["How do I accept a request?", "How is pricing calculated?", "How do I connect my OCEMS live feed?"],
    tanker: ["How do I accept a pickup?", "How does live tracking work?", "Show my active trips"],
};
/** Juno assistant — talks to the existing /api/chat endpoint. */
export function ChatWidget({ role }) {
    const [open, setOpen] = useState(false);
    const [msgs, setMsgs] = useState([
        { from: "bot", text: "Hi, I'm Juno. Ask me about orders, plants, deliveries or water quality." },
    ]);
    const [text, setText] = useState("");
    const [busy, setBusy] = useState(false);
    const logRef = useRef(null);
    const inputRef = useRef(null);
    useEffect(() => {
        logRef.current?.scrollTo({ top: logRef.current.scrollHeight, behavior: "smooth" });
    }, [msgs, busy]);
    useEffect(() => {
        if (open)
            inputRef.current?.focus();
    }, [open]);
    async function send(message) {
        const m = message.trim();
        if (!m || busy)
            return;
        setMsgs((x) => [...x, { from: "user", text: m }]);
        setText("");
        setBusy(true);
        try {
            const res = await fetch("/api/chat", {
                method: "POST",
                credentials: "same-origin",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ message: m, latitude: null, longitude: null }),
            });
            const data = await res.json().catch(() => null);
            setMsgs((x) => [
                ...x,
                { from: "bot", text: res.ok && data?.reply ? data.reply : "Sorry, I couldn't process that right now. Please try again." },
            ]);
        }
        catch {
            setMsgs((x) => [...x, { from: "bot", text: "I can't reach the server right now. Check your connection and try again." }]);
        }
        finally {
            setBusy(false);
        }
    }
    const submit = (e) => {
        e.preventDefault();
        void send(text);
    };
    return (_jsxs(_Fragment, { children: [open && (_jsxs("section", { className: "chat-panel", "aria-label": "Juno assistant", children: [_jsxs("header", { className: "chat-head", children: [_jsx("span", { className: "chat-mark", children: _jsx(Sparkles, { size: 16 }) }), _jsxs("div", { style: { flex: 1 }, children: [_jsx("strong", { children: "Juno" }), _jsx("span", { children: "Assistant for ReFlow" })] }), _jsx("button", { type: "button", className: "btn btn-ghost btn-sm btn-icon", onClick: () => setOpen(false), "aria-label": "Close assistant", children: _jsx(X, { size: 16 }) })] }), _jsxs("div", { className: "chat-log", ref: logRef, children: [msgs.map((m, i) => (_jsx("div", { className: `chat-msg ${m.from}`, children: m.text }, i))), busy && (_jsx("div", { className: "chat-msg bot", children: _jsxs("span", { className: "typing", children: [_jsx("i", {}), _jsx("i", {}), _jsx("i", {})] }) })), msgs.length === 1 && (_jsx("div", { className: "chat-suggest", children: (own(SUGGESTIONS, role) ?? SUGGESTIONS.demand).map((s) => (_jsx("button", { type: "button", onClick: () => void send(s), children: s }, s))) }))] }), _jsxs("form", { className: "chat-form", onSubmit: submit, children: [_jsx("input", { ref: inputRef, className: "input", value: text, onChange: (e) => setText(e.target.value), placeholder: "Ask Juno\u2026", "aria-label": "Message" }), _jsx("button", { className: "btn btn-primary btn-icon", type: "submit", disabled: !text.trim() || busy, "aria-label": "Send", children: _jsx(Send, { size: 16 }) })] })] })), _jsx("button", { type: "button", className: "chat-fab", onClick: () => setOpen((o) => !o), "aria-label": open ? "Close assistant" : "Open Juno assistant", "aria-expanded": open, children: open ? _jsx(X, { size: 20 }) : _jsx(MessageCircle, { size: 20 }) })] }));
}
