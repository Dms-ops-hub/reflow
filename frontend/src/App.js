import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { lazy, Suspense } from "react";
import { BrowserRouter, Route, Routes } from "react-router-dom";
import { SessionProvider } from "./lib/session";
import { ToastProvider } from "./lib/toast";
import Landing from "./pages/Landing";
// Role dashboards load on demand so the landing page stays light.
const Demand = lazy(() => import("./pages/Demand"));
const Supply = lazy(() => import("./pages/Supply"));
const Tanker = lazy(() => import("./pages/Tanker"));
const Profile = lazy(() => import("./pages/Profile"));
const FleetReports = lazy(() => import("./pages/FleetReports"));
const TripHistory = lazy(() => import("./pages/TripHistory"));
const Orders = lazy(() => import("./pages/Orders"));
const StpRegister = lazy(() => import("./pages/register/StpRegister"));
const TankerChoice = lazy(() => import("./pages/register/TankerChoice"));
const TankerForm = lazy(() => import("./pages/register/TankerForm"));
const TankerStatus = lazy(() => import("./pages/register/TankerStatus"));
const Legal = lazy(() => import("./pages/Legal"));
function PageFallback() {
    return _jsx("div", { className: "page-loading", "aria-busy": "true" });
}
function NotFound() {
    // Anything else is a Flask page; let the server handle it.
    window.location.replace(window.location.href);
    return null;
}
export default function App() {
    return (_jsx(BrowserRouter, { children: _jsx(SessionProvider, { children: _jsx(ToastProvider, { children: _jsx(Suspense, { fallback: _jsx(PageFallback, {}), children: _jsxs(Routes, { children: [_jsx(Route, { path: "/", element: _jsx(Landing, {}) }), _jsx(Route, { path: "/demand", element: _jsx(Demand, {}) }), _jsx(Route, { path: "/supply", element: _jsx(Supply, {}) }), _jsx(Route, { path: "/tanker", element: _jsx(Tanker, {}) }), _jsx(Route, { path: "/profile", element: _jsx(Profile, {}) }), _jsx(Route, { path: "/tanker/reports", element: _jsx(FleetReports, {}) }), _jsx(Route, { path: "/trip_history", element: _jsx(TripHistory, {}) }), _jsx(Route, { path: "/track", element: _jsx(Orders, {}, "buyer") }), _jsx(Route, { path: "/stp_track", element: _jsx(Orders, {}, "plant") }), _jsx(Route, { path: "/stp/register", element: _jsx(StpRegister, {}) }), _jsx(Route, { path: "/tanker/register", element: _jsx(TankerChoice, {}) }), _jsx(Route, { path: "/tanker/register/independent", element: _jsx(TankerForm, { variant: "independent" }, "independent") }), _jsx(Route, { path: "/tanker/register/contracted", element: _jsx(TankerForm, { variant: "contracted" }, "contracted") }), _jsx(Route, { path: "/tanker/status", element: _jsx(TankerStatus, {}) }), ["/privacy", "/terms", "/cookies", "/refunds", "/accessibility"].map((p) => (_jsx(Route, { path: p, element: _jsx(Legal, {}) }, p))), _jsx(Route, { path: "*", element: _jsx(NotFound, {}) })] }) }) }) }) }));
}
