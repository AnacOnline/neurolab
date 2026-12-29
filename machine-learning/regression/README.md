# Regression

Predict continuous values by fitting models to data — starting from a single line and building up to polynomial curves.

## Goals

- Understand loss functions and how gradient descent minimizes them.
- Implement linear and polynomial regression from scratch.
- Visualize the fit and the learning process.

## Planned algorithms

| Algorithm | Idea | What you learn |
|---|---|---|
| Simple linear regression | fit `y = a·x + b` | least squares, slope/intercept, closed-form solution |
| Gradient descent | iteratively reduce the loss | learning rate, iterations, convergence, loss curve |
| Multiple linear regression | several input features | feature normalization, coefficients |
| Polynomial regression | fit curved relationships | model complexity, overfitting |

## Planned demos

- **Curve fitter** — drag points on a canvas, fit a line or polynomial (degree 1–5), watch the curve adjust.
- **Gradient descent playback** — play/pause the descent steps and see the loss curve fall on a chart.
- **Metrics panel** — MSE, MAE, R² updated live.

## Concepts

Residuals, mean squared error, learning rate, convergence, underfitting vs overfitting, train/test split for continuous targets.

## Experiments

- Pick a too-high learning rate and watch the loss diverge.
- Compare the closed-form line with gradient descent after many epochs.
- Increase polynomial degree and observe overfitting on noisy data.

## Status

Planned. Uses shared `dataset`, `metrics` and `chart` helpers.

See also: [classification](../classification/README.md) · [clustering](../clustering/README.md) · [ML overview](../README.md)
