# Reinforcement Learning

Agents that learn from trial and error, running entirely in the browser.

## Labs

| Lab | Folder | Environment | Algorithm |
|---|---|---|---|
| Q-Learning | [`q-learning/`](q-learning/README.md) | discrete grid world | tabular Q-learning |
| Deep Q-Learning | [`deep-q-learning/`](deep-q-learning/README.md) | CartPole-style continuous state | DQN with replay buffer + target network |

## Core loop

```text
state → agent picks action (ε-greedy) → environment returns reward + next state → update knowledge → repeat
```

## Key ideas

- Exploration vs exploitation (epsilon decay).
- The Bellman equation: value of now = reward + discounted value of next.
- Why tabular Q-learning works for small discrete worlds but not for continuous states.
- Stabilizing deep RL: experience replay, target networks, reward scaling.

## Shared building blocks (planned)

| Helper | Role |
|---|---|
| `env` | tiny environment interface: `reset()`, `step(action)`, `render(ctx)` |
| `rng` | seeded random generator for reproducible runs |
| `chart` | episode reward and loss curves |

## Status

Both labs are planned. See each folder README for the target scope.

See also: [deep-learning](../deep-learning/README.md) · [machine-learning](../machine-learning/README.md) · [root README](../README.md)
