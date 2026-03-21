export function fuseTimelines(events) {
    if (!Array.isArray(events))
        return [];
    // Simple timeline fuse:
    // Sort → merge → remove duplicates
    const sorted = events.sort((a, b) => (a.time || 0) - (b.time || 0));
    const result = [];
    const seen = new Set();
    for (const e of sorted) {
        const key = `${e.id || e.name || Math.random()}`;
        if (!seen.has(key)) {
            seen.add(key);
            result.push(e);
        }
    }
    return result;
}
