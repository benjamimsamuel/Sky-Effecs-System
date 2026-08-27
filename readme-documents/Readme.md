# Cloud Effect System

Cloud Effect System is a browser-based procedural cloud renderer with a skin editor and a visualizer. It uses native ES modules and WebGL 1, with no build step or runtime dependencies.

Use `editor.html` to create and export reusable skins. Use `visualizer.html` to play built-in or imported skins.

## State and skin model

A **state** is a static cloud-effect configuration: an id, a name, and visual parameters. It contains no duration, delay, transition, or timeline data.

A **skin** owns the ordered `sequence` that places those states over time. Each placement supplies its hold duration and the transition to that placement. This lets the same static state remain reusable while timing stays at the skin layer.

Sky and cloud palettes are dynamic arrays. Add or remove colour entries in the editor; the renderer samples every supplied entry rather than relying on a fixed palette size.

## Run locally

Serve the project over HTTP because it uses ES modules and JSON resources:

```bash
python3 -m http.server 8000
```

Open `http://localhost:8000/editor.html` or `http://localhost:8000/visualizer.html`.

Additional architecture and rendering details are in [Technical.md](Technical.md) and [Theoretical.md](Theoretical.md).
