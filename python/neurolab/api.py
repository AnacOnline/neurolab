"""JavaScript-facing bridge, executed inside Pyodide in a Web Worker.

Only two functions are exposed to the worker:

- ``initialize(models_dir, model_files_json)`` loads every model and returns
  runtime information as a JSON string;
- ``process_frame(jpeg_bytes, meta_json)`` runs the requested pipelines on one
  JPEG frame and returns tracked detections as a JSON string.
"""

from __future__ import annotations

import json
import math
import platform
from typing import Any

import cv2
import numpy as np

from . import __version__
from .pipeline import VisionPipeline

_pipeline: VisionPipeline | None = None


def _sanitize(value: Any) -> Any:
    """Convert numpy scalars to Python types and replace non-finite floats (invalid JSON)."""
    if isinstance(value, dict):
        return {str(key): _sanitize(item) for key, item in value.items()}
    if isinstance(value, (list, tuple)):
        return [_sanitize(item) for item in value]
    if isinstance(value, (np.floating, float)):
        number = float(value)
        return number if math.isfinite(number) else 0.0
    if isinstance(value, (np.integer,)):
        return int(value)
    if isinstance(value, (np.bool_,)):
        return bool(value)
    return value


def initialize(models_dir: str, model_files_json: str = "{}") -> str:
    """Load all ONNX models from ``models_dir`` (inside the Pyodide virtual filesystem)."""
    global _pipeline
    model_files = json.loads(model_files_json or "{}")
    _pipeline = VisionPipeline(models_dir, model_files)
    return json.dumps(
        {
            "ok": True,
            "neurolab": __version__,
            "python": platform.python_version(),
            "opencv": cv2.__version__,
            "numpy": np.__version__,
        }
    )


def process_frame(jpeg_bytes: Any, meta_json: str) -> str:
    """Run the pipelines listed in ``meta_json['modules']`` on one JPEG frame."""
    if _pipeline is None:
        raise RuntimeError("initialize() must be called before process_frame().")
    meta = json.loads(meta_json)
    output = _pipeline.process(jpeg_bytes, meta)
    return json.dumps(_sanitize(output), allow_nan=False, separators=(",", ":"))


def reset(names_json: str = "[]") -> str:
    """Reset trackers and smoothers for the given pipelines (used when modules are disabled)."""
    if _pipeline is None:
        return "{}"
    names = json.loads(names_json or "[]")
    _pipeline.reset(names or None)
    return json.dumps({"ok": True})
