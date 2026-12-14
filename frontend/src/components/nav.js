import { Building2, ChartColumn, ClipboardList, Droplets, Gauge, House, Info, LayoutGrid, Mail, MapPinned, Route, Truck, UserRound, Workflow, } from "lucide-react";
export const publicNav = [
    {
        label: "Overview",
        items: [
            { label: "Home", href: "/", icon: House, spa: true },
            { label: "How it works", href: "/#how-it-works", icon: Workflow },
            { label: "About", href: "/#about", icon: Info },
            { label: "Contact", href: "/#contact", icon: Mail },
        ],
    },
    {
        label: "Partners",
        items: [
            { label: "Register an STP", href: "/stp/register", icon: Building2, spa: true },
            { label: "Tanker partners", href: "/tanker/register", icon: Truck, spa: true },
        ],
    },
];
export const roleNav = {
    demand: [
        {
            label: "Water",
            items: [
                { label: "Find water", short: "Water", href: "/demand", icon: Droplets, spa: true },
                { label: "My orders", short: "Orders", href: "/track", icon: ClipboardList, spa: true },
            ],
        },
        { label: "Account", items: [{ label: "Profile", href: "/profile", icon: UserRound, spa: true }] },
    ],
    stp: [
        {
            label: "Plant",
            items: [
                { label: "Overview", short: "Plant", href: "/supply", icon: LayoutGrid, spa: true },
                { label: "Order tracking", short: "Orders", href: "/stp_track", icon: MapPinned, spa: true },
                { label: "OCEMS readings", short: "Quality", href: "/supply_ocems", icon: Gauge },
            ],
        },
        { label: "Account", items: [{ label: "Profile", href: "/profile", icon: UserRound, spa: true }] },
    ],
    tanker: [
        {
            label: "Operations",
            items: [
                { label: "Dashboard", short: "Jobs", href: "/tanker", icon: LayoutGrid, spa: true },
                { label: "Trip history", short: "Trips", href: "/trip_history", icon: Route, spa: true },
                { label: "Fleet & documents", short: "Fleet", href: "/tanker/reports", icon: ChartColumn, spa: true },
            ],
        },
        { label: "Account", items: [{ label: "Profile", href: "/profile", icon: UserRound, spa: true }] },
    ],
};
