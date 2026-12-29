# Classification

Teach a computer to assign labels to data points — and understand *why* it works.

## Goals

- Implement classic classifiers from scratch in TypeScript.
- Visualize decision boundaries on 2D data in real time.
- Evaluate models properly with a held-out test set.

## Planned algorithms

| Algorithm | Idea | What you learn |
|---|---|---|
| k-Nearest Neighbors | vote among the k closest training points | distance metrics, choosing *k*, over/underfitting |
| Logistic Regression (softmax) | linear scores → class probabilities | cross-entropy loss, gradient descent, regularization |
| Naive Bayes | probabilistic class model | priors, likelihoods, independence assumption |

## Planned demos

- **Iris explorer** — embedded dataset (150 samples, 4 features, 3 classes); choose any two features, pick a classifier, see the decision boundary and test accuracy.
- **2D boundary sandbox** — click to add points of different classes and watch the boundary update.
- **Evaluation panel** — accuracy, per-class precision/recall/F1 and a confusion matrix.

## Concepts

Feature scaling, train/test split, decision boundaries, probability calibration, confusion matrix, overfitting vs underfitting.

## Experiments

- Compare k-NN with `k = 1` vs `k = 15` on the same data.
- Train logistic regression with and without feature normalization.
- Inspect misclassified points in the confusion matrix.

## Status

Planned. Helpers (`dataset`, `metrics`, `chart`) will be shared across `machine-learning/`.

See also: [regression](../regression/README.md) · [clustering](../clustering/README.md) · [ML overview](../README.md)
