# Machine Learning

Classic machine-learning labs that run in the browser. Every algorithm is implemented in TypeScript (no Python, no backend) with interactive visualizations so the maths can be *seen* moving.

## Labs

| Lab | Folder | Core algorithms | Interactive demo |
|---|---|---|---|
| Classification | [`classification/`](classification/README.md) | k-NN, logistic regression (softmax), naive Bayes | decision boundaries, confusion matrix |
| Regression | [`regression/`](regression/README.md) | linear, multiple linear, polynomial, gradient descent | curve fitting, loss descent |
| Clustering | [`clustering/`](clustering/README.md) | k-means (k-means++), elbow method, silhouette | animated centroids on 2D points |

## Common workflow

```text
dataset → split (train / test) → train → predict → evaluate → visualize
```

## Reusable building blocks (planned)

| Helper | Role |
|---|---|
| `dataset` | small embedded datasets (iris, synthetic 2D blobs, digits) + train/test split |
| `metrics` | accuracy, precision, recall, F1, confusion matrix, MSE, MAE, R², silhouette |
| `chart` | lightweight Canvas charts: scatter, line, bar, heatmap |
| `matrix` | small vector/matrix helpers for learning algorithms |

Shared helpers will live in a `shared/` folder inside `machine-learning/` and be reused by every lab. UI primitives follow the same design language as AI Vision.

## Learning path

1. **Regression** — start with one line, gradient descent and loss curves.
2. **Classification** — move from distances (k-NN) to probabilities (logistic regression) and a confusion matrix.
3. **Clustering** — unsupervised learning, choosing *k*, measuring cluster quality.

## Status

All labs are planned. Each folder README describes the target scope, concepts and experiments.

See also: [deep-learning](../deep-learning/README.md) · [reinforcement-learning](../reinforcement-learning/README.md) · [root README](../README.md)
