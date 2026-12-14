// Inside the ReFlow Android app the pages load from the Flask server, and
// Android's WebView blocks navigator.geolocation on plain-http origins. When
// the native Geolocation plugin is present, route the standard browser API
// through it so the existing pages (tanker live tracking, "use my location")
// work unchanged. In a normal browser this file does nothing.
const PLUGIN = "Geolocation";
function toPosition(p) {
    const c = p.coords;
    const coords = {
        latitude: c.latitude, longitude: c.longitude, accuracy: c.accuracy,
        altitude: c.altitude ?? null, altitudeAccuracy: c.altitudeAccuracy ?? null,
        speed: c.speed ?? null, heading: c.heading ?? null,
    };
    return { timestamp: p.timestamp, coords: { ...coords, toJSON: () => coords }, toJSON: () => ({ timestamp: p.timestamp, coords }) };
}
function toError(err) {
    const message = err?.message ?? "Location unavailable";
    const code = /denied|permission/i.test(message) ? 1 : /timeout/i.test(message) ? 3 : 2;
    return { code, message, PERMISSION_DENIED: 1, POSITION_UNAVAILABLE: 2, TIMEOUT: 3 };
}
function nativeOptions(o) {
    return { enableHighAccuracy: o?.enableHighAccuracy ?? false, timeout: o?.timeout ?? 10000, maximumAge: o?.maximumAge ?? 0 };
}
export function installNativeGeolocation() {
    const cap = window.Capacitor;
    if (!cap?.isNativePlatform?.() || !cap.PluginHeaders?.some((h) => h.name === PLUGIN))
        return;
    const watches = new Map();
    let nextId = 1;
    const geolocation = {
        getCurrentPosition(success, error, options) {
            cap.nativePromise(PLUGIN, "getCurrentPosition", nativeOptions(options))
                .then((p) => success(toPosition(p)))
                .catch((e) => error?.(toError(e)));
        },
        watchPosition(success, error, options) {
            const id = nextId++;
            const callbackId = cap.nativeCallback(PLUGIN, "watchPosition", nativeOptions(options), (data, err) => {
                if (err || !data)
                    error?.(toError(err));
                else
                    success(toPosition(data));
            });
            watches.set(id, callbackId);
            return id;
        },
        clearWatch(id) {
            const callbackId = watches.get(id);
            if (callbackId === undefined)
                return;
            watches.delete(id);
            void cap.nativePromise(PLUGIN, "clearWatch", { id: callbackId }).catch(() => undefined);
        },
    };
    Object.defineProperty(navigator, "geolocation", { value: geolocation, configurable: true });
}
