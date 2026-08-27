import { createFragmentShaderSource, createVertexShaderSource } from './shaders.js';
import { createProgram, getUniformLocations, getWebGLContext, initializeFullscreenQuad, resizeCanvas } from '../core/webgl.js';
import { CONFIG } from '../../config/config.js';

const DYNAMIC_PARAMETERS = ['cloudScale', 'cloudDark', 'cloudLight', 'cloudCover', 'cloudAlpha', 'skyTint', 'skyColour1', 'skyColour2', 'cloudColour', 'mouseInfluence'];

export function showFallback(canvas, message, variant = 'error') {
    const fallback = document.createElement('div');
    fallback.className = `webgl-fallback webgl-fallback--${variant}`;
    fallback.textContent = message;
    document.body.appendChild(fallback);
    canvas.remove();
}

export function createRenderer(canvas) {
    const gl = getWebGLContext(canvas);
    if (!gl) throw new Error(CONFIG.messages.unsupported);

    let program;
    try {
        program = createProgram(gl, createVertexShaderSource(), createFragmentShaderSource(CONFIG.shader));
    } catch (error) {
        throw error;
    }

    gl.useProgram(program);
    const quadBuffer = initializeFullscreenQuad(gl, program);
    const uniforms = getUniformLocations(gl, program, DYNAMIC_PARAMETERS);
    const palettes = createPaletteTextures(gl, program, uniforms);
    let motionTime = 0;
    resizeCanvas(gl, canvas, uniforms);

    const onResize = () => resizeCanvas(gl, canvas, uniforms);
    window.addEventListener('resize', onResize);

    function setParameters(parameters) {
        if (Number.isFinite(parameters.motionTime)) motionTime = parameters.motionTime;
        for (const key of DYNAMIC_PARAMETERS) {
            const location = uniforms[key];
            const value = parameters[key];
            if (location == null || value == null) continue;
            if (Array.isArray(value)) gl.uniform3fv(location, value);
            else gl.uniform1f(location, value);
        }
        palettes.update(parameters.skyColours, parameters.cloudColours, parameters);
    }

    function render(_timeSeconds, pointer) {
        gl.uniform1f(uniforms.time, motionTime);
        gl.uniform2f(uniforms.mouse, pointer.x, pointer.y);
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    }

    function destroy() {
        window.removeEventListener('resize', onResize);
        gl.deleteBuffer(quadBuffer);
        palettes.destroy();
        gl.deleteProgram(program);
    }

    return { gl, setParameters, render, destroy };
}

function createPaletteTextures(gl, program, uniforms) {
    const sky = gl.createTexture();
    const cloud = gl.createTexture();
    if (!sky || !cloud) throw new Error('Unable to create colour palette textures.');
    const maxWidth = gl.getParameter(gl.MAX_TEXTURE_SIZE);
    const upload = (texture, unit, location, colours) => {
        const palette = Array.isArray(colours) && colours.length ? colours : [[1, 1, 1]];
        const samples = palette.length > maxWidth ? resamplePalette(palette, maxWidth) : palette;
        const bytes = new Uint8Array(samples.flatMap(colour => colour.slice(0, 3).map(channel => Math.round(Math.max(0, Math.min(1, channel)) * 255))));
        gl.activeTexture(gl.TEXTURE0 + unit);
        gl.bindTexture(gl.TEXTURE_2D, texture);
        gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, samples.length, 1, 0, gl.RGB, gl.UNSIGNED_BYTE, bytes);
        if (location) gl.uniform1i(location, unit);
    };
    return {
        update(skyColours, cloudColours, parameters) {
            upload(sky, 0, gl.getUniformLocation(program, 'u_skyPalette'), skyColours || [parameters.skyColour2, parameters.skyColour1]);
            upload(cloud, 1, gl.getUniformLocation(program, 'u_cloudPalette'), cloudColours || [parameters.cloudColour]);
        },
        destroy() { gl.deleteTexture(sky); gl.deleteTexture(cloud); },
    };
}

function resamplePalette(colours, length) {
    if (length <= 1) return [colours[0]];
    return Array.from({ length }, (_, index) => {
        const position = index / (length - 1) * (colours.length - 1);
        const left = Math.floor(position);
        const right = Math.min(left + 1, colours.length - 1);
        const amount = position - left;
        return colours[left].map((channel, component) => channel + (colours[right][component] - channel) * amount);
    });
}

export { DYNAMIC_PARAMETERS };
