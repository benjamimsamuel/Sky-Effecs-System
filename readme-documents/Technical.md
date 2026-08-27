# Technical Architecture

## Application lifecycle

`editor.html` loads the editor entry module. `visualizer.html` loads the visualizer entry module. Both use the same renderer, pointer system, environment state machine, configuration, and shader source generator.

## Rendering

`js/rendering/renderer.js` owns the runtime WebGL pipeline. The fragment shader receives dynamic environment values through uniforms, allowing state changes and editor modifications without recompiling the program.

Shader iteration counts remain generated as compile-time constants because WebGL 1 shader compilers commonly require constant loop bounds.

## Environment state system

`js/environment/state-machine.js` provides:

- skin loading;
- multiple state registration;
- state selection;
- current parameter querying;
- runtime overrides;
- per-placement hold duration;
- delayed transitions;
- configurable transition duration;
- easing;
- per-parameter interpolation;
- automatic sequential progression;
- reset to the configured default state.

A skin is a self-contained collection of static states plus an ordered `sequence`. A state owns only its id, display name, and environment parameters. A sequence placement owns the hold duration and transition definition used when that state appears in the skin. State definitions remain data-driven and are not coupled to the cloud renderer. Validation and normalization rules live in `js/environment/schema.js`.

## Editor system

The editor follows the logical lifecycle:

`Load → Internal State → Edit → Process → Preview → Validate → Export`

`js/editor/editor-state.js` maintains the editable document and history. `js/editor/editor-ui.js` exposes the editing interface. `js/services/skin-io.js` handles JSON parsing, validation, serialization, and browser download.

## Skin format

Each exported skin is an independent JSON document with a `states` object and an ordered `sequence` array. A state contains an id, display name, and renderer parameters. A sequence item references a state and contains its hold duration, delay, easing, and transition duration. This makes complete skin playback portable while keeping states static and reusable across sessions and between the editor and visualizer.

## Performance

Dynamic state changes update uniforms instead of rebuilding the WebGL program. The render loop performs only the work necessary for the current frame. State transitions interpolate values in JavaScript and pass the resolved result to the GPU. Motion phase is accumulated independently of state selection, so an interpolated speed change continues the existing cloud movement instead of restarting it.

## HTTP requirement

The pages use ES Modules and browser file APIs, so local testing should use an HTTP server. When Python reports `OSError: [Errno 98] Address already in use`, choose another port such as `8001`.
