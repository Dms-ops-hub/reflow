import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { useEffect, useId, useMemo, useRef, useState } from "react";
/** Monotone cubic interpolation (Fritsch–Carlson) → no overshoot between points. */
function smoothPath(pts) {
    if (pts.length < 2)
        return "";
    const n = pts.length;
    const dx = [], m = [];
    for (let i = 0; i < n - 1; i++) {
        dx[i] = pts[i + 1][0] - pts[i][0];
        m[i] = (pts[i + 1][1] - pts[i][1]) / dx[i];
    }
    const t = [m[0]];
    for (let i = 1; i < n - 1; i++)
        t[i] = m[i - 1] * m[i] <= 0 ? 0 : (m[i - 1] + m[i]) / 2;
    t[n - 1] = m[n - 2];
    for (let i = 0; i < n - 1; i++) {
        if (m[i] === 0) {
            t[i] = 0;
            t[i + 1] = 0;
            continue;
        }
        const a = t[i] / m[i], b = t[i + 1] / m[i], h = a * a + b * b;
        if (h > 9) {
            const k = 3 / Math.sqrt(h);
            t[i] = k * a * m[i];
            t[i + 1] = k * b * m[i];
        }
    }
    let d = `M${pts[0][0]},${pts[0][1]}`;
    for (let i = 0; i < n - 1; i++) {
        const [x0, y0] = pts[i], [x1, y1] = pts[i + 1], h = dx[i] / 3;
        d += ` C${x0 + h},${y0 + t[i] * h} ${x1 - h},${y1 - t[i + 1] * h} ${x1},${y1}`;
    }
    return d;
}
function niceTicks(min, max, count = 4) {
    const span = max - min || 1;
    const step0 = span / count;
    const mag = 10 ** Math.floor(Math.log10(step0));
    const step = [1, 2, 2.5, 5, 10].map((s) => s * mag).find((s) => s >= step0) ?? step0;
    const lo = Math.floor(min / step) * step, hi = Math.ceil(max / step) * step;
    const out = [];
    for (let v = lo; v <= hi + step / 2; v += step)
        out.push(+v.toFixed(6));
    return out;
}
/** Seven-day demand forecast as a smooth area chart with a hover readout. */
export function ForecastChart({ values, unit = "KLD" }) {
    const gid = useId().replace(/:/g, "");
    const [hover, setHover] = useState(null);
    const svgRef = useRef(null);
    const boxRef = useRef(null);
    // Draw at the real pixel width so axis text stays legible in narrow columns.
    const [W, setW] = useState(560);
    useEffect(() => {
        const el = boxRef.current;
        if (!el)
            return;
        const ro = new ResizeObserver(([e]) => setW(Math.max(260, Math.round(e.contentRect.width))));
        ro.observe(el);
        return () => ro.disconnect();
    }, []);
    const H = 200, pad = { t: 18, r: 14, b: 28, l: 40 };
    const days = useMemo(() => values.map((_, i) => {
        const d = new Date();
        d.setDate(d.getDate() + i + 1);
        return { short: d.toLocaleDateString("en-IN", { weekday: "short" }), long: d.toLocaleDateString("en-IN", { weekday: "long", day: "numeric", month: "short" }) };
    }), [values]);
    const vmin = Math.min(...values), vmax = Math.max(...values);
    const padV = Math.max((vmax - vmin) * 0.35, vmax * 0.02, 1);
    const ticks = niceTicks(Math.max(0, vmin - padV), vmax + padV);
    const y0 = ticks[0], y1 = ticks[ticks.length - 1];
    const x = (i) => pad.l + (i * (W - pad.l - pad.r)) / Math.max(1, values.length - 1);
    const y = (v) => pad.t + (1 - (v - y0) / (y1 - y0 || 1)) * (H - pad.t - pad.b);
    const pts = values.map((v, i) => [x(i), y(v)]);
    const line = smoothPath(pts);
    const area = `${line} L${x(values.length - 1)},${H - pad.b} L${x(0)},${H - pad.b} Z`;
    const peak = values.indexOf(vmax);
    const avg = values.reduce((a, b) => a + b, 0) / (values.length || 1);
    const active = hover ?? peak;
    function onMove(e) {
        const r = svgRef.current.getBoundingClientRect();
        const px = ((e.clientX - r.left) / r.width) * W;
        let best = 0;
        pts.forEach(([px0], i) => { if (Math.abs(px0 - px) < Math.abs(pts[best][0] - px))
            best = i; });
        setHover(best);
    }
    const fmt = (v) => Math.round(v).toLocaleString("en-IN");
    const tipX = Math.min(Math.max(pts[active][0], pad.l + 60), W - pad.r - 60);
    return (_jsxs("div", { className: "forecast", ref: boxRef, children: [_jsxs("div", { className: "forecast-summary", children: [_jsxs("div", { children: [_jsx("span", { children: "Peak" }), _jsxs("strong", { className: "num", children: [fmt(vmax), " ", _jsx("small", { children: unit })] }), _jsx("em", { children: days[peak]?.short })] }), _jsxs("div", { children: [_jsx("span", { children: "Average" }), _jsxs("strong", { className: "num", children: [fmt(avg), " ", _jsx("small", { children: unit })] }), _jsx("em", { children: "per day" })] }), _jsxs("div", { children: [_jsx("span", { children: "Week total" }), _jsxs("strong", { className: "num", children: [fmt(values.reduce((a, b) => a + b, 0)), " ", _jsx("small", { children: unit })] }), _jsx("em", { children: "7 days" })] })] }), _jsxs("svg", { ref: svgRef, viewBox: `0 0 ${W} ${H}`, width: W, height: H, role: "img", "aria-label": `Seven-day demand forecast. Peak ${fmt(vmax)} ${unit} on ${days[peak]?.long}, average ${fmt(avg)} ${unit}.`, onPointerMove: onMove, onPointerLeave: () => setHover(null), style: { touchAction: "pan-y", display: "block" }, children: [_jsxs("defs", { children: [_jsxs("linearGradient", { id: `fa-${gid}`, x1: "0", x2: "0", y1: "0", y2: "1", children: [_jsx("stop", { offset: "0%", stopColor: "#1463d6", stopOpacity: "0.28" }), _jsx("stop", { offset: "100%", stopColor: "#1463d6", stopOpacity: "0" })] }), _jsxs("linearGradient", { id: `fl-${gid}`, x1: "0", x2: "1", y1: "0", y2: "0", children: [_jsx("stop", { offset: "0%", stopColor: "#0d9488" }), _jsx("stop", { offset: "100%", stopColor: "#1463d6" })] })] }), ticks.map((t) => (_jsxs("g", { children: [_jsx("line", { x1: pad.l, x2: W - pad.r, y1: y(t), y2: y(t), stroke: "var(--line)", strokeDasharray: t === y0 ? undefined : "3 4" }), _jsx("text", { x: pad.l - 8, y: y(t) + 4, textAnchor: "end", fontSize: "11", fill: "var(--ink-400)", style: { fontVariantNumeric: "tabular-nums" }, children: fmt(t) })] }, t))), _jsx("line", { x1: pad.l, x2: W - pad.r, y1: y(avg), y2: y(avg), stroke: "var(--teal)", strokeOpacity: "0.5", strokeDasharray: "2 3" }), _jsx("text", { x: W - pad.r, y: y(avg) - 5, textAnchor: "end", fontSize: "10.5", fill: "var(--teal)", fontWeight: "600", children: "avg" }), _jsx("path", { d: area, fill: `url(#fa-${gid})` }), _jsx("path", { d: line, fill: "none", stroke: `url(#fl-${gid})`, strokeWidth: "2.75", strokeLinecap: "round" }), days.map((d, i) => (_jsx("text", { x: x(i), y: H - 9, textAnchor: "middle", fontSize: "11.5", fill: i === active ? "var(--ink-900)" : "var(--ink-500)", fontWeight: i === active ? 600 : 400, children: d.short }, i))), _jsx("line", { x1: pts[active][0], x2: pts[active][0], y1: pad.t, y2: H - pad.b, stroke: "var(--ink-300)", strokeDasharray: "3 3" }), pts.map(([px, py], i) => (_jsx("circle", { cx: px, cy: py, r: i === active ? 5.5 : 3, fill: i === active ? "#fff" : "#1463d6", stroke: "#1463d6", strokeWidth: i === active ? 2.5 : 0, style: { transition: "r 140ms" } }, i))), _jsxs("g", { transform: `translate(${tipX}, ${Math.max(pts[active][1] - 44, 4)})`, pointerEvents: "none", children: [_jsx("rect", { x: "-58", y: "0", width: "116", height: "34", rx: "8", fill: "var(--ink-900)" }), _jsx("text", { x: "0", y: "14", textAnchor: "middle", fontSize: "10.5", fill: "rgba(255,255,255,0.7)", children: days[active]?.long }), _jsxs("text", { x: "0", y: "28", textAnchor: "middle", fontSize: "12.5", fontWeight: "650", fill: "#fff", style: { fontVariantNumeric: "tabular-nums" }, children: [fmt(values[active]), " ", unit] })] })] })] }));
}
