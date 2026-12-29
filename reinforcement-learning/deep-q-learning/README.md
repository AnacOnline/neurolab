# Deep Q-Learning

When the state space is continuous, a Q-table is not enough: replace it with a neural network and stabilize training with replay and a target network.

## Goals

- See why deep RL needs more than a naive Q-network update.
- Implement experience replay, a target network and ε decay.
- Implement or reuse a CartPole-style environment in TypeScript.

## Planned demo — CartPole

- A pole balanced on a moving cart; actions are *push left* / *push right*.
- State: cart position, cart velocity, pole angle, pole angular velocity.
- Q-network: small MLP (4 → 64 → 64 → 2) built with the `deep-learning/` tensor helpers or TensorFlow.js.
- Visuals: live episode render, episode reward curve, ε schedule, replay-buffer fill, loss curve.

## Components

| Component | Role |
|---|---|
| `cartpole.ts` | simple browser physics environment |
| `replay-buffer.ts` | stores transitions and samples random minibatches |
| `q-network.ts` | online network + periodically synced target network |
| `agent.ts` | ε-greedy action selection and training loop |

## Experiments

- Train without a target network on CartPole and compare stability.
- Change ε decay speed and observe exploration time.
- Compare replay batch sizes and learning rates.

## Status

Planned. Depends on the shared `env`/`rng` helpers and on the neural-network building blocks.

See also: [q-learning](../q-learning/README.md) · [RL overview](../README.md)
