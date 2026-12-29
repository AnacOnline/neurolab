# Neural Networks

Build a multilayer perceptron from scratch and train it in the browser, with every tensor and gradient visible.

## Goals

- Understand the neuron: weighted sum + bias + activation.
- Implement forward propagation, loss and backpropagation manually.
- Train small networks and inspect what is happening.

## Planned components

| Component | Role |
|---|---|
| `tensor` | minimal matrix/autograd engine used for teaching |
| `layers` | Dense, ReLU, Sigmoid, Tanh, Softmax |
| `losses` | MSE, cross-entropy |
| `optim` | SGD, momentum, Adam |
| `mlp` | stack layers, train on batches, evaluate |

## Planned demos

1. **Neuron playground** — adjust weights/bias and watch the activation line move.
2. **2D classifier** — train an MLP on two interleaved spirals; see the decision boundary and loss curve evolve live.
3. **Digit recognizer** — train/load a small MLP on 8×8 or 28×28 digits drawn on a canvas.

## Concepts

Activation functions, epochs and batches, learning rate, overfitting, weight initialization, gradient checking.

## Experiments

- Remove the non-linearity and prove an MLP collapses to a linear model.
- Compare SGD vs Adam convergence on the spirals dataset.
- Watch weights change during training with a weight heatmap.

## Status

Planned. TensorFlow.js may be offered as an optional "scale up" comparison after the from-scratch version.

See also: [transformers](../transformers/README.md) · [DL overview](../README.md)
