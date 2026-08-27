# Rendering and State Model

The scene is a full-screen procedural renderer. A fullscreen quad covers the viewport, and the fragment shader evaluates a procedural cloud field for every fragment.

The cloud model combines pseudorandom 2D noise, fractal Brownian motion, multiple detail layers, sky gradients, cloud coverage, cloud lighting, time-based movement, and pointer-driven UV displacement.

The environment layer is a data-driven state machine. A state is static: it supplies only a parameter set describing an environmental condition, while the renderer remains responsible for interpreting those parameters. A skin's ordered sequence supplies the temporal placement, hold duration, and transition settings. Transitions interpolate compatible values so the environment can evolve continuously instead of replacing its entire parameter set instantly.

A skin serializes reusable static states and their ordered placements. The renderer accumulates cloud motion phase separately from those placements, which preserves visual progression as a skin transitions between states.
