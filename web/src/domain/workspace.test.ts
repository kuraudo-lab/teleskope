import { expect, it } from "vitest";
import {
  ownedBy,
  workloadPods,
  identity,
  belowDesired,
  resourceEvents,
} from "./workspace";
import type { Snapshot } from "../runtime/types";
it("resolves Deployment ownership through ReplicaSets without matching recycled UIDs or another namespace", () => {
  const deployment = {
    kind: "Deployment",
    name: "api",
    namespace: "app",
    uid: "new",
  };
  const rs = {
    kind: "ReplicaSet",
    name: "api-rs",
    namespace: "app",
    uid: "rs",
    ownerReferences: [{ kind: "Deployment", name: "api", uid: "new" }],
  };
  const pod = {
    kind: "Pod",
    name: "api-1",
    namespace: "app",
    uid: "pod",
    ownerReferences: [{ kind: "ReplicaSet", name: "api-rs", uid: "rs" }],
  };
  const snapshot: Snapshot = {
    kubernetes: {
      workloads: [deployment, rs],
      pods: [
        pod,
        { ...pod, name: "foreign", namespace: "other" },
        {
          ...pod,
          name: "stale",
          ownerReferences: [
            { kind: "ReplicaSet", name: "api-rs", uid: "deleted-rs" },
          ],
        },
      ],
    },
  };
  expect(workloadPods(snapshot, deployment)).toEqual([pod]);
  expect(ownedBy(rs, { ...deployment, uid: "deleted" })).toBe(false);
  expect(identity(deployment)).not.toBe(
    identity({ ...deployment, uid: "deleted" }),
  );
});
it("keeps direct StatefulSet ownership, missing replica counts and resource event identity honest", () => {
  const controller = {
    kind: "StatefulSet",
    name: "cache",
    namespace: "app",
    uid: "ss",
  };
  const pod = {
    kind: "Pod",
    name: "cache-0",
    namespace: "app",
    ownerReferences: [{ kind: "StatefulSet", name: "cache", uid: "ss" }],
  };
  const s: Snapshot = {
    kubernetes: {
      pods: [pod],
      events: [
        { involvedObject: { ...controller, uid: "old" }, reason: "Old event" },
        { involvedObject: controller, reason: "Current event" },
      ],
    },
  };
  expect(workloadPods(s, controller)).toEqual([pod]);
  expect(belowDesired({ ...controller, replicas: 3 })).toBe(false);
  expect(belowDesired({ ...controller, replicas: 3, readyReplicas: 2 })).toBe(
    true,
  );
  expect(resourceEvents(s, controller).map((e: any) => e.reason)).toEqual([
    "Current event",
  ]);
});
