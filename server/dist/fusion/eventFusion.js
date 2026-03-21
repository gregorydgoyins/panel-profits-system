export function fuseEvents(a, b) {
    const same = a.event === b.event;
    return {
        event: same ? a.event : `${a.event} / ${b.event}`,
        truth: Number(((a.truthScore + b.truthScore) / 2).toFixed(3)),
        combined: true,
        retconMerged: a.isRetcon || b.isRetcon,
        contradictions: a.event !== b.event ? 1 : 0,
        finalState: b.state || a.state || "unknown"
    };
}
