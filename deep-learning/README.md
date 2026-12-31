# Deep Learning

Neural networks explained by building them: first from scratch in TypeScript to see every gradient, then with browser runtimes for larger models.

## Labs

| Lab | Folder | Focus |
|---|---|---|
| Neural networks | [`neural-networks/`](neural-networks/README.md) | MLP, forward pass, backpropagation, optimizers, training demos |
| Transformers | [`transformers/`](transformers/README.md) | tokens, embeddings, self-attention, mini decoder, attention maps |

## Approach

- **From scratch first** — a small matrix/autograd helper makes backpropagation concrete and inspectable.
- **Visualize everything** — loss curves, weight heatmaps, decision boundaries, attention maps.
- **Browser runtimes for scale** — TensorFlow.js or ONNX Runtime Web for demos that need larger models.
- No backend and no server-side runtime; everything is static and local (AI Vision runs its Python core in the browser via Pyodide, labs run in TypeScript).

## Shared building blocks (planned)

| Helper | Role |
|---|---|
| `tensor` | small n-d array + autograd (add, matmul, relu, softmax, cross-entropy) |
| `optim` | SGD, momentum, Adam |
| `chart` | loss/accuracy curves, heatmaps |

## Learning path

1. One neuron → one layer → a full MLP.
2. Loss and gradients: see backpropagation step by step.
3. Train on 2D toy data, then on handwritten digits.
4. Move to sequences: tokens, embeddings, attention, transformers.

## Status

Both labs are planned. See each folder README for target scope.

See also: [machine-learning](../machine-learning/README.md) · [reinforcement-learning](../reinforcement-learning/README.md) · [root README](../README.md)
