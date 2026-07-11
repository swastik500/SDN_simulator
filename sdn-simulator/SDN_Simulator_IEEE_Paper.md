
## Abstract
Software-defined networking (SDN) decouples the control plane from the data plane, enabling centralized policy enforcement, traffic engineering, and rapid adaptation to network changes. This paper presents a compact SDN simulation built in Python with NetworkX, FastAPI, and Matplotlib that demonstrates core controller behaviors without requiring a physical testbed such as Mininet or a production controller stack. The simulator models a network as a weighted graph in which link weights represent latency or congestion. A central controller computes shortest paths with Dijkstra's algorithm, recomputes routes when link weights increase, and reroutes traffic when links fail. The system is exposed through both a command-line workflow and a web interface that visualizes baseline, congested, and failure scenarios. In addition, the FastAPI service provides interactive endpoints for topology mutation, congestion injection, routing requests, metrics, event logging, and route history. The result is a lightweight but expressive research prototype for illustrating adaptive routing principles, controller-driven path recomputation, and the operational value of centralized control in SDN-like environments.

**Index Terms**-Software-defined networking, SDN controller, NetworkX, shortest path routing, Dijkstra's algorithm, congestion simulation, fault tolerance, FastAPI, visualization.

## I. Introduction
Software-defined networking has become a foundational architecture for programmable networks because it centralizes decision-making and exposes network state to software controllers. This design enables administrators and researchers to adjust routing policies dynamically, respond to congestion, and react to failures faster than in static, distributed-only forwarding environments. The practical challenge is not only to compute paths efficiently, but also to observe how a controller responds as network conditions change over time.

This project implements a self-contained SDN simulation that captures those behaviors in a minimal Python environment. Rather than deploying a full packet-forwarding stack, the simulator treats the topology as a weighted graph. Switches become nodes, links become weighted edges, and the controller computes routes by minimizing cumulative weight. The application demonstrates three core SDN scenarios: baseline shortest-path routing, congestion-aware rerouting, and failover after link removal. The same logic is available through a command-line scenario runner and through a FastAPI web application that renders graphs, exposes JSON endpoints, and records route events.

The primary contribution of this work is not a new routing algorithm, but a clear and reproducible simulation pattern for teaching and prototyping SDN control logic. By combining path computation, topology mutation, metrics collection, and visualization in a small codebase, the project provides an accessible environment for demonstrating controller behavior under changing network conditions.

## II. Related Concepts and Background
The simulator is grounded in a standard graph-theoretic view of routing. Let $G = (V, E)$ denote a weighted graph where each edge $(u, v) \in E$ has a nonnegative weight $w(u, v)$. For a path $P = \langle v_0, v_1, \dots, v_k \rangle$, the controller seeks the path with minimum total cost

$$
C(P) = \sum_{i=0}^{k-1} w(v_i, v_{i+1}).
$$

In the simulator, the weight can represent latency, congestion, or any abstract cost metric. This makes the model suitable for testing a variety of path-selection policies while keeping the implementation compact. Dijkstra's algorithm is the default solver because the graph weights are nonnegative and the objective is deterministic shortest-path routing. For alternative comparisons, the web API also exposes an A* option and a least-congested heuristic based on squared edge weights.

In SDN terms, the controller is responsible for monitoring network state and recomputing forwarding decisions when conditions change. This simulator mirrors that pattern by mutating the graph and calling the controller again to obtain an updated path. The result is a control-loop model that resembles practical SDN operations, but in a form that is easy to understand, debug, and extend.

## III. System Design
### A. Architecture Overview
The system is organized into five cooperating modules:

1. `topology.py` builds the sample graph used by the command-line demo and the web simulation.
2. `controller.py` implements the SDN controller abstraction and the shortest-path computation.
3. `visualization.py` renders the graph to either an interactive Matplotlib window or PNG bytes for the web interface.
4. `web_app.py` exposes FastAPI endpoints, an HTML dashboard, metrics, event logging, and route history.
5. `main.py` runs a scripted demonstration that shows baseline routing, congestion, and link failure in sequence.

The controller holds a NetworkX graph object and applies routing policy directly to the current state of that graph. The choice keeps the control plane logic transparent: when weights change, the next path computation immediately reflects the new network conditions.

### B. Topology Model
The default topology is a four-node weighted graph with switches A, B, C, and D. The links are:

| Link | Weight | Interpretation |
|---|---:|---|
| A-B | 1 | low-latency access link |
| B-C | 2 | intermediate link |
| A-C | 5 | alternate but initially more expensive path |
| C-D | 1 | destination-facing link |

This topology is intentionally small so the routing changes are easy to verify by inspection. Despite its size, it is sufficient to demonstrate a meaningful reroute when congestion is introduced or when a link is removed.

### C. Controller Behavior
The `SDNController` class exposes four core operations:

1. `get_optimal_path(source, destination)` computes a shortest path using Dijkstra's algorithm.
2. `apply_congestion(edges, factor)` increases the weight of selected links to simulate load.
3. `remove_links(edges)` deletes selected links to simulate failure.
4. `add_links(edges)` restores links when needed.

The controller also measures computation time for each routing query. Although the project does not perform a rigorous timing study, exposing this field makes the simulator useful for future performance experiments on larger graphs.

### D. Web and API Layer
The FastAPI application extends the simulator into an interactive research dashboard. The available endpoints allow users to inspect the current topology, add nodes, add links, remove links, apply congestion, compute routes, reset the network, and retrieve summary metrics. Additional endpoints capture event logs and route history, which support reproducible demonstrations and lightweight experimentation.

The HTML dashboard renders three scenario images: baseline, after congestion, and after failure. It also includes a live topology view and a control panel for mutating the graph through browser-based interactions. The user can therefore observe how path selection changes immediately after modifying the network.

## IV. Methodology
### A. Baseline Route Computation
The baseline case begins with the default graph and computes the minimum-cost path from node A to node D. With the default weights, the controller selects A-B-C-D with total cost 4 and 3 hops. This route is not selected because it is the only available path; it is selected because the sum of its edge weights is lower than the direct alternative A-C-D.

### B. Congestion Injection
To model congestion, the simulator increases the weight of the B-C edge from 2 to 10. This single change is enough to invalidate the original preferred route. After congestion is applied, the route A-C-D becomes cheaper, with total cost 6 and 2 hops. This demonstrates a basic traffic-engineering principle: when link cost rises, a centralized controller can reroute flows toward a more favorable path.

### C. Link Failure Recovery
To model a fault, the simulator removes the A-C edge. With that link unavailable, the controller must recompute the route using the remaining graph. The path returns to A-B-C-D with total cost 4 and 3 hops. This shows that the system can recover from a single link failure as long as another feasible route exists.

### D. Evaluation Philosophy
The implementation is designed for qualitative and didactic evaluation rather than large-scale benchmarking. The default topology and scenario sequence are deterministic, which makes the project suitable for demonstration, lab exercises, and controlled experimentation. The system can be expanded to larger graphs or external topologies if quantitative studies are required.

## V. Implementation Details
The codebase uses a small set of widely adopted Python packages. NetworkX provides graph representation and path algorithms. FastAPI exposes the web service and JSON API. Matplotlib renders static graph images, and the React frontend in the repository can consume the API for a richer control-center experience.

The command-line entry point in `main.py` executes a scripted scenario and prints the route, cost, hop count, and timing for each stage. This is useful when verifying controller behavior without a browser. The same routing logic is reused by the web application so that the CLI and UI remain consistent.

The visualization module standardizes the graph appearance across outputs. Nodes are drawn with a consistent style, edge weights are labeled, and the active route is highlighted with a scenario-specific color. This makes the rerouting behavior immediately visible in both the terminal-generated images and the browser dashboard.

The FastAPI layer also keeps short histories of events and routes. This is valuable because SDN behavior is often event-driven: topology changes, traffic spikes, and route recomputation should be tracked so that operators can audit what happened and when it happened.

## VI. Results and Analysis
The default scenario produces the following deterministic outcomes:

| Scenario | Path | Cost | Hops | Observation |
|---|---|---:|---:|---|
| Baseline | A-B-C-D | 4 | 3 | cheapest route under default weights |
| Congestion on B-C | A-C-D | 6 | 2 | controller reroutes around the expensive link |
| Link failure on A-C | A-B-C-D | 4 | 3 | controller recovers using the surviving path |

These results illustrate two important properties of SDN-style routing. First, the selected path is not fixed; it depends on the current graph state. Second, a central controller can react immediately to cost changes or topology changes without requiring manual reconfiguration of forwarding devices.

The simulator also provides a practical visualization advantage. Because the graph is redrawn after each scenario, the operator can inspect whether the chosen route matches the expected topology state. This is especially helpful when teaching the difference between static routing and dynamic, controller-driven routing.

From a systems perspective, the implementation is deliberately lightweight. That is a strength for prototyping and education, but it also means the simulator does not model packet-level queuing, protocol overhead, or multi-controller coordination. As a result, the reported outcomes should be interpreted as control-plane routing decisions rather than full network performance measurements.

## VII. Discussion
Although the simulator is intentionally small, it captures several features that are central to modern network control:

1. Centralized visibility: the controller has direct access to the full graph state.
2. Policy responsiveness: route selection changes as soon as edge weights change.
3. Failure tolerance: route recomputation can avoid removed links when alternatives exist.
4. Explainability: path choice, cost, and hop count are easy to inspect and reason about.

These properties make the project useful as a teaching aid and as a starting point for more advanced research prototypes. For example, the model could be extended to support multiple traffic classes, predictive congestion control, stochastic link failure, or policy constraints such as bandwidth reservations and priority routing.

The API design also makes the simulator more than a static example. Because topology updates and route requests are exposed through HTTP, the project can be integrated into automation scripts, browser dashboards, or experimental pipelines. That flexibility is important for research workflows where controlled perturbations and repeated observations are required.

## VIII. Limitations and Future Work
This work has several clear limitations. The graph is small and abstract, so it does not capture the scale or complexity of a real enterprise or carrier network. The simulator does not emulate packet forwarding, control-message delay, or distributed switch behavior. In addition, congestion is modeled as a direct change in edge weight rather than as a dynamically measured queueing process.

Future work could address these limitations in several ways:

1. Replace the fixed four-node graph with larger synthetic or real-world topologies.
2. Introduce time-varying weights derived from simulated traffic demand.
3. Compare Dijkstra, A*, and least-congested routing across many scenarios.
4. Add multi-path routing or load balancing for flows with different priorities.
5. Integrate a packet-level simulator or Mininet-style environment for more realistic validation.
6. Export route and event logs for offline analysis and reproducible experiments.

## IX. Conclusion
This paper presented a Python-based SDN simulation that combines NetworkX graph modeling, Dijkstra-based routing, congestion injection, link failure handling, and a FastAPI web interface. The system demonstrates how a central controller can recompute paths in response to changing network conditions and how those decisions can be visualized in a clear, repeatable way. While intentionally lightweight, the simulator provides a professional foundation for teaching, prototyping, and extending SDN routing research. Its modular structure makes it straightforward to add larger topologies, richer metrics, or more advanced routing policies in future iterations.

## References
[1] E. W. Dijkstra, "A note on two problems in connexion with graphs," *Numerische Mathematik*, vol. 1, pp. 269-271, 1959.

[2] NetworkX Developers, "NetworkX Documentation," https://networkx.org/

[3] FastAPI, "FastAPI Documentation," https://fastapi.tiangolo.com/

[4] Matplotlib Development Team, "Matplotlib Documentation," https://matplotlib.org/

[5] Python Software Foundation, "Python Documentation," https://docs.python.org/3/

