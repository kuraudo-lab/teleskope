import { describe, expect, it, vi } from "vitest";
import {
  buildSpatialModel,
  resourceHealth,
  nodeEvents,
  readSpatialPreference,
  writeSpatialPreference,
  type SpatialInput,
} from "./spatial-model";
import { spatialDetails } from "./spatial-details";
const input = (): SpatialInput => ({
  namespace: "all",
  resource: "all",
  advisor: {},
  sources: {},
  snapshot: {
    kubernetes: {
      workloads: [
        {
          uid: "deploy",
          name: "api",
          kind: "Deployment",
          namespace: "shop",
          replicas: 3,
          readyReplicas: 2,
        },
      ],
      pods: [
        {
          uid: "pod",
          name: "api-1",
          kind: "Pod",
          namespace: "shop",
          phase: "Pending",
        },
      ],
    },
  },
  graph: {
    clusterId: "test",
    revision: 1,
    nodes: [
      {
        id: "d",
        uid: "deploy",
        name: "api",
        kind: "workload",
        scope: { namespace: "shop" },
        metadata: { resourceKind: "Deployment" },
        metrics: [
          {
            key: "cpu.request",
            label: "CPU request",
            semantic: "declared",
            unit: "mCPU",
            samples: [{ at: "2026-01-01", value: 250 }],
          },
        ],
      },
      {
        id: "p",
        uid: "pod",
        name: "api-1",
        kind: "pod",
        scope: { namespace: "shop" },
      },
    ],
    edges: [
      {
        id: "owns",
        source: "d",
        target: "p",
        kind: "ownership",
        relation: "owns",
        evidence: [
          {
            basis: "declared",
            provider: "kubernetes",
            summary: "owner reference",
          },
        ],
      },
    ],
  },
});
describe("spatial model", () => {
  it("uses graph identity, actual kind and evidence; input ordering does not move nodes", () => {
    const i = input(),
      m = buildSpatialModel(i);
    expect(m.nodes.find((n) => n.id === "d")).toMatchObject({
      kind: "Deployment",
      shape: "Deployment",
      health: "Warning",
    });
    expect(m.edges[0]).toMatchObject({ a: "d", b: "p", kind: "ownership" });
    i.graph!.nodes.reverse();
    expect(buildSpatialModel(i).nodes).toEqual(m.nodes);
  });
  it("never attaches a replacement with the same name but a different UID", () => {
    const i = input();
    i.snapshot.kubernetes!.pods[0].uid = "replacement";
    expect(buildSpatialModel(i).byId.get("p")!.detail).toEqual({});
  });
  it("joins graph aliases to inventory without losing UID or namespace boundaries", () => {
    const i = input();
    const record = i.snapshot.kubernetes!.pods[0];
    record.kind = "EndpointSlice";
    const node = i.graph!.nodes[1];
    node.kind = "endpoint-slice";
    expect(buildSpatialModel(i).byId.get("p")).toMatchObject({
      kind: "EndpointSlice",
      shape: "EndpointSlice",
      detail: record,
    });
    record.uid = "replacement";
    expect(buildSpatialModel(i).byId.get("p")!.detail).toEqual({});
    delete node.uid;
    expect(buildSpatialModel(i).byId.get("p")!.detail).toEqual(record);
    record.namespace = "other";
    expect(buildSpatialModel(i).byId.get("p")!.detail).toEqual({});
  });
  it("preserves declared metric semantics and does not invent usage, events or health", () => {
    const i = input(),
      m = buildSpatialModel(i),
      n = m.byId.get("d")!;
    const content = spatialDetails(n, "overview", i, m.nodes, m.edges);
    expect(content).toContain("CPU request");
    expect(content).toContain("declared");
    expect(content).toContain("not measured usage");
    expect(content).not.toContain("<polyline");
    expect(spatialDetails(n, "events", i, m.nodes, m.edges)).toContain(
      "No resource-scoped Kubernetes events",
    );
    expect(resourceHealth({ kind: "service" }, {})).toBe("Unknown");
  });
  it("matches events by UID, or full identity when UID is absent", () => {
    const i = input(),
      n = buildSpatialModel(i).byId.get("p")!;
    i.snapshot.kubernetes!.events = [
      { reason: "correct", involvedObject: { uid: "pod" } },
      {
        reason: "wrong",
        involvedObject: {
          uid: "recreated",
          name: "api-1",
          namespace: "shop",
          kind: "Pod",
        },
      },
      {
        reason: "other-namespace",
        involvedObject: { name: "api-1", namespace: "other", kind: "Pod" },
      },
    ];
    expect(nodeEvents(n, i.snapshot).map((e) => e.reason)).toEqual(["correct"]);
  });
  it("escapes untrusted inventory, metadata, metric labels and evidence", () => {
    const i = input(),
      bad = "<img src=x onerror=alert(1)>";
    i.graph!.nodes[0].name = bad;
    i.graph!.nodes[0].metadata.resourceKind = bad;
    i.graph!.nodes[0].metrics[0].label = bad;
    i.graph!.edges[0].evidence[0].summary = bad;
    const m = buildSpatialModel(i),
      n = m.byId.get("d")!;
    for (const tab of ["overview", "config", "events", "relations"])
      expect(spatialDetails(n, tab, i, m.nodes, m.edges)).not.toContain("<img");
  });
  it("handles missing graphs without substituting demo data", () => {
    const i = input();
    delete i.graph;
    expect(buildSpatialModel(i).nodes).toEqual([]);
  });
  it("defaults off and tolerates denied preference storage", () => {
    vi.stubGlobal("localStorage", {
      getItem: () => {
        throw Error("denied");
      },
      setItem: () => {
        throw Error("denied");
      },
    });
    expect(readSpatialPreference()).toBe(false);
    expect(() => writeSpatialPreference(true)).not.toThrow();
    vi.stubGlobal("localStorage", { getItem: () => "false" });
    expect(readSpatialPreference()).toBe(false);
    vi.stubGlobal("localStorage", { getItem: () => "true" });
    expect(readSpatialPreference()).toBe(true);
    vi.unstubAllGlobals();
  });
});
