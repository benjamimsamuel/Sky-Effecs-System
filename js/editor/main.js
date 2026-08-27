import { CONFIG } from '../../config/config.js';
import { createRenderer, showFallback } from '../rendering/renderer.js';
import { attachPointerInput, createPointerState } from '../input/pointer.js';
import { createStateMachine } from '../environment/state-machine.js';
import { createEditorState } from './editor-state.js';
import { mountEditorUI } from './editor-ui.js';
import { createEditableSkin, downloadSkin, readSkinFile } from '../services/skin-io.js';

const canvas = document.getElementById(CONFIG.canvas.editorId);
if (!canvas) throw new Error(CONFIG.messages.canvasMissing);

try {
    const renderer = createRenderer(canvas);
    const pointer = createPointerState();
    const detach = attachPointerInput(pointer);
    const machine = createStateMachine({ autoAdvance: false });
    const state = createEditorState(createEditableSkin('custom-skin', 'Custom Cloud Skin', machine.getCurrentParameters()));

    const ui = mountEditorUI(document.getElementById('editorRoot'), state, machine, async (action, payload) => {
        if (action === 'load') {
            try {
                const skin = await readSkinFile(payload);
                state.replace(skin);
                machine.loadSkin(skin, { autoAdvance: false });
                machine.switchTo(state.getActiveStateId(), { duration: 0 });
                ui.refresh();
                ui.setStatus(`Loaded ${skin.name || skin.id}`);
            } catch (error) { ui.setStatus(`Load failed: ${error.message}`); }
        } else if (action === 'save') {
            try { downloadSkin(payload); ui.setStatus('Skin exported'); }
            catch (error) { ui.setStatus(`Export failed: ${error.message}`); }
        } else if (action === 'change') {
            renderer.setParameters(machine.getCurrentParameters());
        }
    });

    machine.loadSkin(state.get(), { autoAdvance: false });
    machine.switchTo(state.getActiveStateId(), { duration: 0 });

    const start = performance.now();
    function frame(now) {
        renderer.setParameters(machine.update(now));
        renderer.render((now - start) * CONFIG.rendering.timeScale, pointer);
        requestAnimationFrame(frame);
    }
    requestAnimationFrame(frame);

    window.addEventListener('beforeunload', () => { ui.destroy(); detach(); renderer.destroy(); });
} catch (error) {
    console.error(error);
    showFallback(canvas, error.message, 'error');
}
