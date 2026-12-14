import { jsx as _jsx, jsxs as _jsxs, Fragment as _Fragment } from "react/jsx-runtime";
import { useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { Marker, Polyline, Popup, useMapEvents } from "react-leaflet";
import { ArrowRight, CircleCheck, ClipboardList, Crosshair, Droplets, Factory, LocateFixed, MapPin, Navigation, RotateCcw, Search, Timer, } from "lucide-react";
import { AppShell } from "../components/AppShell";
import { roleNav } from "../components/nav";
import { UserMenu } from "../components/UserMenu";
import { ChatWidget } from "../components/ChatWidget";
import { FitBounds, InvalidateOnResize, MapFrame, pinIcon } from "../components/map";
import { MapSheet, setSheet, useIsPhone } from "../components/MapSheet";
import { OcemsGrid } from "../components/OcemsGrid";
import { Badge, Empty, Notice, Segmented, SkeletonRows, Spinner, StatusBadge } from "../components/ui";
import { applyFilter, bucketOf, filterOptions } from "../lib/orders";
import { getJSON, postJSON } from "../lib/api";
import { useAsync } from "../lib/useAsync";
import { useToast } from "../lib/toast";
import { num, when, paymentLabel } from "../lib/format";
import { GRADES } from "../lib/grades";
import "./demand.css";
const MIN_KLD = 5;
const AVG_SPEED_KMH = 28; // matches the previous ETA model
const TYPES = ["Treated", "Fresh", "General"];
export default function Demand() {
    const toast = useToast();
    const [params, setParams] = useSearchParams();
    const { data: stps } = useAsync((s) => getJSON("/api/stps", s));
    const orders = useAsync((s) => getJSON("/api/my_orders", s));
    const phone = useIsPhone();
    const SHEET_PEEK = 290;
    // Form
    const [address, setAddress] = useState("");
    const [kld, setKld] = useState("");
    const [quality, setQuality] = useState("");
    const [type, setType] = useState("");
    const [point, setPoint] = useState(null);
    const [suggestions, setSuggestions] = useState(null);
    const [lookingUp, setLookingUp] = useState(false);
    const [locating, setLocating] = useState(false);
    const [kldTouched, setKldTouched] = useState(false);
    // Result
    const [searching, setSearching] = useState(false);
    const [result, setResult] = useState(null);
    const [routes, setRoutes] = useState([]);
    const [activeRoute, setActiveRoute] = useState(0);
    const [ocems, setOcems] = useState(null);
    const [ocemsLoading, setOcemsLoading] = useState(false);
    const [booking, setBooking] = useState(false);
    const searchSeq = useRef(0);
    const kldNum = Number(kld);
    const kldInvalid = kld !== "" && (!Number.isFinite(kldNum) || kldNum < MIN_KLD);
    useEffect(() => {
        const paid = params.get("payment_success");
        if (paid) {
            toast(`Order ${paid} is confirmed. Track it under My orders.`, "success");
            params.delete("payment_success");
            setParams(params, { replace: true });
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);
    /* ---------- Address lookup (OpenStreetMap Nominatim) ---------- */
    async function lookupAddress() {
        const q = address.trim();
        if (!q)
            return;
        setLookingUp(true);
        try {
            const qs = new URLSearchParams({ q: `${q}, Bengaluru, Karnataka, India`, format: "jsonv2", limit: "5", countrycodes: "in" });
            const res = await fetch(`https://nominatim.openstreetmap.org/search?${qs}`, { headers: { Accept: "application/json" } });
            if (!res.ok)
                throw new Error();
            setSuggestions(await res.json());
        }
        catch {
            toast("Address search is unavailable right now. Click the map to set the delivery point.", "danger");
        }
        finally {
            setLookingUp(false);
        }
    }
    function choose(lat, lon, label) {
        setPoint({ lat, lon, label });
        setAddress(label);
        setSuggestions(null);
        resetResult();
    }
    function useMyLocation() {
        if (!navigator.geolocation)
            return toast("Location isn't supported in this browser.", "danger");
        setLocating(true);
        navigator.geolocation.getCurrentPosition((p) => {
            setLocating(false);
            choose(p.coords.latitude, p.coords.longitude, "Current location");
        }, () => {
            setLocating(false);
            toast("Location permission was denied.", "danger");
        }, { enableHighAccuracy: true, timeout: 10000 });
    }
    function resetResult() {
        searchSeq.current++;
        setResult(null);
        setRoutes([]);
        setOcems(null);
    }
    /* ---------- Matching ---------- */
    async function findPlant(e) {
        e.preventDefault();
        setKldTouched(true);
        if (!point) {
            if (address.trim())
                await lookupAddress();
            else
                toast("Set a delivery point: search an address, use your location or click the map.", "info");
            return;
        }
        if (!Number.isFinite(kldNum) || kldNum < MIN_KLD)
            return;
        const seq = ++searchSeq.current;
        setSearching(true);
        setRoutes([]);
        setOcems(null);
        try {
            const qs = new URLSearchParams({ lat: String(point.lat), lon: String(point.lon), required_kld: String(kldNum), quality, type });
            const data = await getJSON(`/api/search_place?${qs}`);
            if (seq !== searchSeq.current)
                return;
            if (data.error)
                throw new Error(data.error);
            setResult(data);
            // Phones: close the keyboard and lower the sheet so the match and its route show together.
            if (phone) {
                document.activeElement?.blur();
                setSheet("peek");
            }
            const n = data.nearest_stp;
            if (!n || n.latitude == null || n.longitude == null)
                return;
            setOcemsLoading(true);
            getJSON(`/api/demand_ocems/${encodeURIComponent(n.stp_id)}`)
                .then((r) => seq === searchSeq.current && setOcems(r))
                .catch(() => seq === searchSeq.current && setOcems({ success: false, available: false }))
                .finally(() => seq === searchSeq.current && setOcemsLoading(false));
            fetch(`https://router.project-osrm.org/route/v1/driving/${point.lon},${point.lat};${n.longitude},${n.latitude}?overview=full&geometries=geojson&alternatives=true`)
                .then((r) => r.json())
                .then((rd) => {
                if (seq !== searchSeq.current || !rd.routes?.length)
                    return;
                setActiveRoute(0);
                setRoutes(rd.routes.map((r) => {
                    const km = r.distance / 1000;
                    return { km, mins: (km / AVG_SPEED_KMH) * 60, coords: r.geometry.coordinates.map(([x, y]) => [y, x]) };
                }));
            })
                .catch(() => { });
        }
        catch (err) {
            const msg = err instanceof Error ? err.message : "Matching failed";
            toast(/minimum|5 kld/i.test(msg) ? `Minimum order is ${MIN_KLD} KLD.` : msg, "danger");
        }
        finally {
            if (seq === searchSeq.current)
                setSearching(false);
        }
    }
    async function book() {
        const n = result?.nearest_stp;
        if (!n || !point)
            return;
        setBooking(true);
        try {
            const data = await postJSON("/create_order", {
                stp_id: n.stp_id,
                stp_name: n.stp_name,
                quantity_kld: kldNum,
                quality,
                water_type: type,
                distance_km: n.distance_km,
                location: point.label,
                delivery_latitude: point.lat,
                delivery_longitude: point.lon,
            });
            if (!data.order_id)
                throw new Error("The order was created but no order ID came back. Check My orders.");
            window.location.assign(`/invoice?order_id=${encodeURIComponent(data.order_id)}`);
        }
        catch (err) {
            toast(err instanceof Error ? err.message : "Could not place the order.", "danger");
            setBooking(false);
        }
    }
    /* ---------- Map data ---------- */
    const nearest = result?.nearest_stp ?? null;
    const fit = useMemo(() => {
        if (routes.length)
            return routes.flatMap((r) => r.coords);
        const pts = [];
        if (point)
            pts.push([point.lat, point.lon]);
        if (nearest?.latitude != null && nearest.longitude != null)
            pts.push([nearest.latitude, nearest.longitude]);
        if (pts.length)
            return pts;
        const plants = (stps ?? []).filter((s) => s.latitude && s.longitude).map((s) => [s.latitude, s.longitude]);
        return plants.length ? plants : null;
    }, [routes, point, nearest, stps]);
    const fitKey = `${point?.lat},${point?.lon}|${nearest?.stp_id ?? ""}|${routes.length}|${stps?.length ?? 0}`;
    const best = routes[activeRoute];
    const [orderFilter, setOrderFilter] = useState("all");
    const allOrders = orders.data ?? [];
    const shownOrders = applyFilter(allOrders, orderFilter, (o) => o.status);
    const searchForm = (_jsxs("form", { className: "card search-bar", onSubmit: findPlant, noValidate: true, children: [_jsxs("div", { className: "field addr", children: [_jsx("label", { className: "field-label", htmlFor: "addr", children: "Delivery point" }), _jsxs("div", { className: "addr-row", children: [_jsxs("div", { className: "input-group", style: { flex: 1 }, children: [_jsx(MapPin, { size: 16 }), _jsx("input", { id: "addr", className: "input", placeholder: "Search an address, e.g. Hebbal", value: address, onChange: (e) => {
                                            setAddress(e.target.value);
                                            if (point) {
                                                setPoint(null);
                                                resetResult();
                                            }
                                        }, onKeyDown: (e) => {
                                            if (e.key === "Enter" && !point) {
                                                e.preventDefault();
                                                void lookupAddress();
                                            }
                                        }, autoComplete: "off", "aria-autocomplete": "list", "aria-expanded": !!suggestions }), suggestions && (_jsxs("ul", { className: "suggest", role: "listbox", children: [suggestions.length === 0 && _jsx("li", { className: "suggest-empty", children: "No match. Try a fuller address or click the map." }), suggestions.map((s) => (_jsx("li", { children: _jsxs("button", { type: "button", role: "option", onClick: () => choose(Number(s.lat), Number(s.lon), s.display_name), children: [_jsx(MapPin, { size: 14 }), " ", _jsx("span", { children: s.display_name })] }) }, s.lat + s.lon)))] }))] }), _jsx("button", { type: "button", className: "btn btn-secondary btn-icon", onClick: () => void lookupAddress(), disabled: !address.trim() || lookingUp, title: "Look up address", "aria-label": "Look up address", children: lookingUp ? _jsx(Spinner, {}) : _jsx(Search, {}) }), _jsx("button", { type: "button", className: "btn btn-secondary btn-icon", onClick: useMyLocation, disabled: locating, title: "Use my location", "aria-label": "Use my location", children: locating ? _jsx(Spinner, {}) : _jsx(LocateFixed, {}) })] })] }), _jsxs("div", { className: "field qty", children: [_jsx("label", { className: "field-label", htmlFor: "kld", children: "Quantity" }), _jsxs("div", { className: "input-suffix", children: [_jsx("input", { id: "kld", className: "input num", inputMode: "decimal", placeholder: `Min ${MIN_KLD}`, value: kld, onChange: (e) => { setKld(e.target.value.replace(/[^\d.]/g, "")); resetResult(); }, onBlur: () => setKldTouched(true), "aria-invalid": kldTouched && (kldInvalid || kld === ""), "aria-describedby": "kld-err" }), _jsx("span", { children: "KLD" })] })] }), _jsxs("div", { className: "field", children: [_jsx("label", { className: "field-label", htmlFor: "quality", children: "Quality grade" }), _jsxs("select", { id: "quality", className: "select", value: quality, onChange: (e) => { setQuality(e.target.value); resetResult(); }, children: [_jsx("option", { value: "", children: "Any grade" }), GRADES.map((q) => _jsx("option", { children: q }, q))] })] }), _jsxs("div", { className: "field", children: [_jsx("label", { className: "field-label", htmlFor: "type", children: "Water type" }), _jsxs("select", { id: "type", className: "select", value: type, onChange: (e) => { setType(e.target.value); resetResult(); }, children: [_jsx("option", { value: "", children: "Any type" }), TYPES.map((t) => _jsx("option", { children: t }, t))] })] }), _jsxs("div", { className: "field submit", children: [_jsx("span", { className: "field-label", "aria-hidden": "true", children: "\u00A0" }), _jsxs("button", { className: "btn btn-primary", type: "submit", disabled: searching, children: [searching ? _jsx(Spinner, {}) : _jsx(Search, {}), " Find plant"] })] }), _jsx("p", { className: "search-status", id: "kld-err", children: kldTouched && (kldInvalid || kld === "") ? (_jsxs("span", { className: "field-error", children: ["Enter at least ", MIN_KLD, " KLD."] })) : point ? (_jsxs("span", { className: "row", style: { gap: 6 }, children: [_jsx(CircleCheck, { size: 14, color: "var(--success)" }), " Delivering to ", _jsx("strong", { children: point.label }), " \u2014 drag the pin or click the map to adjust."] })) : (_jsx("span", { className: "muted", children: "Search an address, use your location, or click the map to drop the delivery pin." })) })] }));
    const mapEl = (_jsxs("section", { className: "card map-card", "aria-label": "Route map", children: [_jsxs(MapFrame, { className: "demand-map", scrollZoom: true, children: [_jsx(InvalidateOnResize, {}), _jsx(PickPoint, { onPick: (lat, lon) => choose(lat, lon, `Pinned location (${lat.toFixed(5)}, ${lon.toFixed(5)})`) }), _jsx(FitBounds, { bounds: fit, fitKey: fitKey, padTop: phone ? 80 : 0, padBottom: phone ? SHEET_PEEK : 0 }), (stps ?? []).filter((s) => s.latitude && s.longitude && s.stp_id !== nearest?.stp_id).map((s) => (_jsx(Marker, { position: [s.latitude, s.longitude], icon: pinIcon("plant", "ink"), opacity: nearest ? 0.45 : 0.9, children: _jsxs(Popup, { children: [_jsx("strong", { children: s.stp_name }), _jsx("br", {}), s.quality_grade || "General", " grade"] }) }, s.stp_id))), routes.map((r, i) => i !== activeRoute && (_jsx(Polyline, { positions: r.coords, pathOptions: { color: "#93b7ec", weight: 5, opacity: 0.9 }, eventHandlers: { click: () => setActiveRoute(i) } }, i))), best && _jsx(Polyline, { positions: best.coords, pathOptions: { color: "#1463d6", weight: 6 } }), nearest?.latitude != null && nearest.longitude != null && (_jsx(Marker, { position: [nearest.latitude, nearest.longitude], icon: pinIcon("plant", "success"), zIndexOffset: 500, children: _jsxs(Popup, { children: [_jsx("strong", { children: nearest.stp_name }), _jsx("br", {}), "Matched plant \u00B7 ", num(nearest.distance_km, 1), " km"] }) })), point && (_jsx(Marker, { position: [point.lat, point.lon], icon: pinIcon("home", "brand"), draggable: true, zIndexOffset: 600, eventHandlers: {
                            dragend: (e) => {
                                const ll = e.target.getLatLng();
                                choose(ll.lat, ll.lng, `Pinned location (${ll.lat.toFixed(5)}, ${ll.lng.toFixed(5)})`);
                            },
                        }, children: _jsx(Popup, { children: "Delivery point" }) }))] }), _jsxs("div", { className: "map-overlay", children: [_jsxs("span", { children: [_jsx("span", { className: "legend-dot", style: { background: "var(--brand)" } }), "Delivery"] }), _jsxs("span", { children: [_jsx("span", { className: "legend-dot", style: { background: "var(--success)" } }), "Matched plant"] }), _jsxs("span", { children: [_jsx("span", { className: "legend-dot", style: { background: "var(--ink-800)" } }), "Other plants"] })] })] }));
    const side = (_jsxs("aside", { className: "stack", children: [_jsxs("section", { className: "card", "aria-live": "polite", children: [_jsxs("header", { className: "card-head", children: [_jsxs("div", { children: [_jsx("h2", { children: "Match" }), _jsx("p", { children: "Nearest plant that meets your request" })] }), nearest && _jsx(Badge, { tone: "success", children: "Available" })] }), searching ? (_jsx(SkeletonRows, { rows: 3 })) : result?.nearest_stp ? (_jsxs("div", { className: "card-body match", children: [_jsxs("div", { className: "match-plant", children: [_jsx("span", { className: "match-icon", children: _jsx(Factory, { size: 18 }) }), _jsxs("div", { children: [_jsx("strong", { children: nearest.stp_name }), _jsxs("span", { children: [nearest.quality_grade || "General", " grade \u00B7 ", nearest.technology && nearest.technology !== "Not Specified" ? nearest.technology : "Treatment plant"] })] })] }), _jsxs("dl", { className: "match-figures", children: [_jsxs("div", { children: [_jsxs("dt", { children: [_jsx(Navigation, { size: 14 }), " Distance"] }), _jsx("dd", { className: "num", children: best ? `${num(best.km, 1)} km` : `${num(nearest.distance_km, 1)} km` })] }), _jsxs("div", { children: [_jsxs("dt", { children: [_jsx(Timer, { size: 14 }), " Est. travel"] }), _jsx("dd", { className: "num", children: best ? `${Math.round(best.mins)} min` : "—" })] }), _jsxs("div", { children: [_jsxs("dt", { children: [_jsx(Droplets, { size: 14 }), " Quantity"] }), _jsxs("dd", { className: "num", children: [num(kldNum), " KLD"] })] })] }), routes.length > 1 && (_jsx("div", { className: "route-pick", role: "group", "aria-label": "Route options", children: routes.map((r, i) => (_jsxs("button", { type: "button", "aria-pressed": i === activeRoute, onClick: () => setActiveRoute(i), children: [_jsx("span", { children: i === 0 ? "Fastest" : `Alternate ${i}` }), _jsxs("small", { className: "num", children: [num(r.km, 1), " km \u00B7 ", Math.round(r.mins), " min"] })] }, i))) })), _jsxs("div", { children: [_jsx("div", { className: "sub-head", children: "Water quality (OCEMS)" }), _jsx(OcemsGrid, { reading: ocems, loading: ocemsLoading })] }), _jsxs("button", { type: "button", className: "btn btn-primary btn-lg btn-block", onClick: book, disabled: booking, children: [booking ? _jsx(Spinner, {}) : null, " Place order ", _jsx(ArrowRight, {})] }), _jsxs("button", { type: "button", className: "btn btn-ghost btn-sm", onClick: resetResult, style: { justifySelf: "center" }, children: [_jsx(RotateCcw, {}), " Change request"] })] })) : result?.matching_error ? (_jsx("div", { className: "card-body", children: _jsxs(Notice, { tone: "warning", children: [result.matching_error, " Try a lower quantity, another grade, or \u201CAny type\u201D."] }) })) : (_jsxs(Empty, { icon: Crosshair, title: "No match yet", children: ["Set the delivery point and quantity, then choose ", _jsx("strong", { children: "Find plant" }), "."] }))] }), _jsxs("section", { className: "card orders-side", children: [_jsxs("header", { className: "card-head", children: [_jsxs("div", { children: [_jsx("h2", { children: "Orders" }), _jsx("p", { children: orders.loading && !orders.data ? "Loading…" : `${allOrders.length} placed from this account` })] }), _jsxs("a", { className: "btn btn-sm btn-ghost", href: "/track", children: ["View all ", _jsx(ArrowRight, {})] })] }), _jsx("div", { className: "orders-filter", children: _jsx(Segmented, { label: "Filter orders", value: orderFilter, onChange: setOrderFilter, options: filterOptions(allOrders, (o) => o.status) }) }), orders.loading && !orders.data ? (_jsx(SkeletonRows, { rows: 3 })) : shownOrders.length ? (_jsxs("ul", { className: "list order-list", children: [shownOrders.slice(0, 6).map((o) => (_jsx("li", { className: "list-row", children: _jsxs("a", { href: `/track?order_id=${encodeURIComponent(o.order_id)}`, className: "order-link", children: [_jsxs("div", { className: "row-between", children: [_jsx("strong", { className: "num", children: o.order_id }), _jsx(StatusBadge, { status: o.status })] }), _jsxs("span", { className: "order-meta", children: [_jsxs("b", { className: "num", children: [num(o.quantity_kld), " KLD"] }), " \u00B7 ", o.stp_name] }), _jsxs("span", { className: "order-meta muted", children: [when(o.created_at), o.payment_status ? ` · ${paymentLabel(o.payment_status)}` : "", _jsxs("span", { className: "order-go", children: [bucketOf(o.status) === "completed" ? "Details" : "Track", " ", _jsx(ArrowRight, { size: 13 })] })] })] }) }, o.order_id))), shownOrders.length > 6 && (_jsx("li", { className: "list-row more-row", children: _jsxs("a", { href: "/track", children: ["+ ", shownOrders.length - 6, " more orders"] }) }))] })) : (_jsx(Empty, { icon: ClipboardList, title: orderFilter === "all" ? "No orders yet" : "Nothing here", children: orderFilter === "all" ? "Orders you place appear here with their delivery status." : "No orders in this state." }))] })] }));
    return (_jsxs(AppShell, { mapFirst: true, nav: roleNav.demand, title: "Find treated water", subtitle: "Match your site with the nearest plant that can supply it", actions: _jsx(UserMenu, {}), children: [_jsx("main", { className: "page demand", children: phone ? (_jsxs(_Fragment, { children: [mapEl, _jsxs(MapSheet, { peek: SHEET_PEEK, label: "Request water", children: [searchForm, side] })] })) : (_jsxs(_Fragment, { children: [searchForm, _jsxs("div", { className: "demand-grid", children: [mapEl, side] })] })) }), _jsx(ChatWidget, { role: "demand" })] }));
}
function PickPoint({ onPick }) {
    useMapEvents({ click: (e) => onPick(e.latlng.lat, e.latlng.lng) });
    return null;
}
