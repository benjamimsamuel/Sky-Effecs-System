import { CONFIG } from '../../config/config.js';

export function getWebGLContext(canvas) {
    for (const contextName of CONFIG.canvas.webglContextNames) {
        const gl = canvas.getContext(contextName, CONFIG.canvas.contextAttributes);
        if (gl) {
            return gl;
        }
    }

    return null;
}

export function compileShader(gl, source, type) {
    const shader = gl.createShader(type);
    if (!shader) {
        throw new Error('Não foi possível criar o shader.');
    }

    gl.shaderSource(shader, source);
    gl.compileShader(shader);

    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
        const info = gl.getShaderInfoLog(shader) || 'Erro desconhecido.';
        gl.deleteShader(shader);
        throw new Error(CONFIG.messages.shaderCompilePrefix + info);
    }

    return shader;
}

export function createProgram(gl, vertexSource, fragmentSource) {
    const vertexShader = compileShader(gl, vertexSource, gl.VERTEX_SHADER);
    const fragmentShader = compileShader(gl, fragmentSource, gl.FRAGMENT_SHADER);
    const program = gl.createProgram();

    if (!program) {
        gl.deleteShader(vertexShader);
        gl.deleteShader(fragmentShader);
        throw new Error('Não foi possível criar o programa WebGL.');
    }

    gl.attachShader(program, vertexShader);
    gl.attachShader(program, fragmentShader);
    gl.linkProgram(program);

    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
        const info = gl.getProgramInfoLog(program) || 'Erro desconhecido.';
        gl.deleteProgram(program);
        gl.deleteShader(vertexShader);
        gl.deleteShader(fragmentShader);
        throw new Error(CONFIG.messages.programLinkPrefix + info);
    }

    gl.deleteShader(vertexShader);
    gl.deleteShader(fragmentShader);

    return program;
}

export function initializeFullscreenQuad(gl, program) {
    const buffer = gl.createBuffer();
    if (!buffer) {
        throw new Error('Não foi possível criar o buffer do quad.');
    }

    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferData(
        gl.ARRAY_BUFFER,
        new Float32Array(CONFIG.rendering.fullscreenQuad),
        gl.STATIC_DRAW,
    );

    const positionLocation = gl.getAttribLocation(program, 'a_position');
    if (positionLocation < 0) {
        throw new Error('Atributo a_position não encontrado no programa WebGL.');
    }

    gl.enableVertexAttribArray(positionLocation);
    gl.vertexAttribPointer(positionLocation, 2, gl.FLOAT, false, 0, 0);

    return buffer;
}

export function getUniformLocations(gl, program, extraNames = []) {
    const locations = {
        time: gl.getUniformLocation(program, 'u_time'),
        resolution: gl.getUniformLocation(program, 'u_resolution'),
        mouse: gl.getUniformLocation(program, 'u_mouse'),
    };
    for (const name of extraNames) {
        locations[name] = gl.getUniformLocation(program, `u_${name}`);
    }
    return Object.freeze(locations);
}

export function resizeCanvas(gl, canvas, uniforms) {
    const width = window.innerWidth;
    const height = window.innerHeight;

    canvas.width = width;
    canvas.height = height;
    gl.viewport(0, 0, width, height);

    if (uniforms.resolution) {
        gl.uniform2f(uniforms.resolution, width, height);
    }
}
