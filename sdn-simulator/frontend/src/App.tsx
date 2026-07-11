import { useEffect, useMemo, useRef, useState } from "react";
import cytoscape, { Core, ElementDefinition } from "cytoscape";

const API = "http://127.0.0.1:8000";

type EventLog = {
  time: string;
  level: string;
  message: string;
};

type RouteHistoryItem = {
  time: string;
  algo: string;
  src: string;
  dest: string;
  path: string[];
  cost: number;
  hops: number;
  time_sec: number;
};

type TooltipState = {
  visible: boolean;
  x: number;
  y: number;
  text: string;
};

type Toast = {
  id: number;
  message: string;
  tone: "info" | "success" | "warning" | "error";
};

type TrafficProfile = {
  label: string;
  color: string;
  size: number;
  speed: number;
};

type SimPacket = {
  id: string;
  edgeIndex: number;
  t: number;
  speed: number;
  color: string;
  size: number;
};

type Metrics = {
  nodes: number;
  links: number;
  avg_latency: number;
  congested_links: number;
};

const levelColor = (level: string) => {
  if (level === "WARNING") return "text-amber-300";
  if (level === "ERROR") return "text-red-400";
  return "text-emerald-300";
};

const weightToColor = (weight: number, threshold: number) => {
  if (weight <= Math.max(2, threshold - 4)) return "#22c55e";
  if (weight <= threshold) return "#eab308";
  return "#ef4444";
};

const buildEdgeId = (u: string, v: string) => {
  return [u, v].sort().join("--");
};

export default function App() {
  const cyRef = useRef<Core | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [metrics, setMetrics] = useState<Metrics | null>(null);
  const [events, setEvents] = useState<EventLog[]>([]);
  const [routes, setRoutes] = useState<RouteHistoryItem[]>([]);
  const [routeFilter, setRouteFilter] = useState("all");
  const [tooltip, setTooltip] = useState<TooltipState>({
    visible: false,
    x: 0,
    y: 0,
    text: ""
  });
  const [toasts, setToasts] = useState<Toast[]>([]);
  const logsRef = useRef<HTMLDivElement | null>(null);
  const [routeResult, setRouteResult] = useState<string>("No route computed yet.");
  const animationRef = useRef<number | null>(null);
  const packetRef = useRef<string | null>(null);
  const packetsRef = useRef<string[]>([]);
  const simRef = useRef<{
    running: boolean;
    lastTime: number;
    spawnAcc: number;
    packets: SimPacket[];
  }>({ running: false, lastTime: 0, spawnAcc: 0, packets: [] });
  const lastPathRef = useRef<string[]>([]);
  const topologyHashRef = useRef<string>("");
  const [packetSim, setPacketSim] = useState(false);
  const simRafRef = useRef<number | null>(null);
  const [compareResult, setCompareResult] = useState<
    Array<{ algo: string; cost: number; hops: number; time_sec: number }> | null
  >(null);
  const [form, setForm] = useState({
    node: "",
    linkU: "",
    linkV: "",
    weight: "1",
    removeU: "",
    removeV: "",
    congestionU: "",
    congestionV: "",
    congestionW: "10",
    src: "A",
    dest: "D",
    template: "default",
    algo: "dijkstra",
    packetRate: "6",
    packetSpeed: "1.0",
    congestionThreshold: "8",
    trafficType: "normal",
    trails: true
  });

  const trafficProfiles: Record<string, TrafficProfile> = {
    normal: { label: "Normal", color: "#22d3ee", size: 8, speed: 1.0 },
    video: { label: "Video Streaming", color: "#a855f7", size: 10, speed: 1.05 },
    voip: { label: "VoIP / Real-time", color: "#34d399", size: 8, speed: 1.2 },
    file: { label: "File Transfer", color: "#fb923c", size: 11, speed: 0.85 },
    critical: { label: "Critical", color: "#f87171", size: 11, speed: 1.4 },
    background: { label: "Background", color: "#94a3b8", size: 7, speed: 0.7 }
  };

  const setField = (key: string, value: string | boolean) => {
    setForm((prev) => ({ ...prev, [key]: value }));
  };

  const thresholdValue = Number(form.congestionThreshold || "8");

  const cyStyle = useMemo(
    () => [
      {
        selector: "node",
        style: {
          "background-color": "#38bdf8",
          "border-width": 2,
          "border-color": "#0b1120",
          label: "data(label)",
          color: "#e2e8f0",
          "font-size": 10,
          "text-outline-color": "#0f172a",
          "text-outline-width": 2
        }
      },
      {
        selector: ".packet",
        style: {
          "background-color": "data(color)",
          width: "data(size)",
          height: "data(size)",
          "border-width": 2,
          "border-color": "#fef3c7",
          "z-index": 9999,
          "shadow-blur": 8,
          "shadow-opacity": 0.6,
          "shadow-color": "data(color)"
        }
      },
      {
        selector: ".trail",
        style: {
          "background-color": "data(color)",
          width: 4,
          height: 4,
          opacity: 0.4,
          "z-index": 1
        }
      },
      {
        selector: "edge",
        style: {
          width: 2,
          "line-color": "data(color)",
          "line-cap": "round",
          "curve-style": "bezier",
          "target-arrow-shape": "none",
          label: "data(weight)",
          "font-size": 10,
          "text-outline-color": "#0f172a",
          "text-outline-width": 2,
          color: "#e2e8f0",
          "text-background-color": "#0f172a",
          "text-background-opacity": 0.7,
          "text-background-padding": 3
        }
      },
      {
        selector: ".path",
        style: {
          width: 5,
          "line-color": "#38bdf8",
          "line-opacity": 0.95
        }
      },
      {
        selector: ".pulse",
        style: {
          width: 6,
          "line-color": "#a5f3fc"
        }
      }
    ],
    []
  );

  useEffect(() => {
    if (!containerRef.current) return;
    if (cyRef.current) return;

    cyRef.current = cytoscape({
      container: containerRef.current,
      style: cyStyle,
      layout: { name: "cose" }
    });
    const cy = cyRef.current;

    cy.on("mouseover", "node", (event) => {
      const pos = event.renderedPosition;
      setTooltip({
        visible: true,
        x: pos.x,
        y: pos.y,
        text: `Node ${event.target.id()}`
      });
    });

    cy.on("mouseover", "edge", (event) => {
      const pos = event.renderedPosition;
      const weight = event.target.data("weight");
      setTooltip({
        visible: true,
        x: pos.x,
        y: pos.y,
        text: `Link ${event.target.source().id()}-${event.target.target().id()} (w=${weight})`
      });
    });

    cy.on("mouseout", "node, edge", () => {
      setTooltip((prev) => ({ ...prev, visible: false }));
    });
  }, [cyStyle]);

  const refreshTopology = async () => {
    const response = await fetch(`${API}/topology`);
    const data = await response.json();

    const elements: ElementDefinition[] = [];
    data.nodes.forEach((node: string) => {
      elements.push({ data: { id: node, label: node } });
    });

    data.edges.forEach((edge: [string, string, { weight: number }]) => {
      const [u, v, attrs] = edge;
      const weight = attrs.weight ?? 1;
      elements.push({
        data: {
          id: buildEdgeId(u, v),
          source: u,
          target: v,
          weight,
          color: weightToColor(weight, thresholdValue)
        }
      });
    });

    const cy = cyRef.current;
    if (!cy) return;

    const edgeKeys = data.edges.map((edge: [string, string]) => buildEdgeId(edge[0], edge[1]));
    const topoHash = JSON.stringify({
      nodes: [...data.nodes].sort(),
      edges: edgeKeys.sort()
    });
    const shouldRelayout = topoHash !== topologyHashRef.current;

    if (!shouldRelayout) {
      data.edges.forEach((edge: [string, string, { weight: number }]) => {
        const [u, v, attrs] = edge;
        const weight = attrs.weight ?? 1;
        const edgeId = buildEdgeId(u, v);
        const edgeEl = cy.getElementById(edgeId);
        if (edgeEl) {
          edgeEl.data("weight", weight);
          edgeEl.data("color", weightToColor(weight, thresholdValue));
        }
      });
      return;
    }

    topologyHashRef.current = topoHash;
    if (packetRef.current) {
      cy.getElementById(packetRef.current).remove();
      packetRef.current = null;
    }
    packetsRef.current.forEach((id) => cy.getElementById(id).remove());
    packetsRef.current = [];

    cy.elements().remove();
    cy.add(elements);
    cy.elements().not('.packet').layout({ name: "cose", animate: true, animationDuration: 300 }).run();
  };

  const refreshMetrics = async () => {
    const response = await fetch(`${API}/metrics`);
    const data = await response.json();
    setMetrics(data);
  };

  const refreshEvents = async () => {
    const response = await fetch(`${API}/events`);
    const data = await response.json();
    setEvents(data.events || []);
  };

  const refreshRoutes = async () => {
    const response = await fetch(`${API}/routes`);
    const data = await response.json();
    setRoutes(data.routes || []);
  };

  const refreshAll = async () => {
    await Promise.all([refreshTopology(), refreshMetrics(), refreshEvents(), refreshRoutes()]);
  };

  const applyRouteHighlight = (path: string[]) => {
    const cy = cyRef.current;
    if (!cy) return;

    cy.edges().removeClass("path");
    cy.edges().removeClass("pulse");

    if (path.length < 2) return;

    const edgeIds: string[] = [];
    for (let i = 0; i < path.length - 1; i += 1) {
      edgeIds.push(buildEdgeId(path[i], path[i + 1]));
    }

    edgeIds.forEach((edgeId) => {
      cy.getElementById(edgeId).addClass("path");
    });

    let toggle = false;
    const interval = window.setInterval(() => {
      toggle = !toggle;
      edgeIds.forEach((edgeId) => {
        const edge = cy.getElementById(edgeId);
        if (toggle) {
          edge.addClass("pulse");
        } else {
          edge.removeClass("pulse");
        }
      });
    }, 350);

    window.setTimeout(() => {
      window.clearInterval(interval);
      edgeIds.forEach((edgeId) => cy.getElementById(edgeId).removeClass("pulse"));
    }, 2500);
  };

  const animatePacket = (path: string[]) => {
    const cy = cyRef.current;
    if (!cy || path.length < 2) return;

    if (animationRef.current) {
      window.cancelAnimationFrame(animationRef.current);
      animationRef.current = null;
    }
    if (packetRef.current) {
      cy.getElementById(packetRef.current).remove();
      packetRef.current = null;
    }

    const packetId = `packet-${Date.now()}`;
    packetRef.current = packetId;
    cy.add({
      data: { id: packetId, label: "" },
      position: cy.getElementById(path[0]).position(),
      classes: "packet",
      locked: true,
      grabbable: false,
      selectable: false
    });
    cy.getElementById(packetId).move({ parent: undefined });

    const points = path.map((nodeId) => cy.getElementById(nodeId).position());
    let segment = 0;
    let t = 0;
    const speed = 0.015;

    const step = () => {
      if (segment >= points.length - 1) {
        return;
      }
      const start = points[segment];
      const end = points[segment + 1];
      t += speed;
      const x = start.x + (end.x - start.x) * t;
      const y = start.y + (end.y - start.y) * t;
      cy.getElementById(packetId).position({ x, y });

      if (t >= 1) {
        t = 0;
        segment += 1;
      }

      animationRef.current = window.requestAnimationFrame(step);
    };

    animationRef.current = window.requestAnimationFrame(step);
  };

  const animateMultiplePackets = (path: string[], count = 3, speedScale = 1, profile?: TrafficProfile) => {
    const cy = cyRef.current;
    if (!cy || path.length < 2) return;

    packetsRef.current.forEach((id) => cy.getElementById(id).remove());
    packetsRef.current = [];

    const points = path.map((nodeId) => cy.getElementById(nodeId).position());
    const packetIds = Array.from({ length: count }, (_, i) => `packet-${Date.now()}-${i}`);
    packetsRef.current = packetIds;

    packetIds.forEach((packetId, index) => {
      cy.add({
        data: { id: packetId, label: "" },
        position: points[0],
        classes: "packet",
        locked: true,
        grabbable: false,
        selectable: false,
        style: undefined
      });
      if (profile) {
        cy.getElementById(packetId).data("size", profile.size);
        cy.getElementById(packetId).data("color", profile.color);
      }
      cy.getElementById(packetId).move({ parent: undefined });

      let segment = 0;
      let t = Math.min(1, index * 0.12);
      const speed = (0.01 + index * 0.002) * speedScale;

      const step = () => {
        if (segment >= points.length - 1) {
          return;
        }
        const start = points[segment];
        const end = points[segment + 1];
        t += speed;
        const x = start.x + (end.x - start.x) * t;
        const y = start.y + (end.y - start.y) * t;
        cy.getElementById(packetId).position({ x, y });

        if (t >= 1) {
          t = 0;
          segment += 1;
        }

        window.requestAnimationFrame(step);
      };

      window.requestAnimationFrame(step);
    });
  };

  const postJson = async (url: string, payload: Record<string, unknown>) => {
    const response = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload)
    });
    return response.json();
  };

  const pushToast = (message: string, tone: Toast["tone"] = "info") => {
    const id = Date.now();
    setToasts((prev) => [{ id, message, tone }, ...prev].slice(0, 4));
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((toast) => toast.id !== id));
    }, 2500);
  };

  const addNode = async () => {
    if (!form.node) return;
    await postJson(`${API}/add-node`, { node: form.node });
    setForm((prev) => ({ ...prev, node: "" }));
    await refreshAll();
    pushToast("Node added", "success");
  };

  const addLink = async () => {
    if (!form.linkU || !form.linkV) return;
    await postJson(`${API}/add-link`, {
      u: form.linkU,
      v: form.linkV,
      weight: Number(form.weight || "1")
    });
    await refreshAll();
    pushToast("Link added", "success");
  };

  const removeLink = async () => {
    if (!form.removeU || !form.removeV) return;
    await fetch(`${API}/remove-link`, {
      method: "DELETE",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ u: form.removeU, v: form.removeV })
    });
    await refreshAll();
    pushToast("Link removed", "warning");
  };

  const applyCongestion = async () => {
    if (!form.congestionU || !form.congestionV) return;
    await postJson(`${API}/congestion`, {
      u: form.congestionU,
      v: form.congestionV,
      new_weight: Number(form.congestionW || "10")
    });
    await refreshAll();
    pushToast("Congestion updated", "warning");
  };

  const getRoute = async () => {
    if (!form.src || !form.dest) return;
    const response = await fetch(
      `${API}/route?src=${encodeURIComponent(form.src)}&dest=${encodeURIComponent(form.dest)}&algo=${encodeURIComponent(form.algo)}`
    );
    const data = await response.json();
    const profile = trafficProfiles[form.trafficType] ?? trafficProfiles.normal;
    setRouteResult(JSON.stringify(data, null, 2));
    applyRouteHighlight(data.path || []);
    animatePacket(data.path || []);
    animateMultiplePackets(
      data.path || [],
      Math.max(1, Number(form.packetRate || "4")),
      Math.max(0.5, Number(form.packetSpeed || profile.speed || "1")),
      profile
    );
    lastPathRef.current = data.path || [];
    await refreshRoutes();
    pushToast("Route computed", "info");
  };

  const applyTemplate = async () => {
    await postJson(`${API}/template`, { name: form.template });
    await refreshAll();
    pushToast("Template applied", "success");
  };

  const trafficStep = async () => {
    await postJson(`${API}/traffic-step`, {});
    await refreshAll();
    pushToast("Traffic spike applied", "warning");
  };

  const runComparison = async () => {
    if (!form.src || !form.dest) return;
    const algos = ["dijkstra", "astar", "least_congested"];
    const results = await Promise.all(
      algos.map(async (algo) => {
        const response = await fetch(
          `${API}/route?src=${encodeURIComponent(form.src)}&dest=${encodeURIComponent(form.dest)}&algo=${algo}`
        );
        const data = await response.json();
        return { algo, ...data };
      })
    );
    setCompareResult(results);
    await refreshRoutes();
    pushToast("Comparison complete", "info");
  };

  const downloadReport = async (format: "json" | "csv") => {
    const response = await fetch(`${API}/report`);
    const data = await response.json();

    if (format === "json") {
      const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = "sdn-report.json";
      link.click();
      URL.revokeObjectURL(url);
      return;
    }

    const rows = [
      ["section", "field", "value"],
      ["metrics", "nodes", data.metrics.nodes],
      ["metrics", "links", data.metrics.links],
      ["metrics", "avg_latency", data.metrics.avg_latency],
      ["metrics", "congested_links", data.metrics.congested_links],
      ["events", "count", data.events.length],
      ["routes", "count", data.routes.length]
    ];
    const csv = rows.map((row) => row.join(",")).join("\n");
    const blob = new Blob([csv], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "sdn-report.csv";
    link.click();
    URL.revokeObjectURL(url);
  };

  const updateThreshold = async (value: string) => {
    setField("congestionThreshold", value);
    const threshold = Number(value || "8");
    await postJson(`${API}/congestion-threshold`, { value: threshold });
    await refreshAll();
    pushToast("Threshold updated", "info");
  };

  useEffect(() => {
    refreshAll();
    const timer = window.setInterval(refreshAll, 3000);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    if (logsRef.current) {
      logsRef.current.scrollTop = 0;
    }
  }, [events.length]);

  useEffect(() => {
    const cy = cyRef.current;
    if (!cy) return;

    simRef.current.running = packetSim;
    if (!packetSim) {
      if (simRafRef.current) {
        window.cancelAnimationFrame(simRafRef.current);
        simRafRef.current = null;
      }
      return;
    }

    const step = (time: number) => {
      if (!simRef.current.running) return;
      const state = simRef.current;
      const dt = state.lastTime ? (time - state.lastTime) : 16;
      state.lastTime = time;

      const path = lastPathRef.current;
      if (path.length < 2) {
        simRafRef.current = window.requestAnimationFrame(step);
        return;
      }

      const profile = trafficProfiles[form.trafficType] ?? trafficProfiles.normal;
      const rate = Math.max(1, Number(form.packetRate || "4"));
      const speedScale = Math.max(0.5, Number(form.packetSpeed || profile.speed || "1"));
      state.spawnAcc += (dt / 1000) * rate;

      while (state.spawnAcc >= 1) {
        state.spawnAcc -= 1;
        const id = `sim-${Date.now()}-${Math.random().toString(16).slice(2)}`;
        const packet: SimPacket = {
          id,
          edgeIndex: 0,
          t: 0,
          speed: 0.0015 * speedScale * profile.speed,
          color: profile.color,
          size: profile.size
        };
        state.packets.push(packet);
        cy.add({
          data: { id, label: "", color: packet.color, size: packet.size },
          position: cy.getElementById(path[0]).position(),
          classes: "packet",
          locked: true,
          grabbable: false,
          selectable: false
        });
      }

      const toRemove: string[] = [];
      state.packets.forEach((packet) => {
        if (packet.edgeIndex >= path.length - 1) {
          toRemove.push(packet.id);
          return;
        }

        const u = path[packet.edgeIndex];
        const v = path[packet.edgeIndex + 1];
        const edgeId = buildEdgeId(u, v);
        const edgeEl = cy.getElementById(edgeId);
        if (!edgeEl || edgeEl.empty()) {
          toRemove.push(packet.id);
          return;
        }

        const weight = Number(edgeEl.data("weight") || 1);
        const slowFactor = 1 + weight / Math.max(1, thresholdValue);
        packet.t += packet.speed * dt / slowFactor;

        const start = cy.getElementById(u).position();
        const end = cy.getElementById(v).position();
        const x = start.x + (end.x - start.x) * packet.t;
        const y = start.y + (end.y - start.y) * packet.t;
        const packetEl = cy.getElementById(packet.id);
        if (packetEl) {
          packetEl.position({ x, y });
        }

        if (form.trails) {
          const trailId = `trail-${packet.id}-${Date.now()}`;
          cy.add({
            data: { id: trailId, label: "", color: packet.color },
            position: { x, y },
            classes: "trail",
            locked: true,
            grabbable: false,
            selectable: false
          });
          window.setTimeout(() => {
            const trailEl = cy.getElementById(trailId);
            if (trailEl) trailEl.remove();
          }, 450);
        }

        if (packet.t >= 1) {
          packet.t = 0;
          packet.edgeIndex += 1;
        }
      });

      if (toRemove.length) {
        toRemove.forEach((id) => {
          const el = cy.getElementById(id);
          if (el) el.remove();
        });
        state.packets = state.packets.filter((packet) => !toRemove.includes(packet.id));
      }

      simRafRef.current = window.requestAnimationFrame(step);
    };

    simRafRef.current = window.requestAnimationFrame(step);
    return () => {
      if (simRafRef.current) window.cancelAnimationFrame(simRafRef.current);
    };
  }, [packetSim, form.packetRate, form.packetSpeed, form.trafficType, form.trails, thresholdValue]);

  return (
    <div className="min-h-screen text-slate-100">
      <header className="border-b border-slate-800/60 bg-slate-900/40 backdrop-blur" style={{ height: 72 }}>
        <div className="mx-auto flex h-full max-w-7xl items-center justify-between px-6">
          <div>
            <p className="text-xs uppercase tracking-[0.3em] text-cyan-400">SDN Control Center</p>
            <h1 className="text-2xl font-semibold">Interactive Network Operations</h1>
            <p className="text-sm text-slate-400">Live routing, congestion simulation, and controller logs.</p>
          </div>
          <div className="flex items-center gap-2 rounded-full border border-cyan-500/30 bg-cyan-500/10 px-4 py-2 text-sm text-cyan-200">
            <span className="status-dot"></span>
            Controller Online
          </div>
        </div>
      </header>

      <main
        className="mx-auto flex max-w-7xl gap-6 px-6"
        style={{ height: "calc(100vh - 72px)" }}
      >
        <aside className="flex w-[290px] flex-col gap-4 overflow-y-auto pr-2" style={{ height: "calc(100vh - 72px)" }}>
          <section className="glass rounded-2xl p-4">
            <h2 className="text-sm font-semibold uppercase tracking-[0.2em] text-slate-400">Topology</h2>
            <div className="mt-3 space-y-2 text-sm">
              <label className="block">
                Node
                <input
                  className="mt-1 w-full rounded-lg border border-slate-800 bg-slate-950 px-3 py-2 text-sm"
                  value={form.node}
                  onChange={(event) => setField("node", event.target.value)}
                />
              </label>
              <button
                className="w-full rounded-lg bg-cyan-500/90 px-3 py-2 text-sm font-semibold hover:bg-cyan-500 disabled:cursor-not-allowed disabled:opacity-50"
                onClick={addNode}
                disabled={!form.node}
              >
                Add Node
              </button>
              <div className="grid grid-cols-2 gap-2">
                <label className="block">
                  Link U
                  <input
                    className="mt-1 w-full rounded-lg border border-slate-800 bg-slate-950 px-3 py-2 text-sm"
                    value={form.linkU}
                    onChange={(event) => setField("linkU", event.target.value)}
                  />
                </label>
                <label className="block">
                  Link V
                  <input
                    className="mt-1 w-full rounded-lg border border-slate-800 bg-slate-950 px-3 py-2 text-sm"
                    value={form.linkV}
                    onChange={(event) => setField("linkV", event.target.value)}
                  />
                </label>
              </div>
              <label className="block">
                Weight
                <input
                  className="mt-1 w-full rounded-lg border border-slate-800 bg-slate-950 px-3 py-2 text-sm"
                  value={form.weight}
                  onChange={(event) => setField("weight", event.target.value)}
                />
              </label>
              <button
                className="w-full rounded-lg bg-slate-700/90 px-3 py-2 text-sm font-semibold hover:bg-slate-700 disabled:cursor-not-allowed disabled:opacity-50"
                onClick={addLink}
                disabled={!form.linkU || !form.linkV}
              >
                Add Link
              </button>
              <div className="grid grid-cols-2 gap-2">
                <label className="block">
                  Remove U
                  <input
                    className="mt-1 w-full rounded-lg border border-slate-800 bg-slate-950 px-3 py-2 text-sm"
                    value={form.removeU}
                    onChange={(event) => setField("removeU", event.target.value)}
                  />
                </label>
                <label className="block">
                  Remove V
                  <input
                    className="mt-1 w-full rounded-lg border border-slate-800 bg-slate-950 px-3 py-2 text-sm"
                    value={form.removeV}
                    onChange={(event) => setField("removeV", event.target.value)}
                  />
                </label>
              </div>
              <button
                className="w-full rounded-lg bg-rose-500/90 px-3 py-2 text-sm font-semibold hover:bg-rose-500 disabled:cursor-not-allowed disabled:opacity-50"
                onClick={removeLink}
                disabled={!form.removeU || !form.removeV}
              >
                Remove Link
              </button>
            </div>
          </section>

          <section className="glass rounded-2xl p-4">
            <h2 className="text-sm font-semibold uppercase tracking-[0.2em] text-slate-400">Traffic</h2>
            <div className="mt-3 space-y-2 text-sm">
              <label className="block">
                Traffic Type
                <select
                  className="mt-1 w-full rounded-lg border border-slate-800 bg-slate-950 px-3 py-2 text-sm"
                  value={form.trafficType}
                  onChange={(event) => setField("trafficType", event.target.value)}
                >
                  <option value="normal">Normal (Cyan)</option>
                  <option value="video">Video Streaming (Purple)</option>
                  <option value="voip">VoIP / Real-time (Green)</option>
                  <option value="file">File Transfer (Orange)</option>
                  <option value="critical">Critical (Red)</option>
                  <option value="background">Background (Gray)</option>
                </select>
              </label>
              <label className="block">
                Packet Generation Rate
                <input
                  type="range"
                  min="1"
                  max="20"
                  value={form.packetRate}
                  onChange={(event) => setField("packetRate", event.target.value)}
                  className="mt-2 w-full"
                />
                <div className="text-xs text-slate-400">{form.packetRate} packets/sec</div>
              </label>
              <label className="block">
                Packet Speed
                <input
                  type="range"
                  min="0.5"
                  max="2.5"
                  step="0.1"
                  value={form.packetSpeed}
                  onChange={(event) => setField("packetSpeed", event.target.value)}
                  className="mt-2 w-full"
                />
                <div className="text-xs text-slate-400">{form.packetSpeed}x</div>
              </label>
              <label className="flex items-center gap-2 text-xs text-slate-300">
                <input
                  type="checkbox"
                  checked={Boolean(form.trails)}
                  onChange={(event) => setField("trails", event.target.checked)}
                />
                Enable packet trails
              </label>
              <div className="grid grid-cols-2 gap-2">
                <label className="block">
                  Link U
                  <input
                    className="mt-1 w-full rounded-lg border border-slate-800 bg-slate-950 px-3 py-2 text-sm"
                    value={form.congestionU}
                    onChange={(event) => setField("congestionU", event.target.value)}
                  />
                </label>
                <label className="block">
                  Link V
                  <input
                    className="mt-1 w-full rounded-lg border border-slate-800 bg-slate-950 px-3 py-2 text-sm"
                    value={form.congestionV}
                    onChange={(event) => setField("congestionV", event.target.value)}
                  />
                </label>
              </div>
              <label className="block">
                New Weight
                <input
                  className="mt-1 w-full rounded-lg border border-slate-800 bg-slate-950 px-3 py-2 text-sm"
                  value={form.congestionW}
                  onChange={(event) => setField("congestionW", event.target.value)}
                />
              </label>
              <button
                className="w-full rounded-lg bg-amber-500/90 px-3 py-2 text-sm font-semibold hover:bg-amber-500 disabled:cursor-not-allowed disabled:opacity-50"
                onClick={applyCongestion}
                disabled={!form.congestionU || !form.congestionV}
              >
                Apply Congestion
              </button>
              <button className="w-full rounded-lg bg-amber-700/90 px-3 py-2 text-sm font-semibold hover:bg-amber-700" onClick={trafficStep}>
                Random Traffic Spike
              </button>
              <label className="block">
                Congestion Threshold
                <input
                  type="range"
                  min="2"
                  max="20"
                  value={form.congestionThreshold}
                  onChange={(event) => updateThreshold(event.target.value)}
                  className="mt-2 w-full"
                />
                <div className="text-xs text-slate-400">{form.congestionThreshold}</div>
              </label>
            </div>
          </section>

          <section className="glass rounded-2xl p-4">
            <h2 className="text-sm font-semibold uppercase tracking-[0.2em] text-slate-400">Routing</h2>
            <div className="mt-3 space-y-2 text-sm">
              <div className="grid grid-cols-2 gap-2">
                <label className="block">
                  Source
                  <input
                    className="mt-1 w-full rounded-lg border border-slate-800 bg-slate-950 px-3 py-2 text-sm"
                    value={form.src}
                    onChange={(event) => setField("src", event.target.value)}
                  />
                </label>
                <label className="block">
                  Destination
                  <input
                    className="mt-1 w-full rounded-lg border border-slate-800 bg-slate-950 px-3 py-2 text-sm"
                    value={form.dest}
                    onChange={(event) => setField("dest", event.target.value)}
                  />
                </label>
              </div>
              <label className="block">
                Algorithm
                <select
                  className="mt-1 w-full rounded-lg border border-slate-800 bg-slate-950 px-3 py-2 text-sm"
                  value={form.algo}
                  onChange={(event) => setField("algo", event.target.value)}
                >
                  <option value="dijkstra">Dijkstra</option>
                  <option value="astar">A*</option>
                  <option value="least_congested">Least Congested</option>
                </select>
              </label>
              <button
                className="w-full rounded-lg bg-cyan-500/90 px-3 py-2 text-sm font-semibold hover:bg-cyan-500 disabled:cursor-not-allowed disabled:opacity-50"
                onClick={getRoute}
                disabled={!form.src || !form.dest}
              >
                Get Route
              </button>
              <button className="w-full rounded-lg bg-slate-700/90 px-3 py-2 text-sm font-semibold hover:bg-slate-700" onClick={runComparison}>
                Compare Algorithms
              </button>
              <button
                className={`w-full rounded-lg px-3 py-2 text-sm font-semibold ${packetSim ? "bg-emerald-500/90 hover:bg-emerald-500" : "bg-slate-700/90 hover:bg-slate-700"}`}
                onClick={() => setPacketSim((prev) => !prev)}
              >
                {packetSim ? "Stop Packet Simulation" : "Start Packet Simulation"}
              </button>
              <label className="block">
                Template
                <select
                  className="mt-1 w-full rounded-lg border border-slate-800 bg-slate-950 px-3 py-2 text-sm"
                  value={form.template}
                  onChange={(event) => setField("template", event.target.value)}
                >
                  <option value="default">Default</option>
                  <option value="star">Star</option>
                  <option value="ring">Ring</option>
                  <option value="mesh">Mesh</option>
                </select>
              </label>
              <button className="w-full rounded-lg bg-slate-700/90 px-3 py-2 text-sm font-semibold hover:bg-slate-700" onClick={applyTemplate}>
                Apply Template
              </button>
            </div>
          </section>
        </aside>

        <section
          className="flex min-w-0 flex-1 flex-col gap-4 overflow-y-auto pr-2"
          style={{ height: "calc(100vh - 72px)" }}
        >
          <div className="glow grid-bg glass rounded-2xl p-4">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-semibold">Live Network Canvas</h2>
              <button className="rounded-lg border border-slate-700 px-3 py-2 text-xs" onClick={refreshAll}>
                Refresh
              </button>
            </div>
            <div className="mt-2 flex items-center gap-3 text-xs text-slate-300">
              <div className="flex items-center gap-1">
                <span className="inline-block h-2 w-2 rounded-full bg-green-500"></span>
                Low
              </div>
              <div className="flex items-center gap-1">
                <span className="inline-block h-2 w-2 rounded-full bg-yellow-400"></span>
                Medium
              </div>
              <div className="flex items-center gap-1">
                <span className="inline-block h-2 w-2 rounded-full bg-red-500"></span>
                Congested
              </div>
              <div className="ml-auto text-slate-400">Threshold: {form.congestionThreshold}</div>
            </div>
            <div className="mt-2 flex items-center justify-between text-xs text-slate-400">
              <div>Traffic: {trafficProfiles[form.trafficType]?.label ?? "Video"}</div>
              <div>Packets: {form.packetRate}/sec</div>
            </div>
            <div ref={containerRef} className="mt-4 h-[520px] w-full rounded-xl border border-slate-800 bg-slate-950" />
          </div>
          <div className="panel-soft rounded-2xl p-4">
            <h2 className="text-lg font-semibold">Route Output</h2>
            <pre className="mt-3 whitespace-pre-wrap text-xs text-cyan-100">{routeResult}</pre>
          </div>
          <div className="panel-soft rounded-2xl p-4">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-semibold">Routing History</h2>
              <select
                className="rounded-lg border border-slate-800 bg-slate-950 px-2 py-1 text-xs"
                value={routeFilter}
                onChange={(event) => setRouteFilter(event.target.value)}
              >
                <option value="all">All</option>
                <option value="dijkstra">Dijkstra</option>
                <option value="astar">A*</option>
                <option value="least_congested">Least Congested</option>
              </select>
            </div>
            <div className="mt-3 max-h-[220px] space-y-2 overflow-y-auto text-xs">
              {routes
                .filter((route) => routeFilter === "all" || route.algo === routeFilter)
                .slice()
                .reverse()
                .map((route, index) => (
                  <div key={`${route.time}-${index}`} className="rounded-lg border border-slate-800 bg-slate-950 px-3 py-2">
                    <div className="text-[10px] uppercase text-slate-400">{route.algo}</div>
                    <div className="text-[11px] text-slate-500">{route.time}</div>
                    <div className="text-sm text-slate-200">
                      {route.src} &rarr; {route.dest} | cost {route.cost} | hops {route.hops}
                    </div>
                  </div>
                ))}
            </div>
          </div>
          <div className="panel-soft rounded-2xl p-4">
            <h2 className="text-lg font-semibold">Algorithm Comparison</h2>
            {!compareResult ? (
              <p className="mt-3 text-xs text-slate-400">Run comparison to see results.</p>
            ) : (
              <div className="mt-4 space-y-3 text-xs">
                {compareResult.map((item) => (
                  <div key={item.algo} className="space-y-2 rounded-lg border border-slate-800 bg-slate-950 p-3">
                    <div className="flex items-center justify-between text-sm">
                      <strong className="capitalize">{item.algo.replace("_", " ")}</strong>
                      <span className="text-slate-400">cost {item.cost}</span>
                    </div>
                    <div>
                      <div className="mb-1 flex items-center justify-between text-[10px] text-slate-400">
                        <span>Cost</span>
                        <span>{item.cost}</span>
                      </div>
                      <div className="h-2 w-full rounded bg-slate-800">
                        <div className="h-2 rounded bg-cyan-500" style={{ width: `${Math.min(100, item.cost * 10)}%` }} />
                      </div>
                    </div>
                    <div>
                      <div className="mb-1 flex items-center justify-between text-[10px] text-slate-400">
                        <span>Hops</span>
                        <span>{item.hops}</span>
                      </div>
                      <div className="h-2 w-full rounded bg-slate-800">
                        <div className="h-2 rounded bg-emerald-500" style={{ width: `${Math.min(100, item.hops * 20)}%` }} />
                      </div>
                    </div>
                    <div>
                      <div className="mb-1 flex items-center justify-between text-[10px] text-slate-400">
                        <span>Time (s)</span>
                        <span>{item.time_sec}</span>
                      </div>
                      <div className="h-2 w-full rounded bg-slate-800">
                        <div className="h-2 rounded bg-amber-500" style={{ width: `${Math.min(100, item.time_sec * 5000)}%` }} />
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </section>

        <aside className="flex w-[330px] flex-col gap-4" style={{ height: "calc(100vh - 72px)" }}>
          <section className="glass rounded-2xl p-4">
            <h2 className="text-sm font-semibold uppercase tracking-[0.2em] text-slate-400">Metrics</h2>
            <div className="mt-3 grid gap-2 text-sm">
              <div className="flex items-center justify-between">
                <span>Nodes Active</span>
                <strong>{metrics?.nodes ?? "-"}</strong>
              </div>
              <div className="flex items-center justify-between">
                <span>Links Active</span>
                <strong>{metrics?.links ?? "-"}</strong>
              </div>
              <div className="flex items-center justify-between">
                <span>Average Latency</span>
                <strong>{metrics?.avg_latency ?? "-"}</strong>
              </div>
              <div className="flex items-center justify-between">
                <span>Congested Links</span>
                <strong>{metrics?.congested_links ?? "-"}</strong>
              </div>
            </div>
            <button className="mt-3 w-full rounded-lg bg-rose-500/90 px-3 py-2 text-sm hover:bg-rose-500" onClick={async () => {
              await postJson(`${API}/events/clear`, {});
              await refreshEvents();
            }}>
              Clear Logs
            </button>
            <div className="mt-3 grid grid-cols-2 gap-2">
              <button className="rounded-lg bg-slate-700/90 px-3 py-2 text-xs hover:bg-slate-700" onClick={() => downloadReport("json")}>
                Download JSON
              </button>
              <button className="rounded-lg bg-slate-700/90 px-3 py-2 text-xs hover:bg-slate-700" onClick={() => downloadReport("csv")}>
                Download CSV
              </button>
            </div>
          </section>

          <section className="glass rounded-2xl p-4">
            <h2 className="text-sm font-semibold uppercase tracking-[0.2em] text-slate-400">Controller Logs</h2>
            <div ref={logsRef} className="mt-3 max-h-[420px] space-y-2 overflow-y-auto text-xs">
              {events.length === 0 ? (
                <p className="text-slate-500">No events yet.</p>
              ) : (
                events
                  .slice()
                  .reverse()
                  .map((event, index) => (
                    <div key={`${event.time}-${index}`} className="fade-enter rounded-lg border border-slate-800 bg-slate-950 px-3 py-2">
                      <div className={`text-[10px] uppercase ${levelColor(event.level)}`}>{event.level}</div>
                      <div className="text-[11px] text-slate-500">{event.time}</div>
                      <div className="text-sm text-slate-200">{event.message}</div>
                    </div>
                  ))
              )}
            </div>
          </section>
        </aside>
      </main>
      <div className="pointer-events-none fixed bottom-6 right-6 z-50 flex w-72 flex-col gap-2">
        {toasts.map((toast) => (
          <div key={toast.id} className="toast fade-enter rounded-lg px-3 py-2 text-sm">
            <div className="text-xs uppercase text-slate-400">{toast.tone}</div>
            <div>{toast.message}</div>
          </div>
        ))}
      </div>
      {tooltip.visible && (
        <div
          className="pointer-events-none fixed z-50 rounded bg-slate-900/90 px-2 py-1 text-xs text-slate-100"
          style={{
            left: tooltip.x + 16,
            top: tooltip.y + 16
          }}
        >
          {tooltip.text}
        </div>
      )}
    </div>
  );
}
