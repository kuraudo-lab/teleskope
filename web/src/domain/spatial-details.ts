import { esc } from "./format.js";
import {
  nodeEvents,
  type SpatialInput,
  type SpatialNode,
} from "./spatial-model";
import { sourceLabel, sourceDetail } from "../runtime/source-status";
import type { Resource } from "../runtime/types";
export const value = (v: unknown): string =>
  v === undefined || v === null || v === ""
    ? "Not collected"
    : typeof v === "object"
      ? JSON.stringify(v)
      : String(v);
const e = (v: unknown) => esc(value(v));
export const rows = (items: [string, unknown][]) =>
  `<dl class="detail-grid">${items.map(([key, v]) => `<div><dt>${esc(key)}</dt><dd>${e(v)}</dd></div>`).join("")}</dl>`;
const section = (title: string, body: string, note = "") =>
  `<section class="section"><h3 class="detail-title">${esc(title)}<small>${esc(note)}</small></h3>${body}</section>`;
const empty = (text: string) => `<p class="small">${esc(text)}</p>`;
function tags(data: Resource | undefined) {
  return data && Object.keys(data).length
    ? `<div class="tag-list">${Object.entries(data)
        .map(([k, v]) => `<code>${esc(k)}=${e(v)}</code>`)
        .join("")}</div>`
    : empty("Not collected for this resource.");
}
export function relationshipCards(
  n: SpatialNode,
  nodes: SpatialNode[],
  edges: Resource[],
) {
  const byId = new Map(nodes.map((n) => [n.id, n]));
  return (
    edges
      .filter((edge) => edge.a === n.id || edge.b === n.id)
      .map((edge) => {
        const outgoing = edge.a === n.id,
          other = byId.get(outgoing ? edge.b : edge.a)!;
        return `<button type="button" class="relation" data-node="${esc(other.id)}">${esc(other.name)}<small>${outgoing ? "Outgoing" : "Incoming"} · ${e(edge.relation)} · ${e(edge.kind)}</small><span class="relation-meta"><small>${esc(other.kind)} · ${esc(other.ns || "Cluster scope")}</small><small>${esc(other.health)}</small></span></button>`;
      })
      .join("") || empty("No relationships recorded in this graph revision.")
  );
}
function metrics(n: SpatialNode) {
  const series: Resource[] = (n.graphNode.metrics || []).filter((m: Resource) =>
    Array.isArray(m.samples),
  );
  const cards = series
    .map((m) => {
      const samples = m.samples
        .filter(
          (s: Resource) =>
            typeof s.value === "number" && Number.isFinite(s.value),
        )
        .slice()
        .sort((a: Resource, b: Resource) =>
          String(a.at).localeCompare(String(b.at)),
        );
      const last = samples.at(-1);
      let chart = "";
      if (samples.length > 1) {
        const min = Math.min(...samples.map((s: Resource) => s.value)),
          max = Math.max(...samples.map((s: Resource) => s.value));
        const points = samples
          .map(
            (s: Resource, i: number) =>
              `${(i / (samples.length - 1)) * 120},${28 - ((s.value - min) / (max - min || 1)) * 23}`,
          )
          .join(" ");
        chart = `<svg viewBox="0 0 120 32" role="img" aria-label="${esc(m.label || m.key)} recorded samples"><polyline points="${points}" fill="none" stroke="#82e8cc" stroke-width="2"/></svg>`;
      }
      let amount = last?.value,
        unit = m.unit;
      if (typeof amount === "number" && unit === "bytes") {
        amount = Math.round((amount / 1048576) * 10) / 10;
        unit = "Mi";
      }
      return `<div class="metric-card"><span>${e(m.label || m.key)}</span><strong>${amount === undefined ? "—" : esc(String(Math.round(amount * 100) / 100))}<small> ${e(unit)}</small></strong>${chart}<span class="metric-note">${e(m.semantic)} · ${e(m.sampling)}</span><span class="metric-note">${e(m.provider)} · ${e(m.freshness)}</span><span class="metric-note">${e(last?.at)}</span></div>`;
    })
    .join("");
  return (
    (cards ? `<div class="metric-grid">${cards}</div>` : "") +
    (!series.some((m) => m.semantic === "usage")
      ? empty(
          "Actual CPU / memory usage is not collected. Requests and limits are configuration, not measured usage.",
        )
      : "")
  );
}
function summary(n: SpatialNode): [string, unknown][] {
  const r = n.detail;
  if (n.shape === "Pod")
    return [
      ["Phase", r.phase],
      ["Node", r.nodeName],
      ["Pod IP", r.podIp],
      ["Host IP", r.hostIp],
      ["Service account", r.serviceAccountName],
      ["Containers", r.containers?.length],
      [
        "Owner",
        r.ownerReferences
          ?.map((v: Resource) => `${v.kind}/${v.name}`)
          .join(", "),
      ],
    ];
  if (n.kind.toLowerCase() === "service")
    return [
      ["Type", r.type],
      ["Cluster IP", r.clusterIp],
      ["External IPs", r.externalIps],
      [
        "Ports",
        r.ports
          ?.map((p: Resource) => `${p.port} → ${p.targetPort} / ${p.protocol}`)
          .join(", "),
      ],
    ];
  if (n.graphNode.kind === "workload")
    return [
      ["Desired replicas", r.replicas ?? r.desiredScheduled],
      ["Ready replicas", r.readyReplicas],
      ["Available", r.availableReplicas],
      ["Updated", r.updatedReplicas],
      ["Strategy", r.strategy || r.updateStrategy],
      ["Schedule", r.schedule],
      ["Service account", r.serviceAccountName],
    ];
  return Object.entries(n.graphNode.metadata || {}).map(([k, v]) => [k, v]);
}
export function spatialDetails(
  n: SpatialNode,
  tab: string,
  input: SpatialInput,
  nodes: SpatialNode[],
  edges: Resource[],
) {
  const r = n.detail,
    g = n.graphNode;
  const evidence = (items: Resource[]) =>
    items.length
      ? items
          .map(
            (item) =>
              `<div class="source-note"><b>${e(item.basis)} · ${e(item.provider)}</b><p>${e(item.summary)}</p><small>Freshness: ${e(item.freshness)} · Confidence: ${e(item.confidence)}<br>${e(item.observedAt || item.windowEnd)}</small></div>`,
          )
          .join("")
      : empty("No object-level evidence timestamp was recorded.");
  if (tab === "overview") {
    const findings = (g.findingRefs || []).map(
      (ref: string) =>
        input.advisor?.capabilities?.find(
          (f: Resource) => `${f.ruleId}::${f.scope}` === ref,
        ) || {
          ruleId: ref,
          summary: "Referenced finding is unavailable in this report revision.",
        },
    );
    const findingsHTML = findings
      .map(
        (f: Resource) =>
          `<div class="finding"><b>${e(f.summary || f.title || f.ruleId)}</b><p>${e(f.message || f.reason || f.description)}</p><small>${e(f.ruleId)} · ${e(f.severity || f.status)}</small>${f.recommendation ? `<p>${e(f.recommendation)}</p>` : ""}</div>`,
      )
      .join("");
    return (
      findingsHTML +
      section("Resource metrics", metrics(n), "Recorded evidence") +
      section("Runtime summary", rows(summary(n))) +
      section(
        "Conditions",
        Array.isArray(r.conditions) && r.conditions.length
          ? rows(
              r.conditions.map((c: Resource) => [
                c.type,
                `${c.status} · ${c.reason || ""} ${c.message || ""}`,
              ]),
            )
          : empty("Conditions are not included in this inventory."),
      ) +
      section(
        "Relationships",
        relationshipCards(n, nodes, edges),
        "Select to traverse",
      )
    );
  }
  if (tab === "config") {
    let result = section(
      "Identity",
      rows([
        ["API version", g.apiVersion],
        ["Kind", n.kind],
        ["Namespace", n.ns || "Cluster scope"],
        ["UID", g.uid],
        ["Provider", g.scope?.provider],
        ["Cluster", g.scope?.cluster],
        ["Region", g.scope?.region],
      ]),
    );
    if (n.kind.toLowerCase() === "service")
      result +=
        section("Networking", rows(summary(n))) +
        section("Selector", tags(r.selector));
    const containers = [
      ...(r.containers || []),
      ...(r.initContainers || []).map((c: Resource) => ({ ...c, init: true })),
    ];
    result += containers
      .map((c: Resource) =>
        section(
          `${c.init ? "Init container" : "Container"} · ${c.name}`,
          rows([
            ["Image", c.image],
            ["State", c.state],
            ["Ready", c.ready],
            ["Restarts", c.restartCount],
            ["Started", c.startedAt],
            ["Readiness probe", c.readinessProbe],
            ["Liveness probe", c.livenessProbe],
            ["Volume mounts", c.volumeMounts],
          ]) +
            section(
              "Container resources",
              rows(Object.entries(c.resources || {})),
            ),
        ),
      )
      .join("");
    if (n.graphNode.kind === "workload" || n.shape === "Pod")
      result += section(
        "Scheduling & rollout",
        rows([
          ["Strategy", r.strategy || r.updateStrategy],
          ["Service account", r.serviceAccountName],
          ["Runtime class", r.runtimeClassName],
          ["Node", r.nodeName],
          ["Node selector", r.nodeSelector],
          ["Desired replicas", r.replicas ?? r.desiredScheduled],
          ["Owner references", r.ownerReferences],
        ]),
      );
    if (r.volumes?.length || r.volumeClaimTemplates?.length)
      result += section(
        "Volumes",
        rows([
          ["Volumes", r.volumes],
          ["Claim templates", r.volumeClaimTemplates],
        ]),
      );
    return (
      result +
      section("Labels", tags(r.labels)) +
      section("Annotations", tags(r.annotations)) +
      section("Graph metadata", rows(Object.entries(g.metadata || {})))
    );
  }
  if (tab === "events") {
    const events = nodeEvents(n, input.snapshot);
    return (
      section(
        "Resource events",
        events.length
          ? events
              .map(
                (event) =>
                  `<article class="event ${event.type === "Warning" ? "warning" : ""}"><b>${e(event.reason)}</b><time>${e(event.lastTimestamp || event.eventTime)} · ${e(event.type)} · count ${e(event.count)}</time><p>${e(event.message || event.note)}</p><p>Source: ${e(event.source?.component || event.reportingController)}</p></article>`,
              )
              .join("")
          : empty(
              "No resource-scoped Kubernetes events were collected for this object. This does not mean no events occurred.",
            ),
      ) +
      section(
        "Collection status",
        Object.entries(input.sources)
          .map(([provider, status]) =>
            rows([
              ["Provider", provider],
              ["Status", sourceLabel(status)],
              ["Collection", sourceDetail(status)],
            ]),
          )
          .join("") || empty("No source status available."),
      )
    );
  }
  const incident = edges.filter((edge) => edge.a === n.id || edge.b === n.id);
  return (
    section("One-hop neighbors", relationshipCards(n, nodes, edges)) +
    section("Object evidence", evidence(g.evidence || [])) +
    section(
      "Relationship evidence",
      incident
        .map(
          (edge) =>
            `<h4>${e(edge.relation)} · ${e(edge.kind)}</h4>${evidence(edge.evidence || [])}`,
        )
        .join("") || empty("No relationship evidence recorded."),
    ) +
    section(
      "Coverage",
      (input.graph?.coverage || [])
        .map((item) =>
          rows([
            ["Provider", item.provider],
            ["Capability", item.capability],
            ["Status", item.status],
            ["Reason", item.reason],
          ]),
        )
        .join("") || empty("Coverage is unavailable."),
    )
  );
}
