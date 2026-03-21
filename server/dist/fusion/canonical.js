export function canonicalize(events) {
    if (!Array.isArray(events))
        return [];
    // Basic cleanup:
    // - trim whitespace
    // - remove null/undefined
    // - normalize fields
    return events
        .filter(e => e)
        .map(e => ({
        id: e.id || null,
        name: (e.name || "").trim(),
        time: e.time || 0,
        type: e.type || "event",
        meta: e.meta || {}
    }));
}
