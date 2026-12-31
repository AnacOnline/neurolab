# Experiments

A scratchpad for prototypes, one-off studies and ideas that are not yet a polished lab.

## Rules of the folder

- One folder per experiment: `YYYY-MM-DD-short-topic/` (e.g. `2027-01-15-gesture-smoothing/`).
- Every experiment has a `README.md` answering three questions:
  1. **Question** — what are we testing?
  2. **Method** — what was built or measured?
  3. **Result** — what happened, with numbers or screenshots?
- Keep experiments small and disposable. Delete nothing without a note; negative results are useful.
- When an experiment matures, promote it into the right lab folder and link it from there.

## Ideas backlog

- Hand gesture smoothing: majority vote vs hysteresis vs exponential scores.
- NanoDet confidence/NMS grid search on a short clip.
- Pyodide/OpenCV vs TypeScript inference: throughput and accuracy trade-offs per model.
- Pose-based squat counter state machine.
- Tracker comparison: greedy IoU vs Hungarian matching.
- Per-module scheduling strategies for running 4 models at once.
- Face orientation estimation from landmarks vs transformation matrices.
- Canvas rendering cost: separate overlay layers vs single canvas.

## Status

Open. No experiments yet.

See also: [root README](../README.md) · [docs/roadmap.md](../docs/roadmap.md)
