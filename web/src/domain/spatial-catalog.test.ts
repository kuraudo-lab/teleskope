import { describe, expect, it } from "vitest";
import { spatialCatalog, spatialModelFor } from "./spatial-catalog.js";
import { buildSpatialModel, type SpatialInput } from "./spatial-model";

describe("resource model catalog", () => {
  it("resolves the actual graph names, inventory Kinds and aliases consistently", () => {
    for (const [forms, expected] of [
      [["Node", "node", "NODE"], "Node"],
      [["nodegroup", "Nodegroup", "eks-nodegroup"], "Nodegroup"],
      [["EndpointSlice", "endpoint-slice", "endpointslice"], "EndpointSlice"],
      [["Gateway", "gateway"], "Gateway"],
      [["HTTPRoute", "httproute"], "HTTPRoute"],
      [["PersistentVolumeClaim", "pvc"], "PersistentVolumeClaim"],
      [["ec2-instance", "EC2Instance"], "EC2Instance"],
      [["pseudo-internet", "Internet"], "Internet"],
      [["pseudo-unresolved", "Unresolved"], "Unresolved"],
    ] as [string[], string][])
      for (const kind of forms)
        expect(spatialModelFor(kind).kind).toBe(expected);
    expect(
      spatialModelFor("ArbitraryWidget", "customresource", true).kind,
    ).toBe("CustomResource");
    expect(spatialModelFor("Gateway", "gateway", true).kind).toBe("Gateway");
    expect(spatialModelFor("ArbitraryUnknown").kind).toBe("Resource");
  });

  it("preserves type-specific models through real graph/inventory joining", () => {
    const kinds = [
      "Node",
      "Deployment",
      "DaemonSet",
      "ReplicaSet",
      "StatefulSet",
      "PersistentVolume",
      "ConfigMap",
      "Secret",
      "Role",
      "Gateway",
    ];
    const records = kinds.map((kind, i) => ({
      kind,
      name: `object-${i}`,
      uid: `uid-${i}`,
      namespace: "app",
    }));
    const input = {
      namespace: "all",
      resource: "all",
      advisor: {},
      sources: {},
      snapshot: { kubernetes: { resources: records } },
      graph: {
        clusterId: "test",
        revision: 1,
        nodes: records.map((r) => ({
          id: r.uid,
          uid: r.uid,
          name: r.name,
          kind: [
            "Deployment",
            "DaemonSet",
            "ReplicaSet",
            "StatefulSet",
          ].includes(r.kind)
            ? "workload"
            : r.kind.toLowerCase(),
          scope: { namespace: r.namespace },
          metadata: { resourceKind: r.kind },
        })),
        edges: [],
      },
    } as unknown as SpatialInput;
    const model = buildSpatialModel(input);
    for (const r of records) {
      const n = model.byId.get(r.uid)!;
      expect(n.shape).toBe(r.kind);
      expect(n.detail).toBe(r);
      expect(n.radius).toBeGreaterThan(0);
    }
  });
});
