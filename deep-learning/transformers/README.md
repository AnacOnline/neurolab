# Transformers

Demystify attention: from tokens and embeddings to a working mini transformer you can run and inspect in the browser.

## Goals

- Understand tokenization, embeddings and positional information.
- Implement scaled dot-product attention and multi-head attention.
- Run a tiny transformer in the browser and visualize its attention maps.

## Planned components

| Component | Role |
|---|---|
| `tokenizer` | character/token vocabulary with encode/decode |
| `attention` | scaled dot-product + causal masking + multi-head |
| `block` | layer norm, feed-forward, residual connections |
| `model` | tiny decoder-only transformer for next-token prediction |
| `heatmap` | attention matrix visualization |

## Planned demos

1. **Attention explorer** — enter a sentence, see token embeddings and attention weights as a heatmap.
2. **Tiny next-token model** — train a small character-level transformer on a short text in the browser; watch the loss drop.
3. **Generate text** — sample tokens with temperature/top-k controls.

## Concepts

Queries, keys, values, softmax scaling, causal masks, positional encoding, multi-head attention, why transformers scale.

## Experiments

- Compare attention maps before and after training.
- Change the temperature during generation (deterministic → creative).
- Swap causal masking off and observe information leaking from the future.

## Status

Planned. Rewritten in TypeScript for teaching; ONNX Runtime Web can run a pre-trained small model once the core is understood.

See also: [neural-networks](../neural-networks/README.md) · [DL overview](../README.md)
