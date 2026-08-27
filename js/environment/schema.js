export const PARAMETER_PATHS = [
    ['cloudScale', 'Cloud scale'], ['speed', 'Animation speed'], ['cloudDark', 'Cloud darkness'],
    ['cloudLight', 'Cloud light'], ['cloudCover', 'Cloud coverage'], ['cloudAlpha', 'Cloud opacity'],
    ['skyTint', 'Sky tint'], ['mouseInfluence', 'Pointer influence'],
];

export const DEFAULT_TRANSITION = Object.freeze({ duration: 2, delay: 0, easing: 'easeInOutCubic' });
export const DEFAULT_STATE_DURATION = 10;

const fallbackSky = [[0.2, 0.4, 0.6], [0.4, 0.7, 1]];
const fallbackCloud = [[1, 1, 0.9]];

function isColour(value) { return Array.isArray(value) && value.length === 3 && value.every(Number.isFinite); }
function normalizePalette(value, legacy, fallback) {
    const palette = Array.isArray(value) && value.length && value.every(isColour) ? value : legacy.filter(isColour);
    return (palette.length ? palette : fallback).map(colour => colour.slice(0, 3));
}
export function normalizeStateParameters(parameters = {}) {
    const skyColours = normalizePalette(parameters.skyColours, [parameters.skyColour1, parameters.skyColour2], fallbackSky);
    const cloudColours = normalizePalette(parameters.cloudColours, [parameters.cloudColour], fallbackCloud);
    return {
        ...parameters, skyColours, cloudColours,
        // Retained for consumers of v2 documents and older renderers.
        skyColour1: skyColours[skyColours.length - 1], skyColour2: skyColours[0], cloudColour: cloudColours[0],
    };
}

/** A State is static: it only owns an id, name and visual parameters. */
export function validateStateDefinition(state) {
    if (!state || typeof state !== 'object' || Array.isArray(state)) throw new Error('Skin state must be an object.');
    if (!state.id || typeof state.id !== 'string') throw new Error('Skin state requires a string id.');
    if (!state.parameters || typeof state.parameters !== 'object' || Array.isArray(state.parameters)) throw new Error('Skin state requires parameters.');
    return true;
}
export function validateTimelineItem(item, states) {
    if (!item || typeof item !== 'object' || Array.isArray(item)) throw new Error('Skin sequence item must be an object.');
    if (!item.id || typeof item.id !== 'string') throw new Error('Skin sequence item requires a string id.');
    if (!item.stateId || !states[item.stateId]) throw new Error('Skin sequence item references an unknown state.');
    if (!Number.isFinite(item.duration) || item.duration < 0) throw new Error('Sequence duration must be a non-negative number.');
    const transition = item.transition || {};
    if (![transition.duration, transition.delay].every(Number.isFinite) || transition.duration < 0 || transition.delay < 0) throw new Error('Sequence transition duration and delay must be non-negative numbers.');
    if (typeof transition.easing !== 'string') throw new Error('Sequence transition easing must be a string.');
}
export function validateSkinDocument(skin) {
    if (!skin || typeof skin !== 'object' || Array.isArray(skin)) throw new Error('Skin document must be an object.');
    if (!skin.id || typeof skin.id !== 'string') throw new Error('Skin document requires a string id.');
    if (!skin.parameters && !skin.states) throw new Error('Skin document requires parameters or states.');
    if (skin.states) {
        if (typeof skin.states !== 'object' || Array.isArray(skin.states) || !Object.keys(skin.states).length) throw new Error('Skin requires at least one state.');
        Object.values(skin.states).forEach(validateStateDefinition);
    }
    return true;
}
export const validateStateDocument = validateStateDefinition;

// Converts v2 skins, where temporal data was nested in each state, to v3.
// v2 remains accepted on import; v3 places timing only in the sequence array.
export function normalizeSkinDocument(input) {
    validateSkinDocument(input);
    if (!input.states) {
        return normalizeSkinDocument({
            id: input.id, name: input.name, autoplay: true,
            states: { [input.id]: { id: input.id, name: input.name || input.id, parameters: input.parameters } },
            sequence: [{ id: input.id, stateId: input.id, duration: DEFAULT_STATE_DURATION, transition: DEFAULT_TRANSITION }],
        });
    }
    const states = Object.fromEntries(Object.entries(input.states).map(([key, raw]) => {
        const id = raw.id || key;
        return [id, { id, name: raw.name || id, parameters: normalizeStateParameters(raw.parameters) }];
    }));
    const legacySequence = Object.values(input.states).map((raw, index) => ({
        id: raw.id || Object.keys(input.states)[index], stateId: raw.id || Object.keys(input.states)[index],
        duration: raw.duration ?? DEFAULT_STATE_DURATION, transition: { ...DEFAULT_TRANSITION, ...(raw.transition || {}) },
    }));
    const rawSequence = Array.isArray(input.sequence) && input.sequence.length ? input.sequence : legacySequence;
    const seen = new Set();
    const sequence = rawSequence.map((raw, index) => {
        const stateId = raw.stateId || raw.id || Object.keys(states)[index];
        const id = raw.id || stateId;
        if (seen.has(id)) throw new Error('Skin sequence item ids must be unique.');
        seen.add(id);
        const item = { id, stateId, duration: raw.duration ?? DEFAULT_STATE_DURATION, transition: { ...DEFAULT_TRANSITION, ...(raw.transition || {}) } };
        validateTimelineItem(item, states);
        return item;
    });
    const defaultState = input.defaultState && states[input.defaultState] ? input.defaultState : sequence[0].stateId;
    const defaultSequence = input.defaultSequence && sequence.some(item => item.id === input.defaultSequence) ? input.defaultSequence : (sequence.find(item => item.stateId === defaultState)?.id || sequence[0].id);
    return { version: 3, type: 'cloud-skin', id: input.id, name: input.name || input.id, defaultState, defaultSequence, autoplay: input.autoplay !== false, states, sequence };
}
