export function clone(value) {
    return value === undefined ? undefined : JSON.parse(JSON.stringify(value));
}

export function merge(base, override) {
    if (!override || typeof override !== 'object') return clone(base);
    const result = clone(base);
    for (const [key, value] of Object.entries(override)) {
        if (value && typeof value === 'object' && !Array.isArray(value) && result?.[key] && typeof result[key] === 'object') {
            result[key] = merge(result[key], value);
        } else {
            result[key] = clone(value);
        }
    }
    return result;
}
