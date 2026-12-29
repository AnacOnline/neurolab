# Q-Learning

A tabular agent learns the best route through a grid world — and you can watch every cell's value change.

## Goals

- Understand states, actions, rewards and policies.
- Implement the Q-learning update from scratch.
- Balance exploration and exploitation.

## Planned demo — Grid World

- Grid with walls, traps (negative reward), a goal (positive reward) and optional slippery cells.
- Agent starts in a fixed cell and moves with ε-greedy action selection.
- Q-table rendered as a heatmap with the best-action arrow in each cell.
- Controls: learning rate α, discount γ, epsilon, decay, steps per second, reset.

## Algorithm

```text
Q(s, a) ← Q(s, a) + α · [ r + γ · maxₐ' Q(s', a') − Q(s, a) ]
```

## Concepts

Markov decision process, discount factor, exploration schedule, convergence, policy extraction (`argmax Q`).

## Experiments

- Set ε = 0 and watch the agent get stuck.
- Compare α = 0.1 vs α = 0.9 learning speed.
- Add a second goal and see which route the agent prefers.
- Make the grid slippery (stochastic transitions) and observe the learned policy.

## Status

Planned. Uses shared `env`, `rng` and `chart` helpers.

See also: [deep-q-learning](../deep-q-learning/README.md) · [RL overview](../README.md)
