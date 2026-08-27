import { CONFIG } from '../../config/config.js';
import { clone, merge } from '../utils/deep.js';
import { resolveEasing } from '../utils/easing.js';
import { BUILT_IN_STATES, resolveSkinState } from '../../states/index.js';

const lerp = (a, b, t) => a + (b - a) * t;
const colourAt = (palette, position) => {
    if (palette.length === 1) return palette[0];
    const scaled = position * (palette.length - 1);
    const index = Math.floor(scaled);
    const amount = scaled - index;
    const from = palette[index];
    const to = palette[Math.min(index + 1, palette.length - 1)];
    return from.map((value, channel) => lerp(value, to[channel], amount));
};
const interpolatePalettes = (from, to, amount) => {
    const size = Math.max(from.length, to.length);
    return Array.from({ length: size }, (_, index) => {
        const position = size === 1 ? 0 : index / (size - 1);
        return colourAt(from, position).map((value, channel) => lerp(value, colourAt(to, position)[channel], amount));
    });
};
const interpolate = (from, to, amount) => {
    if (typeof from === 'number' && typeof to === 'number') return lerp(from, to, amount);
    if (Array.isArray(from) && Array.isArray(to) && Array.isArray(from[0]) && Array.isArray(to[0])) return interpolatePalettes(from, to, amount);
    if (Array.isArray(from) && Array.isArray(to) && from.length === to.length) return from.map((value, index) => lerp(value, to[index], amount));
    return amount < 1 ? clone(from) : clone(to);
};
function toStateMap(states) {
    if (states && !Array.isArray(states)) return new Map(Object.entries(states));
    return new Map(Object.values(BUILT_IN_STATES).map(state => [state.id, state]));
}
function fallbackSequence(registry) {
    return [...registry.keys()].map(id => ({ id, stateId: id, duration: CONFIG.environment.timeline.defaultStateDuration, transition: CONFIG.environment.timeline.defaultTransition }));
}

export function createStateMachine({ skin = null, states = BUILT_IN_STATES, initialState = CONFIG.environment.defaultState, overrides = {}, autoAdvance = false } = {}) {
    let activeSkin = skin;
    let registry = toStateMap(skin?.states || states);
    let sequence = skin?.sequence?.length ? clone(skin.sequence) : fallbackSequence(registry);
    let activeSequenceId = skin?.defaultSequence || sequence.find(item => item.stateId === (skin?.defaultState || initialState))?.id || sequence[0]?.id;
    let effectiveOverrides = clone(overrides);
    let transition = null;
    let stateStartedAt = performance.now();
    let current = buildEffective(activeItem()?.stateId || initialState);
    let timelineEnabled = Boolean(skin?.autoplay ?? autoAdvance);
    let motionTime = 0;
    let motionUpdatedAt = performance.now();
    let motionSpeed = current.speed;

    function activeItem() { return sequence.find(item => item.id === activeSequenceId) || sequence[0]; }
    function getState(id) { return registry.get(id) || null; }
    function buildEffective(id) {
        const state = getState(id) || registry.values().next().value;
        if (!state) throw new Error('State machine requires at least one state.');
        return merge(resolveSkinState(state), effectiveOverrides);
    }
    function itemFor(value) { return sequence.find(item => item.id === value) || sequence.find(item => item.stateId === value) || null; }
    function currentSpeed() { return Number.isFinite(current.speed) ? current.speed : 0; }
    function advanceMotion(now, nextSpeed = currentSpeed()) {
        const elapsed = Math.max(0, now - motionUpdatedAt) / 1000;
        motionTime += (motionSpeed + nextSpeed) * elapsed / 2;
        motionUpdatedAt = now;
        motionSpeed = nextSpeed;
    }
    function parametersWithMotion() { return { ...current, motionTime }; }

    return {
        loadSkin(nextSkin, options = {}) {
            activeSkin = clone(nextSkin);
            registry = toStateMap(activeSkin.states);
            sequence = activeSkin.sequence?.length ? clone(activeSkin.sequence) : fallbackSequence(registry);
            effectiveOverrides = clone(options.overrides || {});
            activeSequenceId = activeSkin.defaultSequence || sequence.find(item => item.stateId === activeSkin.defaultState)?.id || sequence[0]?.id;
            timelineEnabled = options.autoAdvance ?? activeSkin.autoplay ?? true;
            transition = null; stateStartedAt = performance.now(); motionUpdatedAt = stateStartedAt;
            current = buildEffective(activeItem()?.stateId);
            motionSpeed = currentSpeed();
        },
        getSkin() { return clone(activeSkin); },
        registerState(state) { registry.set(state.id, clone(state)); if (!activeSequenceId) { sequence = fallbackSequence(registry); activeSequenceId = sequence[0].id; current = buildEffective(state.id); } },
        registerSkin(nextSkin) { this.loadSkin(nextSkin); },
        listStates() { return [...registry.values()].map(clone); },
        listSequence() { return clone(sequence); },
        getStateDefinition(id = activeItem()?.stateId) { return clone(getState(id)); },
        getStateId() { return activeItem()?.stateId; },
        getSequenceId() { return activeSequenceId; },
        getCurrentParameters() { return clone(parametersWithMotion()); },
        getOverrides() { return clone(effectiveOverrides); },
        getTimelineState(now = performance.now()) {
            const item = activeItem();
            const elapsed = Math.max(0, now - stateStartedAt) / 1000;
            return { stateId: item?.stateId, sequenceId: item?.id, duration: item?.duration ?? 0, elapsed, remaining: Math.max(0, (item?.duration ?? 0) - elapsed), transitioning: Boolean(transition), autoAdvance: timelineEnabled };
        },
        setAutoAdvance(enabled) { timelineEnabled = Boolean(enabled); },
        setOverrides(next) { effectiveOverrides = merge(effectiveOverrides, next); transition = null; current = buildEffective(activeItem()?.stateId); },
        clearOverrides() { effectiveOverrides = {}; current = buildEffective(activeItem()?.stateId); },
        switchTo(value, options = {}) {
            const item = itemFor(value);
            if (!item) throw new Error('Unknown skin sequence item or state: ' + value);
            const target = buildEffective(item.stateId);
            const configured = item.transition || CONFIG.environment.timeline.defaultTransition;
            const duration = options.duration ?? configured.duration ?? CONFIG.environment.transition.duration / 1000;
            const delay = options.delay ?? configured.delay ?? CONFIG.environment.transition.delay / 1000;
            const easing = resolveEasing(options.easing ?? configured.easing ?? CONFIG.environment.transition.easing);
            const now = options.now ?? performance.now();
            advanceMotion(now);
            transition = duration > 0 || delay > 0 ? { from: clone(current), to: target, start: now, duration, delay, easing } : null;
            activeSequenceId = item.id;
            stateStartedAt = now + (delay + duration) * 1000;
            if (!transition) { current = target; stateStartedAt = now; }
        },
        update(now = performance.now()) {
            if (transition) {
                const elapsed = (now - transition.start) / 1000 - transition.delay;
                if (elapsed > 0) {
                    const amount = Math.min(1, elapsed / Math.max(.000001, transition.duration));
                    const keys = new Set([...Object.keys(transition.from), ...Object.keys(transition.to)]);
                    const next = {};
                    for (const key of keys) next[key] = interpolate(transition.from[key], transition.to[key], transition.easing(amount));
                    current = next;
                    if (amount >= 1) transition = null;
                }
            }
            advanceMotion(now, currentSpeed());
            if (!transition && timelineEnabled) {
                const item = activeItem();
                if (item?.duration > 0 && now >= stateStartedAt + item.duration * 1000) {
                    const index = sequence.findIndex(candidate => candidate.id === item.id);
                    this.switchTo(sequence[(index + 1) % sequence.length].id, { now });
                }
            }
            return clone(parametersWithMotion());
        },
        isTransitioning() { return Boolean(transition); },
        resetToDefault(options = {}) { this.switchTo(activeSkin?.defaultSequence || activeSkin?.defaultState || CONFIG.environment.defaultState, options); },
    };
}
