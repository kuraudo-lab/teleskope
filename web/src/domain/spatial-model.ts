import type { Graph, Resource, Snapshot } from "../runtime/types";

export const SPATIAL_PREFERENCE = "teleskope.experimental.spatial";
export function readSpatialPreference() {
  try {
    return localStorage.getItem(SPATIAL_PREFERENCE) === "true";
  } catch {
    return false;
  }
}
export function writeSpatialPreference(enabled: boolean) {
  try {
    localStorage.setItem(SPATIAL_PREFERENCE, String(enabled));
  } catch {
    /* Session-only in restricted browsers. */
  }
}
export interface SpatialInput {
  graph?: Graph;
  snapshot: Snapshot;
  advisor: Record<string, any>;
  sources: Record<string, Resource>;
  namespace: string;
  resource: string;
}
export interface SpatialNode extends Resource {
  id: string;
  name: string;
  kind: string;
  ns: string;
  shape: string;
  color: string;
  x: number;
  y: number;
  z: number;
  detail: Resource;
  graphNode: Resource;
  health: string;
  issue: boolean;
  primary: boolean;
}
export const palette: Record<string, string> = {
  Deployment: "#82e8cc",
  Service: "#8cadff",
  StatefulSet: "#bd9bea",
  Pod: "#e9c77f",
  Infrastructure: "#7acde0",
  Resource: "#9cadbf",
};
export function resourceHealth(node: Resource, detail: Resource) {
  const state = String(
    detail.phase ||
      detail.ready ||
      node.metadata?.state ||
      node.metadata?.phase ||
      "",
  ).toLowerCase();
  if (
    (node.findingRefs || []).length ||
    ["pending", "failed", "false", "warning", "degraded", "notready"].includes(
      state,
    ) ||
    (detail.unavailableReplicas ?? 0) > 0 ||
    (detail.replicas > 0 && (detail.readyReplicas ?? 0) < detail.replicas) ||
    (detail.desiredScheduled > 0 &&
      (detail.readyReplicas ?? 0) < detail.desiredScheduled) ||
    detail.containers?.some((c: Resource) => c.ready === false)
  )
    return "Warning";
  if (
    ["succeeded", "completed", "terminated"].includes(state) ||
    detail.replicas === 0
  )
    return "Stopped";
  if (
    ["running", "true", "healthy", "ready"].includes(state) ||
    detail.readyReplicas > 0
  )
    return "Healthy";
  return "Unknown";
}
function shapeFor(kind: string) {
  if (
    [
      "Deployment",
      "DaemonSet",
      "ReplicaSet",
      "Job",
      "CronJob",
      "workload",
    ].includes(kind)
  )
    return "Deployment";
  if (
    [
      "StatefulSet",
      "PersistentVolume",
      "PersistentVolumeClaim",
      "persistentvolume",
      "persistentvolumeclaim",
    ].includes(kind)
  )
    return "StatefulSet";
  if (
    [
      "Service",
      "service",
      "Ingress",
      "ingress",
      "gateway",
      "gatewayroute",
      "endpoint-slice",
    ].includes(kind)
  )
    return "Service";
  if (kind.toLowerCase() === "pod") return "Pod";
  if (
    ["node", "Node", "cluster", "eks-nodegroup", "ec2-instance"].includes(kind)
  )
    return "Infrastructure";
  return "Resource";
}
const aliases: Record<string, string[]> = {
  endpoint: ["endpoint-slice"],
  gatewayRoute: ["gatewayroute"],
  pvc: ["persistentvolumeclaim", "pvc"],
  storage: ["storageclass", "persistentvolume", "persistentvolumeclaim"],
  crd: ["customresourcedefinition", "customresource"],
  runtime: ["runtimeclass"],
};
export function matchesResource(node: SpatialNode, filter: string) {
  return (
    filter === "all" ||
    (aliases[filter] || [filter]).includes(
      String(node.graphNode.kind).toLowerCase(),
    )
  );
}
export function buildSpatialModel(input: SpatialInput) {
  const records: Resource[] = [];
  // Only resource collections, not nested owner references, can supply details.
  function collect(value: any) {
    if (Array.isArray(value))
      value.forEach((item) => {
        if (item && typeof item === "object" && item.name && item.kind)
          records.push(item);
      });
    else if (value && typeof value === "object")
      Object.values(value).forEach(collect);
  }
  collect(input.snapshot.kubernetes || {});
  const uid = new Map<string, Resource[]>(),
    keys = new Map<string, Resource>();
  for (const r of records) {
    if (r.uid) uid.set(r.uid, [...(uid.get(r.uid) || []), r]);
    keys.set(`${r.kind?.toLowerCase()}/${r.namespace || ""}/${r.name}`, r);
  }
  const nodes: SpatialNode[] = (input.graph?.nodes || [])
    .map((g) => {
      const kind = g.metadata?.resourceKind || g.kind;
      const candidates = g.uid ? uid.get(g.uid) || [] : [];
      const byUID = candidates.find(
        (r) =>
          r.kind?.toLowerCase() === String(kind).toLowerCase() &&
          (r.namespace || "") === (g.scope?.namespace || ""),
      );
      // Never resolve a replaced UID to a new object with the same name.
      const detail =
        byUID ||
        (!g.uid
          ? keys.get(
              `${String(kind).toLowerCase()}/${g.scope?.namespace || ""}/${g.name}`,
            )
          : undefined) ||
        {};
      const displayKind = detail.kind || kind || "Resource",
        shape = shapeFor(displayKind),
        health = resourceHealth(g, detail);
      return {
        id: g.id,
        name: g.name || g.id,
        kind: displayKind,
        ns: g.scope?.namespace || "",
        shape,
        color: palette[shape],
        x: 0,
        y: shape === "Pod" ? 12 : 26,
        z: 0,
        detail,
        graphNode: g,
        health,
        issue: health === "Warning",
        primary: [
          "workload",
          "service",
          "ingress",
          "gateway",
          "gatewayroute",
          "cluster",
          "node",
          "eks-nodegroup",
        ].includes(g.kind || ""),
      };
    })
    .sort((a, b) => a.id.localeCompare(b.id));
  const byId = new Map(nodes.map((n) => [n.id, n]));
  const edges = (input.graph?.edges || [])
    .filter((e) => byId.has(e.source) && byId.has(e.target))
    .map((e) => ({
      ...e,
      a: e.source,
      b: e.target,
      label: `${e.relation || "related"} · ${e.kind}`,
    }));
  const groups = [...new Set(nodes.map((n) => n.ns))].sort();
  const sizes = groups.map((ns) => {
    const count = nodes.filter((n) => n.ns === ns).length;
    const cols = Math.max(3, Math.ceil(Math.sqrt(count)));
    return {
      ns,
      cols,
      rows: Math.ceil(count / cols),
      width: cols * 100 + 60,
      depth: Math.max(240, Math.ceil(count / cols) * 95 + 90),
    };
  });
  const columns = Math.max(1, Math.ceil(Math.sqrt(groups.length))),
    cellW = Math.max(420, ...sizes.map((s) => s.width)) + 90,
    cellD = Math.max(300, ...sizes.map((s) => s.depth)) + 90;
  const spaces = sizes.map((s, i) => ({
    name: s.ns,
    label: s.ns || "Cluster scope",
    x: ((i % columns) - (columns - 1) / 2) * cellW,
    z:
      (Math.floor(i / columns) - (Math.ceil(groups.length / columns) - 1) / 2) *
      cellD,
    width: s.width,
    depth: s.depth,
    color: ["#79d6be", "#91a9ec", "#b49cd9"][i % 3],
    desc: `${nodes.filter((n) => n.ns === s.ns).length} resources`,
    count: nodes.filter((n) => n.ns === s.ns).length,
    issues: nodes.filter((n) => n.ns === s.ns && n.issue).length,
  }));
  spaces.forEach((space, i) => {
    const group = nodes
      .filter((n) => n.ns === space.name)
      .sort(
        (a, b) =>
          Number(b.primary) - Number(a.primary) || a.id.localeCompare(b.id),
      );
    // Primary resources occupy the center revealed when zooming into the
    // namespace miniature; supporting resources fill outward at detail level.
    // Positions never change merely because the camera crosses a threshold.
    const slots = Array.from(
      { length: sizes[i].cols * sizes[i].rows },
      (_, j) => ({
        x: ((j % sizes[i].cols) - (sizes[i].cols - 1) / 2) * 100,
        z: (Math.floor(j / sizes[i].cols) - (sizes[i].rows - 1) / 2) * 95,
      }),
    ).sort(
      (a, b) =>
        a.x ** 2 + a.z ** 2 - b.x ** 2 - b.z ** 2 || a.z - b.z || a.x - b.x,
    );
    group.forEach((n, j) => {
      n.x = space.x + slots[j].x;
      n.z = space.z + slots[j].z;
    });
  });
  return { nodes, edges, spaces, byId };
}
export function nodeEvents(node: SpatialNode, snapshot: Snapshot): Resource[] {
  return (snapshot.kubernetes?.events || [])
    .filter((e: Resource) => {
      const r = e.involvedObject || e.regarding;
      if (!r) return false;
      if (r.uid && node.graphNode.uid) return r.uid === node.graphNode.uid;
      return (
        r.name === node.name &&
        (r.namespace || "") === node.ns &&
        String(r.kind).toLowerCase() === node.kind.toLowerCase()
      );
    })
    .sort((a: Resource, b: Resource) =>
      String(b.lastTimestamp || b.eventTime || "").localeCompare(
        String(a.lastTimestamp || a.eventTime || ""),
      ),
    );
}
