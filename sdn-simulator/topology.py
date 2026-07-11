from __future__ import annotations

import networkx as nx


def build_sample_topology() -> nx.Graph:
    """Create a small weighted graph for the SDN demo."""
    graph = nx.Graph()

    # Nodes represent switches
    switches = ["A", "B", "C", "D"]
    graph.add_nodes_from(switches)

    # Edges represent links with initial latency weights
    edges = [
        ("A", "B", 1),
        ("B", "C", 2),
        ("A", "C", 5),
        ("C", "D", 1),
    ]

    for u, v, weight in edges:
        graph.add_edge(u, v, weight=weight)

    return graph
