from __future__ import annotations

import matplotlib

matplotlib.use("Agg")

import random
import time

from fastapi import Body, FastAPI, Response
from fastapi.responses import HTMLResponse
from fastapi.middleware.cors import CORSMiddleware
import networkx as nx

from controller import SDNController
from topology import build_sample_topology
from visualization import render_network_png

app = FastAPI(title="SDN Simulator")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173"],
    allow_credentials=True,
    allow_methods=["*"] ,
    allow_headers=["*"],
)

GRAPH = nx.Graph()
CONTROLLER = SDNController(GRAPH)
EVENTS: list[dict[str, object]] = []
ROUTE_HISTORY: list[dict[str, object]] = []
CONGESTION_THRESHOLD = 8


def log_event(level: str, message: str) -> None:
    EVENTS.append({
        "time": time.strftime("%H:%M:%S"),
        "level": level,
        "message": message,
    })
    if len(EVENTS) > 200:
        EVENTS.pop(0)


def log_route(result: dict[str, object]) -> None:
    ROUTE_HISTORY.append({
        "time": time.strftime("%H:%M:%S"),
        **result,
    })
    if len(ROUTE_HISTORY) > 200:
        ROUTE_HISTORY.pop(0)


def ensure_default_topology() -> None:
    if GRAPH.number_of_nodes() > 0:
        return
    GRAPH.add_weighted_edges_from(
        [
            ("A", "B", 1),
            ("B", "C", 2),
            ("A", "C", 5),
            ("C", "D", 1),
        ]
    )
    log_event("INFO", "Loaded default topology")


def apply_template(name: str) -> None:
    GRAPH.clear()
    if name == "star":
        center = "S0"
        GRAPH.add_node(center)
        for i in range(1, 7):
            node = f"S{i}"
            GRAPH.add_edge(center, node, weight=1)
    elif name == "ring":
        nodes = [f"S{i}" for i in range(1, 7)]
        GRAPH.add_nodes_from(nodes)
        for i in range(len(nodes)):
            GRAPH.add_edge(nodes[i], nodes[(i + 1) % len(nodes)], weight=1)
    elif name == "mesh":
        nodes = [f"S{i}" for i in range(1, 6)]
        GRAPH.add_nodes_from(nodes)
        for i in range(len(nodes)):
            for j in range(i + 1, len(nodes)):
                GRAPH.add_edge(nodes[i], nodes[j], weight=1)
    else:
        GRAPH.add_weighted_edges_from(
            [
                ("A", "B", 1),
                ("B", "C", 2),
                ("A", "C", 5),
                ("C", "D", 1),
            ]
        )
    log_event("INFO", f"Applied template: {name}")


def run_simulation() -> dict[str, dict[str, object]]:
    graph = build_sample_topology()
    controller = SDNController(graph)
    positions = nx.spring_layout(graph, seed=42)

    baseline = controller.get_optimal_path("A", "D")
    baseline_png = render_network_png(
        graph,
        path=baseline.path,
        title="Baseline shortest path",
        positions=positions,
        path_color="#2ecc71",
    )

    controller.apply_congestion([("B", "C")], factor=5.0)
    after_congestion = controller.get_optimal_path("A", "D")
    congestion_png = render_network_png(
        graph,
        path=after_congestion.path,
        title="After congestion (dynamic reroute)",
        positions=positions,
        path_color="#f39c12",
    )

    controller.remove_links([("A", "C")])
    after_failure = controller.get_optimal_path("A", "D")
    failure_png = render_network_png(
        graph,
        path=after_failure.path,
        title="After link failure (dynamic reroute)",
        positions=positions,
        path_color="#e74c3c",
    )

    return {
        "baseline": {
            "result": baseline,
            "image": baseline_png,
        },
        "congestion": {
            "result": after_congestion,
            "image": congestion_png,
        },
        "failure": {
            "result": after_failure,
            "image": failure_png,
        },
    }


@app.get("/", response_class=HTMLResponse)
def index() -> str:
    ensure_default_topology()
    data = run_simulation()

    baseline = data["baseline"]["result"]
    congestion = data["congestion"]["result"]
    failure = data["failure"]["result"]

    table_rows = """
        <tr><td>Baseline</td><td>A-B-C-D</td><td>{b_cost}</td><td>{b_hops}</td></tr>
        <tr><td>Congestion</td><td>A-C-D</td><td>{c_cost}</td><td>{c_hops}</td></tr>
        <tr><td>Link Failure</td><td>A-B-C-D</td><td>{f_cost}</td><td>{f_hops}</td></tr>
    """.format(
        b_cost=baseline.cost,
        b_hops=baseline.hops,
        c_cost=congestion.cost,
        c_hops=congestion.hops,
        f_cost=failure.cost,
        f_hops=failure.hops,
    )

    html = """
    <!DOCTYPE html>
    <html lang="en">
    <head>
        <meta charset="UTF-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1.0" />
        <title>SDN Simulator</title>
        <style>
            @import url("https://fonts.googleapis.com/css2?family=Manrope:wght@400;600;700&family=JetBrains+Mono:wght@400;600&display=swap");

            :root {
                --bg: #f5f7fb;
                --card: #ffffff;
                --text: #1d2433;
                --muted: #5b6b7f;
                --line: #dfe6f2;
                --accent: #2f7ef7;
                --accent-2: #f59f00;
                --accent-3: #e03131;
            }

            * { box-sizing: border-box; }
            body {
                margin: 0;
                color: var(--text);
                font-family: "Manrope", "Segoe UI", sans-serif;
                background: linear-gradient(180deg, #ffffff 0%, var(--bg) 100%);
            }
            .page {
                max-width: 1180px;
                margin: 0 auto;
                padding: 28px 20px 48px;
            }
            .hero {
                display: flex;
                flex-wrap: wrap;
                gap: 16px;
                align-items: center;
                justify-content: space-between;
                background: var(--card);
                border: 1px solid var(--line);
                border-radius: 14px;
                padding: 18px 20px;
            }
            .hero h1 { margin: 0 0 6px; font-size: 26px; }
            .hero p { margin: 0; color: var(--muted); }
            .grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(320px, 1fr)); gap: 16px; }
            .card {
                border: 1px solid var(--line);
                border-radius: 12px;
                padding: 12px;
                background: var(--card);
            }
            img {
                width: 100%;
                height: auto;
                border-radius: 10px;
                border: 1px solid var(--line);
                background: #f0f2f7;
            }
            h2 { margin: 20px 0 10px; font-size: 20px; }
            h3 { margin: 0 0 8px; font-size: 15px; }
            table {
                width: 100%;
                border-collapse: collapse;
                margin-top: 10px;
                background: var(--card);
                border-radius: 10px;
                overflow: hidden;
                border: 1px solid var(--line);
            }
            th, td { border-bottom: 1px solid var(--line); padding: 8px 10px; text-align: left; }
            th { background: #f3f6fb; color: var(--muted); font-size: 12px; text-transform: uppercase; }
            .panel {
                border: 1px solid var(--line);
                border-radius: 12px;
                padding: 14px;
                margin-top: 14px;
                background: var(--card);
            }
            .section {
                border: 1px dashed var(--line);
                border-radius: 10px;
                padding: 12px;
                margin-top: 10px;
            }
            .row { display: grid; grid-template-columns: repeat(auto-fit, minmax(180px, 1fr)); gap: 8px; }
            label { font-size: 12px; color: var(--muted); text-transform: uppercase; letter-spacing: 0.4px; }
            input {
                width: 100%;
                padding: 8px 10px;
                margin-top: 6px;
                border-radius: 8px;
                border: 1px solid var(--line);
                background: #ffffff;
                color: var(--text);
            }
            button {
                padding: 8px 10px;
                margin-top: 8px;
                cursor: pointer;
                border-radius: 8px;
                border: 1px solid var(--line);
                background: var(--accent);
                color: #fff;
                font-weight: 600;
            }
            .btn-warn { background: var(--accent-2); }
            .btn-danger { background: var(--accent-3); }
            pre {
                background: #0f172a;
                padding: 10px;
                border-radius: 8px;
                overflow-x: auto;
                border: 1px solid var(--line);
                font-family: "JetBrains Mono", monospace;
                color: #e2e8f0;
            }
        </style>
    </head>
    <body>
        <div class="page">
            <section class="hero">
                <div>
                    <h1>SDN Simulator</h1>
                    <p>Manage the network, inject congestion, and compute routes in real time.</p>
                </div>
                <div>
                    <strong>Status:</strong> Controller online
                </div>
            </section>

            <h2>Routing Decisions</h2>
            <div class="grid">
                <div class="card">
                    <h3>Baseline (Green Path)</h3>
                    <img src="/graph/baseline" alt="Baseline graph" />
                </div>
                <div class="card">
                    <h3>After Congestion (Orange Path)</h3>
                    <img src="/graph/congestion" alt="Congestion graph" />
                </div>
                <div class="card">
                    <h3>After Failure (Red Path)</h3>
                    <img src="/graph/failure" alt="Failure graph" />
                </div>
            </div>

            <h2>Comparison Summary</h2>
            <table>
                <tr><th>Scenario</th><th>Path</th><th>Cost</th><th>Hops</th></tr>
                __TABLE_ROWS__
            </table>

            <h2>Dynamic Topology</h2>
            <p style="color: var(--muted);">Current graph snapshot (updates after every change).</p>
            <img id="current-graph" src="/graph" alt="Current topology graph" />

            <div class="panel">
                    <h2>Control Panel</h2>
                    <p style="color: var(--muted);">Use these controls to update the network and request routes.</p>

                    <div class="section">
                        <h3>Topology</h3>
                        <div class="row">
                            <div>
                                <label>Node</label>
                                <input id="add-node" placeholder="A" />
                                <button onclick="addNode()">Add Node</button>
                            </div>
                            <div>
                                <label>Link U</label>
                                <input id="add-link-u" placeholder="A" />
                            </div>
                            <div>
                                <label>Link V</label>
                                <input id="add-link-v" placeholder="B" />
                            </div>
                            <div>
                                <label>Weight</label>
                                <input id="add-link-w" type="number" placeholder="1" />
                                <button onclick="addLink()">Add Link</button>
                            </div>
                            <div>
                                <label>Remove U</label>
                                <input id="remove-link-u" placeholder="A" />
                            </div>
                            <div>
                                <label>Remove V</label>
                                <input id="remove-link-v" placeholder="C" />
                                <button class="btn-danger" onclick="removeLink()">Remove Link</button>
                            </div>
                        </div>
                    </div>

                    <div class="section">
                        <h3>Congestion</h3>
                        <div class="row">
                            <div>
                                <label>Link U</label>
                                <input id="congestion-u" placeholder="B" />
                            </div>
                            <div>
                                <label>Link V</label>
                                <input id="congestion-v" placeholder="C" />
                            </div>
                            <div>
                                <label>New Weight</label>
                                <input id="congestion-w" type="number" placeholder="10" />
                                <button class="btn-warn" onclick="applyCongestion()">Apply Congestion</button>
                            </div>
                        </div>
                    </div>

                    <div class="section">
                        <h3>Routing</h3>
                        <div class="row">
                            <div>
                                <label>Source</label>
                                <input id="route-src" placeholder="A" />
                            </div>
                            <div>
                                <label>Destination</label>
                                <input id="route-dest" placeholder="D" />
                                <button onclick="getRoute()">Get Route</button>
                            </div>
                            <div>
                                <label>Reset</label>
                                <button class="btn-danger" onclick="resetTopology()">Reset Topology</button>
                            </div>
                            <div>
                                <label>Refresh</label>
                                <button onclick="refreshTopology()">Refresh View</button>
                            </div>
                        </div>
                    </div>

                    <h3>Latest Result</h3>
                    <pre id="result-box">Ready.</pre>

                    <h3>Current Topology (JSON)</h3>
                    <pre id="topology-box">Loading...</pre>
                </div>
        </div>

        <script>
            async function postJson(url, payload) {
                const response = await fetch(url, {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify(payload)
                });
                return response.json();
            }

            async function deleteJson(url, payload) {
                const response = await fetch(url, {
                    method: "DELETE",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify(payload)
                });
                return response.json();
            }

            function updateResult(data) {
                const box = document.getElementById("result-box");
                box.textContent = JSON.stringify(data, null, 2);
            }

            async function refreshTopology() {
                const response = await fetch("/topology");
                const data = await response.json();
                document.getElementById("topology-box").textContent = JSON.stringify(data, null, 2);
                document.getElementById("current-graph").src = "/graph?ts=" + Date.now();
            }

            async function addNode() {
                const node = document.getElementById("add-node").value.trim();
                if (!node) return;
                const data = await postJson("/add-node", { node });
                updateResult(data);
                refreshTopology();
            }

            async function addLink() {
                const u = document.getElementById("add-link-u").value.trim();
                const v = document.getElementById("add-link-v").value.trim();
                const weight = Number(document.getElementById("add-link-w").value);
                if (!u || !v || Number.isNaN(weight)) return;
                const data = await postJson("/add-link", { u, v, weight });
                updateResult(data);
                refreshTopology();
            }

            async function removeLink() {
                const u = document.getElementById("remove-link-u").value.trim();
                const v = document.getElementById("remove-link-v").value.trim();
                if (!u || !v) return;
                const data = await deleteJson("/remove-link", { u, v });
                updateResult(data);
                refreshTopology();
            }

            async function applyCongestion() {
                const u = document.getElementById("congestion-u").value.trim();
                const v = document.getElementById("congestion-v").value.trim();
                const new_weight = Number(document.getElementById("congestion-w").value);
                if (!u || !v || Number.isNaN(new_weight)) return;
                const data = await postJson("/congestion", { u, v, new_weight });
                updateResult(data);
                refreshTopology();
            }

            async function getRoute() {
                const src = document.getElementById("route-src").value.trim();
                const dest = document.getElementById("route-dest").value.trim();
                if (!src || !dest) return;
                const response = await fetch(`/route?src=${encodeURIComponent(src)}&dest=${encodeURIComponent(dest)}`);
                const data = await response.json();
                updateResult(data);
            }

            async function resetTopology() {
                const data = await postJson("/reset", {});
                updateResult(data);
                refreshTopology();
            }

            refreshTopology();
        </script>
    </body>
    </html>
    """
    return html.replace("__TABLE_ROWS__", table_rows)


@app.get("/graph/{stage}")
def graph_image(stage: str) -> Response:
    data = run_simulation()
    if stage not in data:
        return Response(content=b"Unknown stage", media_type="text/plain", status_code=404)

    image_bytes = data[stage]["image"]
    return Response(content=image_bytes, media_type="image/png")


@app.get("/topology")
def get_topology() -> dict[str, object]:
    ensure_default_topology()
    return {
        "nodes": list(GRAPH.nodes),
        "edges": [(u, v, dict(GRAPH[u][v])) for u, v in GRAPH.edges],
    }


@app.post("/add-node")
def add_node(node: str = Body(..., embed=True)) -> dict[str, str]:
    GRAPH.add_node(node)
    log_event("INFO", f"Node added: {node}")
    return {"message": f"Node {node} added"}


@app.post("/add-link")
def add_link(
    u: str = Body(..., embed=True),
    v: str = Body(..., embed=True),
    weight: int = Body(..., embed=True),
) -> dict[str, str]:
    GRAPH.add_edge(u, v, weight=weight)
    log_event("INFO", f"Link added: {u}-{v} (weight {weight})")
    return {"message": f"Link {u}-{v} added"}


@app.delete("/remove-link")
def remove_link(u: str = Body(..., embed=True), v: str = Body(..., embed=True)) -> dict[str, str]:
    if GRAPH.has_edge(u, v):
        GRAPH.remove_edge(u, v)
        log_event("WARNING", f"Link removed: {u}-{v}")
        return {"message": f"Link {u}-{v} removed"}
    return {"message": f"Link {u}-{v} not found"}


@app.post("/congestion")
def apply_congestion(
    u: str = Body(..., embed=True),
    v: str = Body(..., embed=True),
    new_weight: int = Body(..., embed=True),
) -> dict[str, str]:
    if GRAPH.has_edge(u, v):
        GRAPH[u][v]["weight"] = new_weight
        log_event("WARNING", f"Congestion on {u}-{v} set to {new_weight}")
        return {"message": f"Congestion applied on {u}-{v}"}
    return {"message": f"Link {u}-{v} not found"}


@app.get("/route")
def get_route(src: str, dest: str, algo: str = "dijkstra") -> dict[str, object]:
    ensure_default_topology()
    algo = algo.lower()
    if algo == "astar":
        positions = nx.spring_layout(GRAPH, seed=42)

        def heuristic(a: str, b: str) -> float:
            ax, ay = positions[a]
            bx, by = positions[b]
            return ((ax - bx) ** 2 + (ay - by) ** 2) ** 0.5

        start = time.perf_counter()
        path = nx.astar_path(GRAPH, src, dest, heuristic=heuristic, weight="weight")
        cost = nx.path_weight(GRAPH, path, weight="weight")
        compute_time_ms = (time.perf_counter() - start) * 1000
        result = {
            "path": path,
            "cost": cost,
            "hops": max(0, len(path) - 1),
            "time_sec": round(compute_time_ms / 1000, 5),
        }
    elif algo == "least_congested":
        start = time.perf_counter()
        path = nx.dijkstra_path(
            GRAPH,
            src,
            dest,
            weight=lambda u, v, data: float(data.get("weight", 1)) ** 2,
        )
        cost = nx.path_weight(GRAPH, path, weight="weight")
        compute_time_ms = (time.perf_counter() - start) * 1000
        result = {
            "path": path,
            "cost": cost,
            "hops": max(0, len(path) - 1),
            "time_sec": round(compute_time_ms / 1000, 5),
        }
    else:
        result = {
            "path": CONTROLLER.get_optimal_path(src, dest).path,
            "cost": CONTROLLER.get_optimal_path(src, dest).cost,
            "hops": CONTROLLER.get_optimal_path(src, dest).hops,
            "time_sec": round(CONTROLLER.get_optimal_path(src, dest).compute_time_ms / 1000, 5),
        }

    payload = {
        "algo": algo,
        "src": src,
        "dest": dest,
        **result,
    }
    log_event("INFO", f"Route computed ({algo}): {src} -> {dest} cost={result['cost']}")
    log_route(payload)
    return payload


@app.get("/graph")
def current_graph() -> Response:
    ensure_default_topology()
    positions = nx.spring_layout(GRAPH, seed=42)
    image_bytes = render_network_png(
        GRAPH,
        title="Current topology",
        positions=positions,
        path_color="#2ecc71",
    )
    return Response(content=image_bytes, media_type="image/png")


@app.post("/reset")
def reset_topology() -> dict[str, str]:
    GRAPH.clear()
    ensure_default_topology()
    log_event("INFO", "Topology reset")
    return {"message": "Topology reset to default"}


@app.get("/metrics")
def get_metrics() -> dict[str, object]:
    ensure_default_topology()
    nodes = GRAPH.number_of_nodes()
    links = GRAPH.number_of_edges()
    weights = [GRAPH[u][v]["weight"] for u, v in GRAPH.edges]
    avg_latency = round(sum(weights) / len(weights), 2) if weights else 0
    congested = sum(1 for w in weights if w >= CONGESTION_THRESHOLD)
    return {
        "nodes": nodes,
        "links": links,
        "avg_latency": avg_latency,
        "congested_links": congested,
    }


@app.get("/events")
def get_events() -> dict[str, object]:
    return {"events": EVENTS[-100:]}


@app.post("/events/clear")
def clear_events() -> dict[str, str]:
    EVENTS.clear()
    return {"message": "Events cleared"}


@app.get("/routes")
def get_routes() -> dict[str, object]:
    return {"routes": ROUTE_HISTORY[-200:]}


@app.post("/routes/clear")
def clear_routes() -> dict[str, str]:
    ROUTE_HISTORY.clear()
    return {"message": "Route history cleared"}


@app.get("/report")
def get_report() -> dict[str, object]:
    metrics = get_metrics()
    return {
        "metrics": metrics,
        "events": EVENTS,
        "routes": ROUTE_HISTORY,
    }


@app.post("/template")
def set_template(name: str = Body(..., embed=True)) -> dict[str, str]:
    apply_template(name)
    return {"message": f"Template applied: {name}"}


@app.post("/traffic-step")
def traffic_step() -> dict[str, str]:
    if GRAPH.number_of_edges() == 0:
        return {"message": "No links to update"}
    u, v = random.choice(list(GRAPH.edges))
    current = GRAPH[u][v]["weight"]
    delta = random.randint(1, 4)
    GRAPH[u][v]["weight"] = current + delta
    log_event("WARNING", f"Traffic spike on {u}-{v} (+{delta})")
    return {"message": f"Traffic spike applied on {u}-{v}"}


@app.post("/congestion-threshold")
def set_congestion_threshold(value: int = Body(..., embed=True)) -> dict[str, str]:
    global CONGESTION_THRESHOLD
    CONGESTION_THRESHOLD = max(1, value)
    log_event("INFO", f"Congestion threshold set to {CONGESTION_THRESHOLD}")
    return {"message": f"Congestion threshold set to {CONGESTION_THRESHOLD}"}
