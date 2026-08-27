import { CONFIG } from '../../config/config.js';
import { clamp } from '../utils/clamp.js';

export function createPointerState() {
    return {
        x: CONFIG.input.initialX,
        y: CONFIG.input.initialY,
    };
}

export function updatePointer(state, clientX, clientY, viewportWidth, viewportHeight) {
    state.x = clamp(clientX / viewportWidth, 0, 1);
    state.y = clamp(1 - clientY / viewportHeight, 0, 1);
}

export function attachPointerInput(state) {
    const onMouseMove = (event) => {
        updatePointer(state, event.clientX, event.clientY, window.innerWidth, window.innerHeight);
    };

    const onTouchMove = (event) => {
        if (event.touches.length > 0) {
            const touch = event.touches[0];
            updatePointer(state, touch.clientX, touch.clientY, window.innerWidth, window.innerHeight);
        }
    };

    const onTouchEnd = () => {
        state.x = CONFIG.input.initialX;
        state.y = CONFIG.input.initialY;
    };

    window.addEventListener('mousemove', onMouseMove);
    window.addEventListener('touchmove', onTouchMove, CONFIG.input.touchListenerOptions);
    window.addEventListener('touchend', onTouchEnd);

    return () => {
        window.removeEventListener('mousemove', onMouseMove);
        window.removeEventListener('touchmove', onTouchMove, CONFIG.input.touchListenerOptions);
        window.removeEventListener('touchend', onTouchEnd);
    };
}
