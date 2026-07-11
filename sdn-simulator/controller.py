from __future__ import annotations

import time
from dataclasses import dataclass
from typing import Iterable

import networkx as nx


@dataclass
class RoutingResult:
    path: list[str]
    cost: float
    hops: int
    compute_time_ms: float


class SDNController:
    """Central controller that monitors state and recomputes paths."""

    def __init__(self, graph: nx.Graph) -> None:
        self.graph = graph

    def get_optimal_path(self, source: str, destination: str) -> RoutingResult:
        """Compute shortest path using Dijkstra based on current weights."""
        start = time.perf_counter()
        path = nx.dijkstra_path(self.graph, source, destination, weight="weight")
        cost = nx.path_weight(self.graph, path, weight="weight")
        end = time.perf_counter()
        return RoutingResult(
            path=path,
            cost=cost,
            hops=max(0, len(path) - 1),
            compute_time_ms=(end - start) * 1000,
        )

    def apply_congestion(self, edges: Iterable[tuple[str, str]], factor: float = 2.0) -> None:
        """Simulate congestion by multiplying edge weights."""
        for u, v in edges:
            if self.graph.has_edge(u, v):
                current = self.graph[u][v]["weight"]
                self.graph[u][v]["weight"] = current * factor

    def restore_edge_weights(self, edges: Iterable[tuple[str, str]], factor: float = 2.0) -> None:
        """Reverse congestion by dividing edge weights (inverse of apply_congestion)."""
        for u, v in edges:
            if self.graph.has_edge(u, v):
                current = self.graph[u][v]["weight"]
                self.graph[u][v]["weight"] = current / factor

    def remove_links(self, edges: Iterable[tuple[str, str]]) -> None:
        """Simulate link failure by removing edges."""
        for u, v in edges:
            if self.graph.has_edge(u, v):
                self.graph.remove_edge(u, v)

    def add_links(self, edges: Iterable[tuple[str, str, float]]) -> None:
        """Restore links with provided weights."""
        for u, v, weight in edges:
            self.graph.add_edge(u, v, weight=weight)
