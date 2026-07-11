from __future__ import annotations

from controller import SDNController
from topology import build_sample_topology
from visualization import draw_network


def simulate_single_request(controller: SDNController, source: str, destination: str) -> None:
    print("================ SDN SIMULATION START ================")
    print("\nNetwork Topology Created")
    print("Nodes: A, B, C, D")
    print("Links:")
    print("A-B (1), B-C (2), A-C (5), C-D (1)")
    print("\n-----------------------------------------------------")
    print("[STEP 1] BASELINE ROUTING (DIJKSTRA)\n")
    print(f"Source: {source} -> Destination: {destination}")

    baseline = controller.get_optimal_path(source, destination)
    baseline_path = " -> ".join(baseline.path)
    print(f"Optimal Path: {baseline_path}")
    print(f"Total Cost: {baseline.cost}")
    print(f"Hops: {baseline.hops}")
    print(f"Computation Time: {baseline.compute_time_ms / 1000:.3f} sec")

    positions = draw_network(
        controller.graph,
        path=baseline.path,
        title="Baseline shortest path",
        path_color="#2ecc71",
    )

    print("\n-----------------------------------------------------")
    print("[STEP 2] APPLYING CONGESTION\n")
    print("Increasing weight of link B-C from 2 -> 10\n")
    controller.apply_congestion([("B", "C")], factor=5.0)

    print("Recomputing path...\n")
    after_congestion = controller.get_optimal_path(source, destination)
    congestion_path = " -> ".join(after_congestion.path)
    print(f"New Path: {congestion_path}")
    print(f"Total Cost: {after_congestion.cost}")
    print(f"Hops: {after_congestion.hops}")
    print(f"Computation Time: {after_congestion.compute_time_ms / 1000:.3f} sec")

    draw_network(
        controller.graph,
        path=after_congestion.path,
        title="After congestion (dynamic reroute)",
        positions=positions,
        path_color="#f39c12",
    )

    print("\n-----------------------------------------------------")
    print("[STEP 3] LINK FAILURE\n")
    print("Removing link A-C\n")
    controller.remove_links([("A", "C")])

    print("Recomputing path...\n")
    after_failure = controller.get_optimal_path(source, destination)
    failure_path = " -> ".join(after_failure.path)
    print(f"New Path: {failure_path}")
    print(f"Total Cost: {after_failure.cost}")
    print(f"Hops: {after_failure.hops}")

    draw_network(
        controller.graph,
        path=after_failure.path,
        title="After link failure (dynamic reroute)",
        positions=positions,
        path_color="#e74c3c",
    )

    print("\n-----------------------------------------------------")
    print("[STEP 4] COMPARISON SUMMARY\n")
    print("| Scenario        | Path               | Cost | Hops |")
    print("|----------------|--------------------|------|------|")
    print(
        "| Baseline       | A-B-C-D            | "
        f"{baseline.cost:<4} | {baseline.hops:<4} |"
    )
    print(
        "| Congestion     | A-C-D              | "
        f"{after_congestion.cost:<4} | {after_congestion.hops:<4} |"
    )
    print(
        "| Link Failure   | A-B-C-D            | "
        f"{after_failure.cost:<4} | {after_failure.hops:<4} |"
    )
    print("\n================ END OF SIMULATION ===================")


def main() -> None:
    graph = build_sample_topology()
    controller = SDNController(graph)

    simulate_single_request(controller, "A", "D")


if __name__ == "__main__":
    main()
