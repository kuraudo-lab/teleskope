import type { Resource, Snapshot } from "../runtime/types";
export const identity = (r: Resource) =>
  r.uid
    ? `uid:${r.uid}`
    : [
        r.kind || "",
        r.apiVersion || "",
        r.namespace || "",
        r.name ||
          r.instanceId ||
          r.field ||
          r.image ||
          r.arn ||
          JSON.stringify(r),
      ].join("/");
export const desired = (r: Resource) =>
  r.kind === "DaemonSet" ? r.desiredScheduled : r.replicas;
export const belowDesired = (r: Resource) =>
  typeof desired(r) === "number" &&
  typeof r.readyReplicas === "number" &&
  r.readyReplicas < desired(r);
export function ownedBy(child: Resource, owner: Resource) {
  return (
    child.namespace === owner.namespace &&
    (child.ownerReferences || []).some((o: Resource) =>
      o.uid && owner.uid
        ? o.uid === owner.uid
        : o.kind === owner.kind && o.name === owner.name,
    )
  );
}
export function workloadPods(snapshot: Snapshot, workload: Resource) {
  const k = snapshot.kubernetes || {};
  if (workload.kind === "Pod") return [workload];
  const children = (k.workloads || []).filter((r: Resource) =>
    ownedBy(r, workload),
  );
  const running = (k.runningContainers || []).filter(
    (c: Resource) =>
      c.workload &&
      (c.workload.uid && workload.uid
        ? c.workload.uid === workload.uid
        : c.workload.name === workload.name &&
          c.workload.namespace === workload.namespace &&
          c.workload.kind === workload.kind),
  );
  return (k.pods || []).filter(
    (p: Resource) =>
      ownedBy(p, workload) ||
      children.some((r: Resource) => ownedBy(p, r)) ||
      running.some(
        (c: Resource) => c.namespace === p.namespace && c.pod === p.name,
      ),
  );
}
export function resourceRecords(snapshot: Snapshot): Resource[] {
  const rows: Resource[] = [];
  function collect(value: any) {
    if (Array.isArray(value))
      value.forEach((item) => {
        if (item && typeof item === "object" && item.name && item.kind)
          rows.push(item);
      });
    else if (value && typeof value === "object")
      Object.values(value).forEach(collect);
  }
  collect(snapshot.kubernetes || {});
  return rows;
}
export const imageNames = (r: Resource) =>
  [
    ...new Set(
      [...(r.containers || []), ...(r.initContainers || [])]
        .map((c) => c.image)
        .filter(Boolean),
    ),
  ] as string[];
export function resourceEvents(snapshot: Snapshot, r: Resource) {
  return (snapshot.kubernetes?.events || []).filter((e: Resource) => {
    const ref = e.involvedObject || e.regarding || {};
    return ref.uid && r.uid
      ? ref.uid === r.uid
      : ref.name === r.name &&
          ref.namespace === r.namespace &&
          ref.kind === r.kind;
  });
}

/** Keep the image and tag readable in dense lists; full references remain in Config and tooltips. */
export const shortImage = (image: string) => image.split("/").at(-1) || image;
