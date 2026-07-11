# SDN Controller Simulation (NetworkX)

This mini-project simulates a Software Defined Networking (SDN) controller using NetworkX.
It is a pure Python simulation (no Mininet, no Ryu, no real packet forwarding).

## How it works
- The network is a weighted graph (latency/congestion).
- A central controller computes shortest paths with Dijkstra.
- Edge weights change to simulate congestion.
- Edges can be removed to simulate link failures.
- The controller recomputes paths to reroute traffic.

#cd sdn-simulator    
## Run
  
```
python main.py
```

## Run (Web UI)

Install dependencies, then start the server:

```
uvicorn web_app:app --reload
```

Open http://127.0.0.1:8000 to view the three graphs and comparison table.

## Run (React Control Center)

Start the FastAPI backend:

```
uvicorn web_app:app --reload
```

In another terminal, run the React frontend:
C:\Users\Swastik\PycharmProjects\networkx\sdn-simulator\frontend>
```
cd frontend
npm install
npm run dev
```

Open http://localhost:5173 for the interactive network control center.

## Dynamic SDN API (FastAPI)

Open the interactive docs at http://127.0.0.1:8000/docs to control the network.

Example workflow:
- POST /add-node
- POST /add-link
- GET /route
- POST /congestion
- GET /route
- DELETE /remove-link
- GET /route

Available endpoints:
- GET /topology
- POST /add-node
- POST /add-link
- DELETE /remove-link
- POST /congestion
- GET /route
- GET /graph
- POST /reset

## Files
- main.py: entry point and demo scenarios
- web_app.py: FastAPI web UI with three graphs
- controller.py: SDN controller logic
- topology.py: network creation
- metrics.py: performance comparison data
- visualization.py: graph drawing helpers
