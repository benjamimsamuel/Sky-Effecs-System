import { clone, merge } from '../utils/deep.js';
import { createSkin } from '../environment/states.js';

export function createEditorState(initial = createSkin('custom-skin', 'Custom Cloud Skin', {})) {
    let document = clone(initial);
    let activeStateId = document.defaultState || Object.keys(document.states)[0];
    let dirty = false;
    let undoStack = [];
    let redoStack = [];

    const snapshot = () => ({ document: clone(document), activeStateId });
    const activeState = () => document.states[activeStateId];
    const activeSequence = () => document.sequence.find(item => item.stateId === activeStateId) || document.sequence[0];

    function commit(mutator) {
        undoStack.push(snapshot());
        if (undoStack.length > 100) undoStack.shift();
        mutator();
        dirty = true;
        redoStack = [];
    }

    return {
        get() { return clone(document); },
        getActiveState() { return clone(activeState()); },
        getActiveSequence() { return clone(activeSequence()); },
        getSequence() { return clone(document.sequence); },
        getActiveStateId() { return activeStateId; },
        isDirty() { return dirty; },
        canUndo() { return undoStack.length > 0; },
        canRedo() { return redoStack.length > 0; },
        replace(next) { document = clone(next); activeStateId = document.defaultState || Object.keys(document.states)[0]; dirty = false; undoStack = []; redoStack = []; },
        selectState(id) { if (!document.states[id]) throw new Error(`Unknown skin state: ${id}`); activeStateId = id; },
        renameState(nextId, name) {
            if (!nextId || typeof nextId !== 'string') throw new Error('State ID is required.');
            if (nextId !== activeStateId && document.states[nextId]) throw new Error(`State id already exists: ${nextId}`);
            commit(() => {
                const current = document.states[activeStateId];
                delete document.states[activeStateId];
                current.id = nextId;
                current.name = name;
                document.states[nextId] = current;
                document.sequence.forEach(item => { if (item.stateId === activeStateId) item.stateId = nextId; });
                if (document.defaultState === activeStateId) document.defaultState = nextId;
                activeStateId = nextId;
            });
        },
        rename(id, name) {
            if (!id || typeof id !== 'string') throw new Error('Skin ID is required.');
            commit(() => { document.id = id; document.name = name || id; });
        },
        patchState(patch) { commit(() => { document.states[activeStateId] = merge(document.states[activeStateId], patch); }); },
        patchSequence(patch) { commit(() => { Object.assign(activeSequence(), merge(activeSequence(), patch)); }); },
        addState(id, name, sourceStateId = activeStateId) {
            if (document.states[id]) throw new Error(`State id already exists: ${id}`);
            const source = document.states[sourceStateId] || activeState();
            commit(() => {
                document.states[id] = merge(source, { id, name: name || id });
                document.sequence.push({ id, stateId: id, duration: 10, transition: { duration: 2, delay: 0, easing: 'easeInOutCubic' } });
                activeStateId = id;
            });
        },
        removeState(id = activeStateId) {
            if (Object.keys(document.states).length <= 1) throw new Error('A skin must contain at least one state.');
            commit(() => {
                delete document.states[id];
                document.sequence = document.sequence.filter(item => item.stateId !== id);
                activeStateId = document.defaultState === id ? Object.keys(document.states)[0] : activeStateId;
                document.defaultState = document.defaultState === id ? activeStateId : document.defaultState;
            });
        },
        setDefaultState(id) {
            commit(() => {
                if (!document.states[id]) throw new Error(`Unknown skin state: ${id}`);
                document.defaultState = id;
                document.defaultSequence = document.sequence.find(item => item.stateId === id)?.id || document.sequence[0].id;
            });
        },
        setAutoplay(enabled) { commit(() => { document.autoplay = Boolean(enabled); }); },
        moveState(id, direction) {
            const index = document.sequence.findIndex(item => item.stateId === id);
            const nextIndex = index + direction;
            if (index < 0 || nextIndex < 0 || nextIndex >= document.sequence.length) return false;
            commit(() => { [document.sequence[index], document.sequence[nextIndex]] = [document.sequence[nextIndex], document.sequence[index]]; });
            return true;
        },
        undo() {
            if (!undoStack.length) return false;
            redoStack.push(snapshot());
            const previous = undoStack.pop();
            document = previous.document;
            activeStateId = previous.activeStateId;
            dirty = true;
            return true;
        },
        redo() {
            if (!redoStack.length) return false;
            undoStack.push(snapshot());
            const next = redoStack.pop();
            document = next.document;
            activeStateId = next.activeStateId;
            dirty = true;
            return true;
        },
    };
}
