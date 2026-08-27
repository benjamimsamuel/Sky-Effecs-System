function glslFloat(value) {
    const numericValue = Number(value);
    if (!Number.isFinite(numericValue)) {
        throw new TypeError(`Valor numérico GLSL inválido: ${value}`);
    }

    const literal = String(numericValue);
    return Number.isInteger(numericValue) ? `${literal}.0` : literal;
}

function glslInt(value) {
    const numericValue = Number(value);
    if (!Number.isInteger(numericValue)) {
        throw new TypeError(`Valor inteiro GLSL inválido: ${value}`);
    }

    return String(numericValue);
}

function vec3(values) {
    return `vec3(${values.map(glslFloat).join(', ')})`;
}

function mat2(values) {
    return `mat2(${values.map(glslFloat).join(', ')})`;
}

export function createVertexShaderSource() {
    return `
        attribute vec2 a_position;
        varying vec2 v_uv;
        void main() {
            v_uv = (a_position + 1.0) * 0.5;
            gl_Position = vec4(a_position, 0.0, 1.0);
        }
    `;
}

export function createFragmentShaderSource(shaderConfig) {
    const { fbm, detailR, detailF, detailC, detailC1, matrix } = shaderConfig;
    return `
        precision highp float;
        varying vec2 v_uv;
        uniform float u_time;
        uniform vec2 u_resolution;
        uniform vec2 u_mouse;
        uniform float u_cloudScale;
        uniform float u_cloudDark;
        uniform float u_cloudLight;
        uniform float u_cloudCover;
        uniform float u_cloudAlpha;
        uniform float u_skyTint;
        uniform vec3 u_skyColour1;
        uniform vec3 u_skyColour2;
        uniform vec3 u_cloudColour;
        uniform sampler2D u_skyPalette;
        uniform sampler2D u_cloudPalette;
        uniform float u_mouseInfluence;

        const mat2 m = ${mat2(matrix)};

        vec2 hash(vec2 p) {
            p = vec2(dot(p, vec2(127.1, 311.7)), dot(p, vec2(269.5, 183.3)));
            return -1.0 + 2.0 * fract(sin(p) * 43758.5453123);
        }

        float noise(in vec2 p) {
            const float K1 = 0.366025404;
            const float K2 = 0.211324865;
            vec2 i = floor(p + (p.x + p.y) * K1);
            vec2 a = p - i + (i.x + i.y) * K2;
            vec2 o = (a.x > a.y) ? vec2(1.0, 0.0) : vec2(0.0, 1.0);
            vec2 b = a - o + K2;
            vec2 c = a - 1.0 + 2.0 * K2;
            vec3 h = max(0.5 - vec3(dot(a, a), dot(b, b), dot(c, c)), 0.0);
            vec3 n = h * h * h * h * vec3(dot(a, hash(i + 0.0)), dot(b, hash(i + o)), dot(c, hash(i + 1.0)));
            return dot(n, vec3(70.0));
        }

        float fbm(vec2 n) {
            float total = 0.0, amplitude = ${glslFloat(fbm.initialAmplitude)};
            for (int i = 0; i < ${glslInt(fbm.iterations)}; i++) {
                total += noise(n) * amplitude;
                n = m * n;
                amplitude *= ${glslFloat(fbm.amplitudeMultiplier)};
            }
            return total;
        }

        void main() {
            vec2 p = v_uv;
            vec2 uv = p * vec2(u_resolution.x / u_resolution.y, 1.0);
            uv += (u_mouse - 0.5) * u_mouseInfluence;
            // u_time is an accumulated motion phase supplied by the state
            // machine. It is never reset when a skin advances to another
            // static state, so changing speed cannot jump the cloud field.
            float time = u_time;
            float q = fbm(uv * u_cloudScale * 0.5);

            float r = 0.0;
            vec2 uv_r = uv * u_cloudScale;
            uv_r -= q - time;
            float weight = ${glslFloat(detailR.initialWeight)};
            for (int i = 0; i < ${glslInt(detailR.iterations)}; i++) {
                r += abs(weight * noise(uv_r));
                uv_r = m * uv_r + time;
                weight *= ${glslFloat(detailR.weightMultiplier)};
            }

            float f = 0.0;
            vec2 uv_f = uv * u_cloudScale;
            uv_f -= q - time;
            weight = ${glslFloat(detailF.initialWeight)};
            for (int i = 0; i < ${glslInt(detailF.iterations)}; i++) {
                f += weight * noise(uv_f);
                uv_f = m * uv_f + time;
                weight *= ${glslFloat(detailF.weightMultiplier)};
            }
            f *= r + f;

            float c = 0.0;
            float time_c = u_time * ${glslFloat(detailC.timeMultiplier)};
            vec2 uv_c = uv * u_cloudScale * ${glslFloat(detailC.scaleMultiplier)};
            uv_c -= q - time_c;
            weight = ${glslFloat(detailC.initialWeight)};
            for (int i = 0; i < ${glslInt(detailC.iterations)}; i++) {
                c += weight * noise(uv_c);
                uv_c = m * uv_c + time_c;
                weight *= ${glslFloat(detailC.weightMultiplier)};
            }

            float c1 = 0.0;
            float time_c1 = u_time * ${glslFloat(detailC1.timeMultiplier)};
            vec2 uv_c1 = uv * u_cloudScale * ${glslFloat(detailC1.scaleMultiplier)};
            uv_c1 -= q - time_c1;
            weight = ${glslFloat(detailC1.initialWeight)};
            for (int i = 0; i < ${glslInt(detailC1.iterations)}; i++) {
                c1 += abs(weight * noise(uv_c1));
                uv_c1 = m * uv_c1 + time_c1;
                weight *= ${glslFloat(detailC1.weightMultiplier)};
            }
            c += c1;

            vec3 skycolour = texture2D(u_skyPalette, vec2(clamp(p.y, 0.0, 1.0), 0.5)).rgb;
            vec3 cloudcolour = texture2D(u_cloudPalette, vec2(clamp(f + c, 0.0, 1.0), 0.5)).rgb * clamp((u_cloudDark + u_cloudLight * c), 0.0, 1.0);
            f = u_cloudCover + u_cloudAlpha * f * r;
            vec3 result = mix(skycolour, clamp(u_skyTint * skycolour + cloudcolour, 0.0, 1.0), clamp(f + c, 0.0, 1.0));
            gl_FragColor = vec4(result, 1.0);
        }
    `;
}
