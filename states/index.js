import { CONFIG } from '../config/config.js';
import { merge } from '../js/utils/deep.js';
import { normalizeStateParameters } from '../js/environment/schema.js';
export { BUILT_IN_STATES } from './catalog.js';

export function resolveSkinState(state) {
    return normalizeStateParameters(merge(merge(CONFIG.shader, { mouseInfluence: CONFIG.input.mouseInfluence }), state?.parameters || {}));
}

export const resolveStateParameters = resolveSkinState;

export function createSkin(id, name, parameters = {}) {
    return {
        version: 3,
        type: 'cloud-skin',
        id,
        name,
        defaultState: id,
        defaultSequence: id,
        autoplay: true,
        states: { [id]: { id, name, parameters: resolveSkinState({ parameters }) } },
        sequence: [{ id, stateId: id, duration: CONFIG.environment.timeline.defaultStateDuration, transition: { ...CONFIG.environment.timeline.defaultTransition } }],
    };
}
