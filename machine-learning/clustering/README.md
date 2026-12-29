# Clustering

Group unlabeled data by similarity — unsupervised learning you can watch converge.

## Goals

- Implement k-means from scratch and understand its failure modes.
- Learn how to choose the number of clusters.
- Visualize algorithm steps on a 2D canvas.

## Planned algorithms

| Algorithm | Idea | What you learn |
|---|---|---|
| k-means | alternate assignment and centroid update | convergence, initialization sensitivity |
| k-means++ | spread initial centroids | smarter seeding |
| Silhouette score | quality of a clustering | cohesion vs separation |
| DBSCAN (stretch) | density-based clusters | noise, arbitrary shapes, eps/minPts |

## Planned demos

- **Cluster playground** — generate blobs, moons or rings, pick `k`, step through or animate k-means.
- **Elbow chart** — inertia vs `k` to find a good cluster count.
- **Silhouette panel** — per-point silhouette values and the average score.

## Concepts

Distance metrics, centroids, inertia, random initialization, local optima, feature scaling.

## Experiments

- Run k-means on concentric rings and explain why it fails.
- Compare random initialization with k-means++ over 20 runs.
- Try DBSCAN on non-spherical clusters.

## Status

Planned. Uses shared `dataset`, `metrics` and `chart` helpers.

See also: [classification](../classification/README.md) · [regression](../regression/README.md) · [ML overview](../README.md)
