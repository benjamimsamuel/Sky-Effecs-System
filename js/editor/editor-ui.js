import { CONFIG } from '../../config/config.js';
import { PARAMETER_PATHS } from '../environment/schema.js';

const EASING_OPTIONS = [['linear', 'Linear'], ['easeInOutQuad', 'Ease in/out quad'], ['easeInOutCubic', 'Ease in/out cubic']];

/** Presentation layer for the editor. The document and history stay in editor-state. */
export function mountEditorUI(root, state, machine, onAction) {
    root.innerHTML = `
        <section class="editor-shell" aria-label="Cloud skin editor">
            <header class="editor-topbar">
                <div class="product-mark"><span class="product-mark__dot"></span><span>Cloud Effect</span><small>Editor</small></div>
                <div class="editor-document" data-document-label>Untitled skin</div>
                <div class="editor-topbar__actions">
                    <button class="button button--ghost" data-action="load" title="Load skin (Ctrl/⌘ O)">Load</button>
                    <button class="button button--primary" data-action="save" title="Export skin (Ctrl/⌘ S)">Export</button>
                    <span class="toolbar-divider" aria-hidden="true"></span>
                    <button class="icon-button" data-action="undo" aria-label="Undo" title="Undo (Ctrl/⌘ Z)">↶</button>
                    <button class="icon-button" data-action="redo" aria-label="Redo" title="Redo (Ctrl/⌘ Shift Z)">↷</button>
                    <a class="button button--ghost editor-link" href="visualizer.html">Visualizer ↗</a>
                    <input data-input="file" type="file" accept="application/json,.json" hidden>
                </div>
            </header>
            <nav class="editor-sidebar" aria-label="Skin state sequence">
                <div class="panel-heading"><div><span class="eyebrow">Skin sequence</span><h2>Static states</h2></div><span class="count-badge" data-state-count>0</span></div>
                <div class="state-list" data-state-list role="listbox" aria-label="Ordered static states in this skin"></div>
                <div class="state-actions">
                    <button class="button button--subtle" data-action="add-state">+ Add state</button>
                    <button class="button button--subtle" data-action="duplicate-state">Duplicate</button>
                    <button class="button button--danger" data-action="remove-state">Remove</button>
                </div>
                <div class="sidebar-note"><b>↹</b><span>Order controls how this skin uses static States.</span></div>
            </nav>
            <section class="editor-workspace" aria-label="Live cloud preview">
                <div class="workspace-hud"><span class="live-indicator"><i></i> Live preview</span><span data-preview-state>Custom state</span></div>
            </section>
            <aside class="editor-inspector" aria-label="Properties inspector">
                <div class="panel-heading"><div><span class="eyebrow">Inspector</span><h2>Properties</h2></div><span class="dirty-indicator" data-dirty-indicator>Saved</span></div>
                <div class="inspector-scroll">
                    <details class="property-group" open><summary>Skin <span>General</span></summary><div class="property-group__content">
                        <label>Skin ID<input data-field="id" autocomplete="off" spellcheck="false"></label>
                        <label>Name<input data-field="name" autocomplete="off"></label>
                        <label>Default state<select data-field="default"></select></label>
                        <label class="toggle-control"><input data-field="autoplay" type="checkbox"><span>Automatic state progression</span></label>
                    </div></details>
                    <details class="property-group" open><summary>Static state <span data-active-state-label>Selected</span></summary><div class="property-group__content">
                        <label>State ID<input data-field="state-id" autocomplete="off" spellcheck="false"></label>
                        <label>State name<input data-field="state-name" autocomplete="off"></label>
                    </div></details>
                    <details class="property-group" open><summary>Skin placement <span data-sequence-label>Sequence</span></summary><div class="property-group__content">
                        <div class="field-grid"><label>Hold (seconds)<input data-field="sequence-duration" type="number" min="0" step="any"></label><label>Transition (seconds)<input data-field="sequence-transition-duration" type="number" min="0" step="any"></label></div>
                        <div class="field-grid"><label>Delay (seconds)<input data-field="sequence-transition-delay" type="number" min="0" step="any"></label><label>Easing<select data-field="sequence-easing">${EASING_OPTIONS.map(option => '<option value="' + option[0] + '">' + option[1] + '</option>').join('')}</select></label></div>
                        <div class="field-grid"><button class="button button--subtle" data-action="move-up" type="button">Move earlier</button><button class="button button--subtle" data-action="move-down" type="button">Move later</button></div>
                    </div></details>
                    <details class="property-group" open><summary>Appearance <span>Cloud & sky</span></summary><div class="property-group__content parameter-list"></div></details>
                </div>
            </aside>
            <footer class="editor-statusbar" aria-live="polite"><span class="status-message" data-status>Ready</span><span data-history-status>History ready</span><span class="status-shortcuts">⌘/Ctrl + S export · ⌘/Ctrl + Z undo</span></footer>
        </section>`;

    const list = root.querySelector('.parameter-list');
    const file = root.querySelector('[data-input="file"]');
    const status = root.querySelector('[data-status]');
    const stateList = root.querySelector('[data-state-list]');
    const defaultSelect = root.querySelector('[data-field="default"]');
    const dirtyIndicator = root.querySelector('[data-dirty-indicator]');
    const previewState = root.querySelector('[data-preview-state]');
    const historyStatus = root.querySelector('[data-history-status]');
    const input = name => root.querySelector('[data-field="' + name + '"]');

    function setStatus(message, variant = 'info') {
        status.textContent = message;
        status.dataset.variant = variant;
    }
    function syncPreview() {
        machine.loadSkin(state.get(), { autoAdvance: false });
        machine.switchTo(state.getActiveStateId(), { duration: 0 });
        onAction('change');
    }
    function renderStateList(doc) {
        stateList.innerHTML = '';
        for (const [index, item] of state.getSequence().entries()) {
            const current = doc.states[item.stateId];
            const selected = current.id === state.getActiveStateId();
            const isDefault = item.id === doc.defaultSequence;
            const palette = current.parameters?.skyColours;
            const colour = rgbToHex(palette?.[0] || current.parameters?.skyColour2 || machine.getCurrentParameters().skyColour2);
            stateList.insertAdjacentHTML('beforeend',
                '<button class="state-card' + (selected ? ' is-selected' : '') + '" data-state-id="' + escapeHtml(current.id) + '" role="option" aria-selected="' + selected + '">' +
                '<span class="state-card__swatch" style="--state-colour: ' + colour + '"></span><span class="state-card__text"><strong>' + (index + 1) + '. ' + escapeHtml(current.name || current.id) + '</strong><small>' + formatSeconds(item.duration) + ' hold · ' + formatSeconds(item.transition.duration) + ' transition</small></span>' +
                (isDefault ? '<span class="state-card__default" title="Skin start">◆</span>' : '') + '</button>');
        }
    }
    function applySkinMetadata() {
        const doc = state.get();
        input('id').value = doc.id; input('name').value = doc.name || '';
        input('autoplay').checked = doc.autoplay !== false;
        root.querySelector('[data-document-label]').textContent = doc.name || doc.id;
        root.querySelector('[data-state-count]').textContent = Object.keys(doc.states).length;
        dirtyIndicator.textContent = state.isDirty() ? 'Modified' : 'Saved';
        dirtyIndicator.classList.toggle('is-dirty', state.isDirty());
        defaultSelect.innerHTML = '';
        for (const current of Object.values(doc.states)) defaultSelect.insertAdjacentHTML('beforeend', '<option value="' + escapeHtml(current.id) + '">' + escapeHtml(current.name || current.id) + '</option>');
        defaultSelect.value = doc.defaultState;
        renderStateList(doc);
    }
    function refreshStateFields() {
        const current = state.getActiveState();
        if (!current) return;
        input('state-id').value = current.id; input('state-name').value = current.name || '';
        const placement = state.getActiveSequence();
        input('sequence-duration').value = placement?.duration ?? CONFIG.environment.timeline.defaultStateDuration;
        input('sequence-transition-duration').value = placement?.transition?.duration ?? CONFIG.environment.timeline.defaultTransition.duration;
        input('sequence-transition-delay').value = placement?.transition?.delay ?? CONFIG.environment.timeline.defaultTransition.delay;
        input('sequence-easing').value = placement?.transition?.easing ?? CONFIG.environment.timeline.defaultTransition.easing;
        root.querySelector('[data-sequence-label]').textContent = 'Step ' + (state.getSequence().findIndex(item => item.id === placement?.id) + 1);
        root.querySelector('[data-active-state-label]').textContent = current.name || current.id;
        previewState.textContent = current.name || current.id;
        list.innerHTML = '';
        const resolved = machine.getCurrentParameters();
        for (const [key, label] of PARAMETER_PATHS) {
            const value = current.parameters?.[key] ?? resolved[key];
            const limits = CONFIG.environment.limits[key] || { min: 0, max: 1, step: 0.01 };
            const range = rangeLimits(value, limits);
            list.insertAdjacentHTML('beforeend', '<label class="range-field"><span>' + label + '<output data-output="' + key + '">' + formatNumber(value) + '</output></span><span class="numeric-control"><input data-param="' + key + '" type="range" min="' + range.min + '" max="' + range.max + '" step="' + limits.step + '" value="' + value + '"><input data-param-number="' + key + '" type="number" step="any" value="' + value + '" aria-label="' + label + ' numeric value"></span></label>');
        }
        renderPalette('skyColours', 'Sky colours', current.parameters?.skyColours || [current.parameters?.skyColour2, current.parameters?.skyColour1]);
        renderPalette('cloudColours', 'Cloud colours', current.parameters?.cloudColours || [current.parameters?.cloudColour]);
    }
    function renderPalette(key, label, palette) {
        const colours = palette.filter(Array.isArray);
        list.insertAdjacentHTML('beforeend', '<section class="palette-field" data-palette="' + key + '"><span>' + label + '</span><div class="palette-list">' + colours.map((colour, index) => '<span class="palette-entry"><input data-palette-colour="' + key + '" data-index="' + index + '" type="color" value="' + rgbToHex(colour) + '" aria-label="' + label + ' ' + (index + 1) + '"><span class="palette-components">' + colour.slice(0, 3).map((component, channel) => '<input data-palette-component="' + key + '" data-index="' + index + '" data-channel="' + channel + '" type="number" step="any" value="' + component + '" aria-label="' + label + ' ' + (index + 1) + ' ' + ['red', 'green', 'blue'][channel] + '">').join('') + '</span><button type="button" data-palette-remove="' + key + '" data-index="' + index + '" aria-label="Remove ' + label + ' ' + (index + 1) + '"' + (colours.length <= 1 ? ' disabled title="A palette needs one colour"' : '') + '>−</button></span>').join('') + '<button class="button button--subtle palette-add" type="button" data-palette-add="' + key + '">+ Add colour</button></div></section>');
    }
    function refresh(message) {
        applySkinMetadata(); refreshStateFields();
        historyStatus.textContent = state.canUndo() || state.canRedo() ? 'History: ' + (state.canUndo() ? 'undo' : '') + (state.canUndo() && state.canRedo() ? ' / ' : '') + (state.canRedo() ? 'redo' : '') : 'History ready';
        if (message) setStatus(message);
    }
    function patchCurrentState(patch, message = 'State modified', shouldRefresh = true) {
        state.patchState(patch); syncPreview();
        if (shouldRefresh) refresh(message);
        else {
            dirtyIndicator.textContent = 'Modified';
            dirtyIndicator.classList.add('is-dirty');
            setStatus(message);
        }
    }
    function editablePalette(key) {
        const parameters = state.getActiveState().parameters || {};
        const legacy = key === 'skyColours'
            ? [parameters.skyColour2, parameters.skyColour1]
            : [parameters.cloudColour];
        const palette = Array.isArray(parameters[key]) ? parameters[key] : legacy;
        return palette.filter(Array.isArray).map(colour => colour.slice(0, 3));
    }
    function saveStateField() {
        const nextId = input('state-id').value.trim() || state.getActiveStateId();
        const nextName = input('state-name').value.trim();
        try {
            if (nextId !== state.getActiveStateId() || nextName !== state.getActiveState().name) state.renameState(nextId, nextName);
            syncPreview(); refresh('State details updated');
        } catch (error) { refresh(); setStatus(error.message, 'error'); }
    }
    function saveSequenceField() {
        try {
            state.patchSequence({
                duration: Math.max(0, Number(input('sequence-duration').value) || 0),
                transition: {
                    duration: Math.max(0, Number(input('sequence-transition-duration').value) || 0),
                    delay: Math.max(0, Number(input('sequence-transition-delay').value) || 0),
                    easing: input('sequence-easing').value,
                },
            });
            syncPreview(); refresh('Skin placement updated');
        } catch (error) { refresh(); setStatus(error.message, 'error'); }
    }

    root.addEventListener('input', event => {
        if (!event.target.matches('[data-param], [data-param-number]')) return;
        const key = event.target.dataset.param || event.target.dataset.paramNumber;
        const value = numericValue(event.target.value);
        if (value === null) return;
        const control = root.querySelector('[data-param="' + key + '"]');
        const numeric = root.querySelector('[data-param-number="' + key + '"]');
        synchronizeRange(control, value, CONFIG.environment.limits[key]);
        numeric.value = value;
        const output = root.querySelector('[data-output="' + key + '"]');
        if (output) output.value = formatNumber(value);
        patchCurrentState({ parameters: { [key]: value } }, 'State modified', false);
    });
    root.addEventListener('click', event => {
        const add = event.target.closest('[data-palette-add]');
        const remove = event.target.closest('[data-palette-remove]');
        if (!add && !remove) return;
        const key = (add || remove).dataset.paletteAdd || (add || remove).dataset.paletteRemove;
        const palette = editablePalette(key);
        if (add) palette.push([1, 1, 1]);
        if (remove && palette.length > 1) palette.splice(Number(remove.dataset.index), 1);
        patchCurrentState({ parameters: { [key]: palette } }, add ? 'Colour added' : 'Colour removed');
    });
    root.addEventListener('change', event => {
        if (!event.target.matches('[data-palette-colour]')) return;
        const key = event.target.dataset.paletteColour;
        const palette = editablePalette(key);
        palette[Number(event.target.dataset.index)] = hexToRgb(event.target.value);
        patchCurrentState({ parameters: { [key]: palette } }, 'Colour updated', false);
    });
    root.addEventListener('input', event => {
        if (!event.target.matches('[data-palette-component]')) return;
        const value = numericValue(event.target.value);
        if (value === null) return;
        const key = event.target.dataset.paletteComponent;
        const index = Number(event.target.dataset.index);
        const channel = Number(event.target.dataset.channel);
        const palette = editablePalette(key);
        palette[index][channel] = value;
        const colour = root.querySelector('[data-palette-colour="' + key + '"][data-index="' + index + '"]');
        if (colour) colour.value = rgbToHex(palette[index]);
        patchCurrentState({ parameters: { [key]: palette } }, 'Colour updated', false);
    });
    stateList.addEventListener('click', event => {
        const card = event.target.closest('[data-state-id]');
        if (!card) return;
        state.selectState(card.dataset.stateId); syncPreview(); refresh('Selected ' + (state.getActiveState().name || state.getActiveStateId()));
    });
    defaultSelect.onchange = () => { state.setDefaultState(defaultSelect.value); syncPreview(); refresh('Default state updated'); };
    input('autoplay').onchange = event => { state.setAutoplay(event.target.checked); syncPreview(); refresh(event.target.checked ? 'Autoplay enabled for export' : 'Autoplay disabled for export'); };
    input('id').onchange = event => {
        const id = event.target.value.trim();
        if (!id) { refresh(); setStatus('Skin ID is required.', 'error'); return; }
        state.rename(id, input('name').value.trim()); syncPreview(); refresh('Skin metadata updated');
    };
    input('name').onchange = event => { state.rename(input('id').value.trim(), event.target.value.trim()); syncPreview(); refresh('Skin metadata updated'); };
    ['state-id', 'state-name'].forEach(name => input(name).addEventListener('change', saveStateField));
    ['sequence-duration', 'sequence-transition-duration', 'sequence-transition-delay', 'sequence-easing'].forEach(name => input(name).addEventListener('change', saveSequenceField));
    root.querySelector('[data-action="add-state"]').onclick = () => {
        const id = uniqueStateId('state', state.get().states); state.addState(id, 'New State'); syncPreview(); refresh('New state added');
    };
    root.querySelector('[data-action="duplicate-state"]').onclick = () => {
        const current = state.getActiveState(); const id = uniqueStateId(current.id + '-copy', state.get().states);
        state.addState(id, (current.name || current.id) + ' Copy'); syncPreview(); refresh('State duplicated');
    };
    root.querySelector('[data-action="remove-state"]').onclick = () => {
        try { state.removeState(); syncPreview(); refresh('State removed'); } catch (error) { setStatus(error.message, 'error'); }
    };
    root.querySelector('[data-action="move-up"]').onclick = () => { if (state.moveState(state.getActiveStateId(), -1)) { syncPreview(); refresh('State moved earlier in skin'); } };
    root.querySelector('[data-action="move-down"]').onclick = () => { if (state.moveState(state.getActiveStateId(), 1)) { syncPreview(); refresh('State moved later in skin'); } };
    root.querySelector('[data-action="load"]').onclick = () => file.click();
    file.onchange = async () => { if (file.files[0]) await onAction('load', file.files[0]); file.value = ''; };
    root.querySelector('[data-action="save"]').onclick = () => onAction('save', state.get());
    root.querySelector('[data-action="undo"]').onclick = () => applyHistory('undo');
    root.querySelector('[data-action="redo"]').onclick = () => applyHistory('redo');
    function applyHistory(action) {
        if (!state[action]()) { setStatus('Nothing to ' + action + '.'); return; }
        syncPreview(); refresh(action === 'undo' ? 'Undid last change' : 'Redid last change');
    }
    function onKeydown(event) {
        if (!(event.ctrlKey || event.metaKey) || event.altKey || event.target.matches('input, select, textarea')) return;
        if (event.key.toLowerCase() === 's') { event.preventDefault(); onAction('save', state.get()); }
        if (event.key.toLowerCase() === 'o') { event.preventDefault(); file.click(); }
        if (event.key.toLowerCase() === 'z') { event.preventDefault(); applyHistory(event.shiftKey ? 'redo' : 'undo'); }
    }
    document.addEventListener('keydown', onKeydown);
    refresh();
    return { refresh, setStatus, destroy() { document.removeEventListener('keydown', onKeydown); } };
}

function uniqueStateId(base, states) { let id = base; let index = 2; while (states[id]) id = base + '-' + index++; return id; }
function formatSeconds(value) { return Number(value ?? 0).toFixed(Number.isInteger(value ?? 0) ? 0 : 1) + 's'; }
function formatNumber(value) { return Number(value).toFixed(3); }
function numericValue(value) { return value.trim() !== '' && Number.isFinite(Number(value)) ? Number(value) : null; }
function rangeLimits(value, limits) { return { min: Math.min(limits.min, value), max: Math.max(limits.max, value) }; }
function synchronizeRange(control, value, limits) { const range = rangeLimits(value, limits || { min: value, max: value }); control.min = range.min; control.max = range.max; control.value = value; }
function rgbToHex(rgb) { return '#' + rgb.slice(0, 3).map(v => Math.round(Math.max(0, Math.min(1, v)) * 255).toString(16).padStart(2, '0')).join(''); }
function hexToRgb(hex) { return [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255); }
function escapeHtml(value) { return String(value).replace(/[&<>'"]/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', "'": '&#39;', '"': '&quot;' }[char])); }
