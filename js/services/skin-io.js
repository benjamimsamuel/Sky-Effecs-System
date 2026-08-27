import { normalizeSkinDocument, validateSkinDocument } from '../environment/schema.js';
import { clone } from '../utils/deep.js';
import { createSkin } from '../../states/index.js';

export async function readSkinFile(file) {
    const text = await file.text();
    return parseSkinText(text);
}

export function parseSkinText(text) {
    const data = JSON.parse(text);
    return normalizeSkinDocument(data);
}

export function serializeSkin(skin) {
    validateSkinDocument(skin);
    return JSON.stringify(normalizeSkinDocument(skin), null, 2);
}

export function downloadSkin(skin) {
    const blob = new Blob([serializeSkin(skin)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = `${skin.id || 'cloud-skin'}.json`;
    anchor.click();
    queueMicrotask(() => URL.revokeObjectURL(url));
}

export async function loadBuiltInSkins(manifestUrl = 'skins/manifest.json') {
    const response = await fetch(manifestUrl, { cache: 'no-store' });
    if (!response.ok) throw new Error(`Failed to load skin manifest (${response.status}).`);
    const manifest = await response.json();
    if (!Array.isArray(manifest.skins)) throw new Error('Skin manifest is invalid.');
    // Resolve entries against the manifest itself so a manifest can be hosted
    // from any base URL (and does not depend on the page that loaded it).
    const manifestLocation = response.url || manifestUrl;
    return Promise.all(manifest.skins.map(async entry => {
        const skinUrl = resolveSkinUrl(entry.file, manifestLocation);
        const skinResponse = await fetch(skinUrl, { cache: 'no-store' });
        if (!skinResponse.ok) throw new Error(`Failed to load skin ${entry.id} (${skinResponse.status}).`);
        return normalizeSkinDocument(await skinResponse.json());
    }));
}

function resolveSkinUrl(file, manifestLocation) {
    const manifest = new URL(manifestLocation, globalThis.location?.href);
    // Accept the original "skins/file.json" manifest convention as well as
    // the new manifest-relative convention used by bundled skin folders.
    if (file.startsWith('skins/') && manifest.pathname.endsWith('/skins/manifest.json')) {
        return new URL('../' + file, manifest).href;
    }
    return new URL(file, manifest).href;
}

export function createEditableSkin(id, name, parameters) {
    return clone(createSkin(id, name, parameters));
}
