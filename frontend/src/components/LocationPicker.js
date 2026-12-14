import { jsx as _jsx, jsxs as _jsxs, Fragment as _Fragment } from "react/jsx-runtime";
import { useState } from "react";
import { Marker, useMapEvents } from "react-leaflet";
import { CircleCheck, LocateFixed, MapPin, Search } from "lucide-react";
import { FitBounds, MapFrame, pinIcon } from "./map";
import { Spinner } from "./ui";
import { useToast } from "../lib/toast";
/** Search an address, use the device location, or click / drag the pin. */
export function LocationPicker({ value, onChange, icon = "plant", invalid }) {
    const toast = useToast();
    const [q, setQ] = useState("");
    const [results, setResults] = useState(null);
    const [busy, setBusy] = useState(false);
    const [locating, setLocating] = useState(false);
    async function search() {
        if (!q.trim())
            return;
        setBusy(true);
        try {
            const qs = new URLSearchParams({ q: `${q.trim()}, Bengaluru, Karnataka, India`, format: "jsonv2", limit: "5", countrycodes: "in" });
            const res = await fetch(`https://nominatim.openstreetmap.org/search?${qs}`, { headers: { Accept: "application/json" } });
            if (!res.ok)
                throw new Error();
            setResults(await res.json());
        }
        catch {
            toast("Address search is unavailable. Click the map to place the pin instead.", "danger");
        }
        finally {
            setBusy(false);
        }
    }
    function locate() {
        if (!navigator.geolocation)
            return toast("Location isn't supported in this browser.", "danger");
        setLocating(true);
        navigator.geolocation.getCurrentPosition((p) => { setLocating(false); onChange({ lat: p.coords.latitude, lon: p.coords.longitude, label: "Current location" }); }, () => { setLocating(false); toast("Location permission was denied.", "danger"); }, { enableHighAccuracy: true, timeout: 10000 });
    }
    const fmt = (lat, lon) => `Pinned at ${lat.toFixed(5)}, ${lon.toFixed(5)}`;
    return (_jsxs("div", { className: "picker", "data-invalid": invalid || undefined, children: [_jsxs("div", { className: "picker-bar", children: [_jsxs("div", { className: "input-group", style: { flex: 1 }, children: [_jsx(MapPin, { size: 16 }), _jsx("input", { className: "input", placeholder: "Search address or landmark", value: q, onChange: (e) => setQ(e.target.value), onKeyDown: (e) => { if (e.key === "Enter") {
                                    e.preventDefault();
                                    void search();
                                } }, "aria-label": "Search location" }), results && (_jsxs("ul", { className: "suggest", role: "listbox", children: [results.length === 0 && _jsx("li", { className: "suggest-empty", children: "No match. Try a fuller address or click the map." }), results.map((r) => (_jsx("li", { children: _jsxs("button", { type: "button", role: "option", onClick: () => { onChange({ lat: +r.lat, lon: +r.lon, label: r.display_name }); setResults(null); }, children: [_jsx(MapPin, { size: 14 }), " ", _jsx("span", { children: r.display_name })] }) }, r.lat + r.lon)))] }))] }), _jsxs("button", { type: "button", className: "btn btn-secondary", onClick: () => void search(), disabled: busy || !q.trim(), children: [busy ? _jsx(Spinner, {}) : _jsx(Search, {}), " Search"] }), _jsx("button", { type: "button", className: "btn btn-secondary btn-icon", onClick: locate, disabled: locating, "aria-label": "Use my location", title: "Use my location", children: locating ? _jsx(Spinner, {}) : _jsx(LocateFixed, {}) })] }), _jsxs(MapFrame, { className: "picker-map", scrollZoom: true, children: [_jsx(FitBounds, { bounds: value ? [[value.lat, value.lon]] : null, fitKey: value ? `${value.lat},${value.lon}` : "", maxZoom: 16 }), _jsx(Pick, { onPick: (lat, lon) => onChange({ lat, lon, label: fmt(lat, lon) }) }), value && (_jsx(Marker, { position: [value.lat, value.lon], icon: pinIcon(icon, "brand"), draggable: true, eventHandlers: { dragend: (e) => { const ll = e.target.getLatLng(); onChange({ lat: ll.lat, lon: ll.lng, label: fmt(ll.lat, ll.lng) }); } } }))] }), _jsx("p", { className: "picker-status", children: value ? (_jsxs(_Fragment, { children: [_jsx(CircleCheck, { size: 14, color: "var(--success)" }), " ", _jsx("span", { children: value.label })] })) : (_jsx("span", { className: "muted", children: "No location yet \u2014 search, use your location, or click the map." })) })] }));
}
function Pick({ onPick }) {
    useMapEvents({ click: (e) => onPick(e.latlng.lat, e.latlng.lng) });
    return null;
}
