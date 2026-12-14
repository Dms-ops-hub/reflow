import { jsx as _jsx } from "react/jsx-runtime";
import { createContext, useContext, useEffect, useState } from "react";
import { getJSON } from "./api";
const SessionCtx = createContext(null);
export function SessionProvider({ children }) {
    const [user, setUser] = useState(null);
    useEffect(() => {
        getJSON("/api/current_user")
            .then(setUser)
            .catch(() => setUser({ logged_in: false, name: "Guest", role: "", initials: "" }));
    }, []);
    return _jsx(SessionCtx.Provider, { value: user, children: children });
}
export const useSession = () => useContext(SessionCtx);
