from __future__ import annotations

from io import BytesIO
from typing import Optional

import matplotlib.pyplot as plt
import networkx as nx


def draw_network(
    graph: nx.Graph,
    path: Optional[list[str]] = None,
    title: str = "",
    positions: Optional[dict[str, tuple[float, float]]] = None,
    path_color: str = "#2ecc71",
) -> dict[str, tuple[float, float]]:
    """Draw the graph and optionally highlight a path."""
    if positions is None:
        positions = nx.spring_layout(graph, seed=42)

    plt.figure(figsize=(8, 5))
    nx.draw_networkx_nodes(graph, positions, node_size=700, node_color="#8ecae6")
    nx.draw_networkx_edges(graph, positions, width=2, edge_color="#adb5bd")
    nx.draw_networkx_labels(graph, positions, font_size=10)

    edge_labels = nx.get_edge_attributes(graph, "weight")
    nx.draw_networkx_edge_labels(graph, positions, edge_labels=edge_labels)

    if path and len(path) > 1:
        path_edges = list(zip(path[:-1], path[1:]))
        nx.draw_networkx_edges(
            graph,
            positions,
            edgelist=path_edges,
            width=4,
            edge_color=path_color,
        )

    plt.title(title)
    plt.axis("off")
    plt.tight_layout()
    return positions


def render_network_png(
    graph: nx.Graph,
    path: Optional[list[str]] = None,
    title: str = "",
    positions: Optional[dict[str, tuple[float, float]]] = None,
    path_color: str = "#2ecc71",
) -> bytes:
    """Render the graph to PNG bytes for web display."""
    if positions is None:
        positions = nx.spring_layout(graph, seed=42)

    fig = plt.figure(figsize=(8, 5))
    nx.draw_networkx_nodes(graph, positions, node_size=700, node_color="#8ecae6")
    nx.draw_networkx_edges(graph, positions, width=2, edge_color="#adb5bd")
    nx.draw_networkx_labels(graph, positions, font_size=10)

    edge_labels = nx.get_edge_attributes(graph, "weight")
    nx.draw_networkx_edge_labels(graph, positions, edge_labels=edge_labels)

    if path and len(path) > 1:
        path_edges = list(zip(path[:-1], path[1:]))
        nx.draw_networkx_edges(
            graph,
            positions,
            edgelist=path_edges,
            width=4,
            edge_color=path_color,
        )

    plt.title(title)
    plt.axis("off")
    plt.tight_layout()

    buffer = BytesIO()
    fig.savefig(buffer, format="png", dpi=120)
    plt.close(fig)
    buffer.seek(0)
    return buffer.read()
