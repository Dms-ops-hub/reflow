export function bucketOf(status) {
    const s = String(status ?? "").toLowerCase();
    if (["pending", "offered", "new offer", "awaiting"].includes(s))
        return "pending";
    if (["delivered", "completed"].includes(s))
        return "completed";
    if (["rejected", "cancelled", "canceled", "expired", "failed", "delivery failed"].includes(s))
        return "closed";
    return "active"; // Accepted, Assigned, Out for Delivery, Picked up…
}
export function filterOptions(items, getStatus) {
    const count = (b) => items.filter((i) => bucketOf(getStatus(i)) === b).length;
    return [
        { value: "all", label: "All", count: items.length },
        { value: "active", label: "Active", count: count("active") },
        { value: "pending", label: "Pending", count: count("pending") },
        { value: "completed", label: "Completed", count: count("completed") },
    ];
}
export function applyFilter(items, filter, getStatus) {
    return filter === "all" ? items : items.filter((i) => bucketOf(getStatus(i)) === filter);
}
export const BUCKET_COLOR = {
    pending: "#d97706",
    active: "#1463d6",
    completed: "#15803d",
    closed: "#8a97a8",
};
