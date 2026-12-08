import { spatialModelFor } from "./spatial-catalog.js";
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
  family: string;
  radius: number;
  height: number;
  x: number;
  y: number;
  z: number;
  detail: Resource;
  graphNode: Resource;
  health: string;
  issue: boolean;
  primary: boolean;
}
export function resourceHealth(
  node: Resource,
  detail: Resource,
  advisor: Resource = {},
) {
  const state = String(
    detail.phase ||
      detail.ready ||
      node.metadata?.state ||
      node.metadata?.phase ||
      "",
  ).toLowerCase();
  if (
    (node.findingRefs || []).some((ref: string) =>
      advisor.capabilities?.some(
        (f: Resource) =>
          `${f.ruleId}::${f.scope}` === ref &&
          ["warning", "error", "unsupported", "deprecated"].includes(
            String(f.assessment || f.status || f.severity).toLowerCase(),
          ),
      ),
    ) ||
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
const aliases: Record<string, string[]> = {
  endpoint: ["endpoint-slice"],
  gatewayRoute: ["gatewayroute"],
  pvc: ["persistentvolumeclaim", "pvc"],
  storage: ["storageclass", "persistentvolume", "persistentvolumeclaim"],
  crd: ["customresourcedefinition", "customresource"],
  runtime: ["runtimeclass"],
};
// The graph spells EndpointSlice as endpoint-slice; keep identity matching
// separate from visual fallbacks so unknown kinds never match each other.
const identityKind = (kind: unknown) =>
  String(kind || "")
    .toLowerCase()
    .replace(/-/g, "");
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
    keys.set(`${identityKind(r.kind)}/${r.namespace || ""}/${r.name}`, r);
  }
  const nodes: SpatialNode[] = (input.graph?.nodes || [])
    .map((g) => {
      const kind = g.metadata?.resourceKind || g.kind;
      const candidates = g.uid ? uid.get(g.uid) || [] : [];
      const byUID = candidates.find(
        (r) =>
          identityKind(r.kind) === identityKind(kind) &&
          (r.namespace || "") === (g.scope?.namespace || ""),
      );
      // Never resolve a replaced UID to a new object with the same name.
      const detail =
        byUID ||
        (!g.uid
          ? keys.get(
              `${identityKind(kind)}/${g.scope?.namespace || ""}/${g.name}`,
            )
          : undefined) ||
        {};
      const displayKind = detail.kind || kind || "Resource",
        model = spatialModelFor(displayKind, g.kind, !!detail.crdName),
        shape = model.kind,
        health = resourceHealth(g, detail, input.advisor);
      return {
        id: g.id,
        name: g.name || g.id,
        kind: displayKind,
        ns: g.scope?.namespace || "",
        shape,
        color: model.color,
        family: model.family,
        radius: 20,
        height: 7,
        x: 0,
        y: 0,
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
          "nodegroup",
          "ec2-instance",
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
    const cols = Math.max(2, Math.ceil(Math.sqrt(count)));
    return {
      ns,
      cols,
      rows: Math.ceil(count / cols),
      width: cols * 112 + 32,
      depth: Math.ceil(count / cols) * 88 + 58,
    };
  });
  // Pack unequal namespaces into the shortest column; small scopes no longer
  // reserve a cell as large as the biggest namespace.
  sizes.sort(
    (a, b) => b.width * b.depth - a.width * a.depth || a.ns.localeCompare(b.ns),
  );
  const columnCount = Math.max(1, Math.ceil(Math.sqrt(sizes.length)));
  const columns = Array.from({ length: columnCount }, () => ({
    width: 0,
    depth: 0,
  }));
  const placed = sizes.map((s) => {
    const col = columns.reduce(
      (best, c, i) => (c.depth < columns[best].depth ? i : best),
      0,
    );
    const z = columns[col].depth + s.depth / 2;
    columns[col].width = Math.max(columns[col].width, s.width);
    columns[col].depth += s.depth + 24;
    return { s, col, z };
  });
  const fullWidth =
    columns.reduce((sum, c) => sum + c.width, 0) + (columnCount - 1) * 24;
  const fullDepth = Math.max(0, ...columns.map((c) => c.depth - 24));
  const spaces = placed.map(({ s, col, z }, i) => ({
    name: s.ns,
    label: s.ns || "Cluster scope",
    x:
      columns.slice(0, col).reduce((sum, c) => sum + c.width + 24, 0) +
      s.width / 2 -
      fullWidth / 2,
    z: z - fullDepth / 2,
    width: s.width,
    depth: s.depth,
    color: ["#79d6be", "#91a9ec", "#b49cd9"][i % 3],
    desc: `${nodes.filter((n) => n.ns === s.ns).length} resources`,
    count: nodes.filter((n) => n.ns === s.ns).length,
    issues: nodes.filter((n) => n.ns === s.ns && n.issue).length,
  }));
  spaces.forEach((space, i) => {
    const candidates = nodes
      .filter((n) => n.ns === space.name)
      .sort(
        (a, b) =>
          Number(b.primary) - Number(a.primary) || a.id.localeCompare(b.id),
      );
    const group: SpatialNode[] = [];
    const visited = new Set<string>();
    const adjacent = new Map<string, string[]>();
    edges
      .filter((e) => e.kind === "ownership" || e.kind === "resolved")
      .forEach((e) => {
        adjacent.set(e.a, [...(adjacent.get(e.a) || []), e.b]);
        adjacent.set(e.b, [...(adjacent.get(e.b) || []), e.a]);
      });
    for (const first of candidates) {
      const queue = [first];
      while (queue.length) {
        const node = queue.shift()!;
        if (visited.has(node.id)) continue;
        visited.add(node.id);
        group.push(node);
        const connected = (adjacent.get(node.id) || [])
          .sort()
          .map((id) => byId.get(id)!)
          .filter((n) => n.ns === space.name && !visited.has(n.id));
        queue.push(...connected);
      }
    }
    // Primary resources occupy the center revealed when zooming into the
    // namespace miniature; supporting resources fill outward at detail level.
    // Positions never change merely because the camera crosses a threshold.
    const slots = Array.from(
      { length: sizes[i].cols * sizes[i].rows },
      (_, j) => ({
        x: ((j % sizes[i].cols) - (sizes[i].cols - 1) / 2) * 112,
        z: (Math.floor(j / sizes[i].cols) - (sizes[i].rows - 1) / 2) * 88 + 14,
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
