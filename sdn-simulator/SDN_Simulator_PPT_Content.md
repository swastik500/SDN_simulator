# SDN Simulator Presentation Content

## Title Slide
**Title:** Dynamic Routing and Fault-Tolerant Path Recalculation in a Python-Based SDN Simulation Using NetworkX

**Subtitle:** A lightweight SDN research prototype for congestion-aware rerouting and link-failure recovery

**Presenter:** Your Name

**Affiliation:** Your Institution / Department

**Date:** 2026

**Suggested visual:** A clean network diagram with three highlighted paths showing baseline, congestion, and failure states.

---

## Slide 1: Problem Statement
Software-defined networking centralizes control so routing can adapt to changing conditions.

Traditional static routing cannot react quickly to congestion or link failures.

The goal of this project is to simulate controller-driven rerouting in a simple, clear, and reproducible way.

This project demonstrates how path selection changes when link weights change or links disappear.

**Key message:** A central controller can recompute paths dynamically instead of relying on fixed routes.

---

## Slide 2: Why This Matters
Modern networks need fast adaptation to congestion, failures, and policy changes.

SDN makes the network programmable by separating the control plane from the forwarding plane.

A simulation is useful for teaching, prototyping, and testing routing logic before moving to larger environments.

This project provides a small but realistic control-loop model using Python and NetworkX.

**Key message:** The simulator demonstrates the core behavior of SDN without requiring heavy infrastructure.

---

## Slide 3: Project Overview
This project models the network as a weighted graph.

Nodes represent switches.

Edges represent links.

Weights represent latency, congestion, or generalized cost.

A controller computes the minimum-cost path using Dijkstra's algorithm.

The same logic is available from a command-line demo and a FastAPI web application.

**Key message:** The project is a routing simulator, a visualization tool, and an interactive control interface.

---

## Slide 4: System Architecture
The project is organized into five main parts:

`topology.py` builds the sample graph.

`controller.py` calculates shortest paths and updates link weights.

`visualization.py` renders the network as images.

`web_app.py` exposes the FastAPI endpoints and dashboard.

`main.py` runs the scripted demonstration.

**Suggested visual:** A block diagram showing the five modules and their connections.

**Key message:** The codebase is modular, which makes the simulation easy to understand and extend.

---

## Slide 5: Network Model
The default topology contains four nodes: A, B, C, and D.

The links are weighted as follows:

A-B = 1

B-C = 2

A-C = 5

C-D = 1

This topology is intentionally small so the routing decisions are easy to verify.

Despite its size, it is enough to show congestion-based rerouting and failure recovery.

**Suggested visual:** A simple four-node graph with edge labels.

**Key message:** A small graph is sufficient to demonstrate the controller behavior clearly.

---

## Slide 6: Routing Method
The controller uses Dijkstra's algorithm to compute the minimum-cost path.

For a path, the total cost is the sum of all edge weights along that path.

The controller returns three important metrics:

Path

Total cost

Hop count

It also measures computation time for each route request.

**Key message:** The routing decision is based on current network conditions, not fixed assumptions.

---

## Slide 7: Baseline Scenario
In the default network, the cheapest path from A to D is A-B-C-D.

This path has total cost 4.

It uses 3 hops.

This is the controller's preferred path before any disruption occurs.

**Suggested visual:** Green-highlighted path on the graph.

**Key message:** The baseline route shows normal operation under default weights.

---

## Slide 8: Congestion Scenario
To simulate congestion, the weight of link B-C is increased from 2 to 10.

This makes the original route more expensive.

The controller then reroutes traffic through A-C-D.

The new path has total cost 6 and 2 hops.

**Suggested visual:** Orange-highlighted reroute path.

**Key message:** When a link becomes congested, the controller selects a cheaper alternative path.

---

## Slide 9: Link Failure Scenario
To simulate failure, the link A-C is removed.

The controller recomputes the route using the remaining topology.

The path returns to A-B-C-D.

This shows that the system can recover as long as another valid path exists.

**Suggested visual:** Red-highlighted failover path.

**Key message:** The controller adapts to topology failures without manual rerouting.

---

## Slide 10: Web Interface
The FastAPI application provides a browser-based dashboard.

It displays the baseline, congestion, and failure graphs.

It also shows the current topology and a comparison table.

Users can add nodes, add links, remove links, apply congestion, and request routes.

**Suggested visual:** Screenshot of the web UI control panel.

**Key message:** The simulator is interactive and can be used live during a presentation.

---

## Slide 11: API Capabilities
The simulator exposes several useful endpoints:

`/topology` returns the current graph state.

`/add-node` adds a new node.

`/add-link` creates a new weighted link.

`/remove-link` deletes a link.

`/congestion` changes a link weight.

`/route` computes the current path.

`/reset` restores the default topology.

**Key message:** The API makes the project easy to automate, extend, and test.

---

## Slide 12: Results Summary
The default scenario produces three important outcomes:

Baseline: A-B-C-D, cost 4, hops 3

Congestion on B-C: A-C-D, cost 6, hops 2

Failure of A-C: A-B-C-D, cost 4, hops 3

These results show that routing is dynamic and state-dependent.

The controller reacts immediately when the graph changes.

**Suggested visual:** Comparison table with the three scenarios.

**Key message:** The simulator demonstrates adaptive control in a deterministic way.

---

## Slide 13: Technical Strengths
The project is lightweight and easy to run.

It uses standard Python libraries.

The control logic is easy to read and modify.

The visual output makes the routing behavior easy to explain.

The API supports live demonstrations and future expansion.

**Key message:** The implementation is simple, but the behavior is representative of real SDN ideas.

---

## Slide 14: Limitations
The project is a simulation, not a packet-level network emulator.

It does not model queueing delays, protocol overhead, or distributed switch logic.

The topology is small and abstract.

Congestion is represented by changing a weight value directly.

**Key message:** The prototype is best suited for teaching and conceptual experimentation.

---

## Slide 15: Future Work
The simulation can be extended in several directions:

Use larger topologies.

Add time-varying traffic models.

Compare Dijkstra, A*, and custom congestion-aware routing.

Add multi-path routing and load balancing.

Connect the simulator to a packet-level environment.

Export route logs for analysis.

**Key message:** The project is a foundation for more advanced SDN experiments.

---

## Slide 16: Conclusion
This project demonstrates how a centralized controller can adapt to congestion and failure.

NetworkX makes the routing logic easy to model.

FastAPI makes the system interactive.

Matplotlib makes the behavior visible.

The result is a professional, clear, and expandable SDN simulation.

**Key message:** The simulation captures the essential idea of SDN-driven adaptive routing.

---

## Slide 17: Closing / Q&A
Questions?

Thank you for your attention.

**Suggested visual:** A final clean network graphic with the project title.

---

## Optional Speaker Notes
Use the baseline slide to explain the default path selection.

Use the congestion slide to emphasize how a single weight change changes the route.

Use the failure slide to show that the controller can recover from topology loss.

Use the API slide to show that the simulator is not just static documentation but an interactive tool.

Use the limitations slide to be honest about what the project does not model.

Use the future work slide to show how the prototype can become a more advanced research platform.