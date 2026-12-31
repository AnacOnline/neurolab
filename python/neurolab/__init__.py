"""NeuroLab AI Vision — Python computer-vision core.

All detection, tracking, landmark analysis, gesture and posture recognition
runs in this package. It is executed in the browser by Pyodide (WebAssembly)
inside a Web Worker; the React/TypeScript layer only captures camera frames
and renders the JSON results returned by :mod:`neurolab.api`.
"""

__version__ = "2.0.0"
