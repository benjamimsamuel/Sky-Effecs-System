import { CONFIG } from '../config/config.js';
import { createStateMachine } from './environment/state-machine.js';
import { createRenderer, showFallback } from './rendering/renderer.js';
import { attachPointerInput, createPointerState } from './input/pointer.js';
import { loadBuiltInSkins, readSkinFile } from './services/skin-io.js';

const canvas = document.getElementById(CONFIG.canvas.visualizerId);
try {
    const renderer = createRenderer(canvas);
    const pointer = createPointerState();
    const machine = createStateMachine({ autoAdvance: false });
    const skinSelect = document.getElementById('skinSelect');
    const stateSelect = document.getElementById('stateSelect');
    const file = document.getElementById('skinFile');
    const status = document.getElementById('skinStatus');
    const timelineStatus = document.getElementById('timelineStatus');
    const autoplay = document.getElementById('autoplay');
    const skins = new Map();
    let lastSequenceId = null;

    function populateStates(skin) {
        stateSelect.innerHTML = '';
        for (const [index, item] of skin.sequence.entries()) {
            const state = skin.states[item.stateId];
            stateSelect.insertAdjacentHTML('beforeend', `<option value="${escapeHtml(item.id)}">${index + 1}. ${escapeHtml(state.name || state.id)}</option>`);
        }
        stateSelect.value = skin.defaultSequence;
    }

    function selectSkin(skin, autoAdvance = skin.autoplay !== false) {
        if (!skin) return;
        skins.set(skin.id, skin);
        machine.loadSkin(skin, { autoAdvance });
        populateStates(skin);
        machine.switchTo(skin.defaultSequence, { duration: 0 });
        lastSequenceId = skin.defaultSequence;
        status.textContent = `Viewing ${skin.name || skin.id}`;
    }

    function switchState(id) {
        machine.switchTo(id);
        const definition = machine.getStateDefinition();
        status.textContent = `Viewing ${definition?.name || id}`;
        lastSequenceId = machine.getSequenceId();
    }

    async function initialize() {
        status.textContent = 'Loading built-in skins…';
        const builtInSkins = await loadBuiltInSkins();
        for (const skin of builtInSkins) {
            skins.set(skin.id, skin);
            skinSelect.insertAdjacentHTML('beforeend', `<option value="${escapeHtml(skin.id)}">${escapeHtml(skin.name || skin.id)}</option>`);
        }
        if (builtInSkins.length) selectSkin(builtInSkins[0], builtInSkins[0].autoplay !== false);
        else status.textContent = 'No built-in skins were found.';
    }

    skinSelect.onchange = () => selectSkin(skins.get(skinSelect.value), autoplay.checked);
    stateSelect.onchange = () => switchState(stateSelect.value);
    autoplay.onchange = () => machine.setAutoAdvance(autoplay.checked);
    document.getElementById('loadSkin').onclick = () => file.click();
    file.onchange = async () => {
        if (!file.files[0]) return;
        try {
            const skin = await readSkinFile(file.files[0]);
            if (!skins.has(skin.id)) skinSelect.insertAdjacentHTML('beforeend', `<option value="${escapeHtml(skin.id)}">${escapeHtml(skin.name || skin.id)} (imported)</option>`);
            skins.set(skin.id, skin);
            skinSelect.value = skin.id;
            selectSkin(skin, skin.autoplay !== false);
        } catch (error) { status.textContent = `Load failed: ${error.message}`; }
        file.value = '';
    };

    initialize().catch(error => { status.textContent = `Initialization failed: ${error.message}`; throw error; });

    const detach = attachPointerInput(pointer);
    const start = performance.now();
    function frame(now) {
        renderer.setParameters(machine.update(now));
        renderer.render((now - start) * CONFIG.rendering.timeScale, pointer);
        const timeline = machine.getTimelineState(now);
        if (timeline.sequenceId !== lastSequenceId) {
            lastSequenceId = timeline.sequenceId;
            stateSelect.value = timeline.sequenceId;
            const definition = machine.getStateDefinition(timeline.stateId);
            status.textContent = `Viewing ${definition?.name || timeline.stateId}`;
        }
        if (timeline.duration > 0) {
            timelineStatus.textContent = timeline.autoAdvance ? `Next state in ${timeline.remaining.toFixed(1)}s` : 'State playback paused';
        } else timelineStatus.textContent = 'Static state';
        requestAnimationFrame(frame);
    }
    requestAnimationFrame(frame);
    window.addEventListener('beforeunload', () => { detach(); renderer.destroy(); });
} catch (error) {
    console.error(error);
    showFallback(canvas, error.message, 'error');
}

function escapeHtml(value) { return String(value).replace(/[&<>'"]/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', "'": '&#39;', '"': '&quot;' }[char])); }
