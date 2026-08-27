# Documented Bugs

A type-handling issue in dynamic fragment shader generation has been fixed. The full detail is documented in `shader-typed-literals.md`.

The existing fallbacks for missing WebGL support and pipeline compilation/linking failures were also retained.

Full visual execution in a real browser/GPU could not be completed in the validation environment; GLSL source generation, JavaScript syntax, and package integrity checks were performed.
