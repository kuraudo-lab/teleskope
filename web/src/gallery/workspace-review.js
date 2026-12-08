import { drawLightModel } from "../domain/spatial-light-art.js";
const $ = (s) => document.querySelector(s);
const titles = {
  inventory: "Inventory",
  advisor: "Advisor",
  watch: "Node watch",
  eks: "EKS overview",
};
const names = Object.keys(titles);
let current = names.includes(location.hash.slice(1))
  ? location.hash.slice(1)
  : "inventory";
let showInspector = true,
  showNotes = false,
  query = "",
  ns = "all",
  inventoryTab = "controllers",
  assessment = "all";
let chosenPod = null;
let chosenWorkload = "checkout-api",
  chosenFinding = "cni",
  chosenNode = "general-08",
  chosenScope = "cluster";
const workloads = [
  {
    name: "checkout-api",
    kind: "Deployment",
    ns: "checkout",
    ready: 3,
    total: 3,
    image: "checkout:v2.8.1",
    color: "#92d9bf",
  },
  {
    name: "checkout-worker",
    kind: "Deployment",
    ns: "checkout",
    ready: 1,
    total: 2,
    image: "worker:v1.6.0",
    color: "#92d9bf",
  },
  {
    name: "inventory",
    kind: "Deployment",
    ns: "checkout",
    ready: 2,
    total: 2,
    image: "inventory:v3.1.0",
    color: "#92d9bf",
  },
  {
    name: "payments",
    kind: "Deployment",
    ns: "checkout",
    ready: 2,
    total: 2,
    image: "payments:v2.2.4",
    color: "#92d9bf",
  },
  {
    name: "redis",
    kind: "StatefulSet",
    ns: "checkout",
    ready: 1,
    total: 1,
    image: "redis:7.4",
    color: "#92d9bf",
  },
  {
    name: "coredns",
    kind: "Deployment",
    ns: "kube-system",
    ready: 2,
    total: 2,
    image: "coredns:v1.11.4",
    color: "#92d9bf",
  },
  {
    name: "aws-node",
    kind: "DaemonSet",
    ns: "kube-system",
    ready: 11,
    total: 12,
    image: "vpc-cni:v1.19.0",
    color: "#92d9bf",
  },
  {
    name: "prometheus",
    kind: "Deployment",
    ns: "observability",
    ready: 1,
    total: 1,
    image: "prometheus:v3.0.0",
    color: "#92d9bf",
  },
];
const pods = workloads.flatMap((w) =>
  Array.from({ length: w.total }, (_, i) => ({
    ...w,
    name:
      w.kind === "StatefulSet"
        ? `${w.name}-${i}`
        : `${w.name}-7c86-${String(i + 1).padStart(2, "0")}`,
    parent: w.name,
    kind: "Pod",
    ready: Number(i < w.ready),
    total: 1,
  })),
);
const findings = [
  {
    id: "cni",
    title: "VPC CNI reports a health issue",
    scope: "vpc-cni",
    domain: "EKS lifecycle",
    state: "attention",
    basis: "AWS reported",
    coverage: "Complete",
    summary:
      "The managed add-on has a recorded IPAM health issue. Inspect the affected resources before changing configuration.",
    field: "health.issues[0].code",
    value: "InsufficientFreeAddresses",
    boundary:
      "This is an EKS health observation. It does not establish whether every Pod has lost connectivity.",
  },
  {
    id: "nodes",
    title: "General nodegroup is updating",
    scope: "general",
    domain: "EKS lifecycle",
    state: "attention",
    basis: "Observed",
    coverage: "Complete",
    summary:
      "The nodegroup is UPDATING. Two nodes use the previous template; one node on the target template is not yet Ready.",
    field: "nodegroup.status",
    value: "UPDATING",
    boundary:
      "An updating nodegroup is not proof of an outage. Node readiness and target alignment must be inspected separately.",
  },
  {
    id: "gateway",
    title: "Gateway implementation is unverified",
    scope: "cluster",
    domain: "Networking",
    state: "unknown",
    basis: "Missing evidence",
    coverage: "Partial",
    summary:
      "GatewayClass collection was incomplete. Controller support cannot be determined from this snapshot.",
    field: "coverage.GatewayClasses",
    value: "partial",
    boundary:
      "Missing collection does not imply the Gateway API or a controller is absent.",
  },
  {
    id: "rwx",
    title: "ReadWriteMany support is unknown",
    scope: "gp3",
    domain: "Storage",
    state: "unknown",
    basis: "Declared",
    coverage: "Complete",
    summary:
      "No bound ReadWriteMany volume was observed for this storage class.",
    field: "storageClass.provisioner",
    value: "ebs.csi.aws.com",
    boundary:
      "The snapshot alone does not verify every access mode supported by the provider.",
  },
  {
    id: "ingress",
    title: "Ingress class is configured",
    scope: "alb",
    domain: "Networking",
    state: "supported",
    basis: "Declared",
    coverage: "Complete",
    summary: "An IngressClass declares the AWS Load Balancer Controller.",
    field: "spec.controller",
    value: "ingress.k8s.aws/alb",
    boundary:
      "A declared class does not verify controller health or end-to-end routing.",
  },
  {
    id: "expand",
    title: "Volume expansion is declared",
    scope: "gp3",
    domain: "Storage",
    state: "supported",
    basis: "Declared",
    coverage: "Complete",
    summary: "The storage class enables volume expansion.",
    field: "allowVolumeExpansion",
    value: "true",
    boundary:
      "Successful online expansion still depends on the CSI driver, volume and filesystem.",
  },
];
const nodes = Array.from({ length: 12 }, (_, i) => ({
  name:
    i < 9
      ? `general-${String(i + 1).padStart(2, "0")}`
      : `system-${String(i - 8).padStart(2, "0")}`,
  group: i < 9 ? "general" : "system",
  az: ["eu-west-1a", "eu-west-1b", "eu-west-1c"][i % 3],
  state: i === 6 ? "old" : i === 7 ? "cordon" : i === 8 ? "joining" : "target",
  nonDS: [2, 2, 1, 1, 1, 1, 1, 2, 0, 1, 0, 0][i],
  ds: i === 8 ? 0 : 1,
  lt: i === 6 || i === 7 ? "v16" : "v17",
  instance: `i-0a17c9${String(i + 1).padStart(4, "0")}`,
}));
const stateNames = {
  target: "Ready · target",
  old: "Ready · previous",
  cordon: "Cordoned",
  joining: "Joining",
};
const colors = {
  target: "#8fceaf",
  old: "#96add0",
  cordon: "#d2b182",
  joining: "#82a4bc",
};
const tone = (s) =>
  s === "attention" ? "amber" : s === "unknown" ? "blue" : "";
const assessmentName = (s) =>
  ({
    attention: "Needs attention",
    unknown: "Unknown",
    supported: "Supported",
  })[s];
const model = (kind, color = "#9cdec7", family = "Workloads", extra = "") =>
  `<canvas width="88" height="72" data-model="${kind}" data-color="${color}" data-family="${family}" ${extra} aria-hidden="true"></canvas>`;
const badge = (name, cls = "") =>
  `<span class="badge ${cls}"><i></i>${name}</span>`;
const rows = (items) =>
  `<dl class="detail-grid">${items.map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join("")}</dl>`;
const section = (title, body, note = "") =>
  `<section class="detail-section"><h3>${title}<small>${note}</small></h3>${body}</section>`;
const stat = (label, value, note, cls = "") =>
  `<div class="stat"><div class="stat-label">${label}</div><div class="stat-value ${cls}">${value}</div><div class="stat-note">${note}</div></div>`;
const pageHead = (eyebrow, title, subtitle, action = "") =>
  `<div class="page-head"><div><div class="eyebrow">${eyebrow}</div><h1>${title}</h1><p>${subtitle}</p></div>${action}</div>`;
const footer = (
  left = "Snapshot · 08 Dec 2026, 03:00 UTC",
  right = "Read-only inventory",
) => `<div class="page-footer"><span>${left}</span><span>${right}</span></div>`;
const inspectHead = (kind, title, subtitle, status) =>
  `<div class="inspector-head"><button class="close" data-close aria-label="Close inspector">×</button><div class="eyebrow">${kind}</div><h2>${title}</h2><p>${subtitle}</p><div class="status-row">${status}</div></div>`;
const inspectTabs = (labels) =>
  `<div class="inspector-tabs">${labels.map((s, i) => `<span class="${i === 0 ? "active" : ""}">${s}</span>`).join("")}</div>`;
const relation = (
  kind,
  name,
  detail,
  color = "#92d9bf",
  family = "Workloads",
) =>
  `<div class="relation-row">${model(kind, color, family)}<div><b>${name}</b><small>${detail}</small></div><span>›</span></div>`;
const item = (label, count = "", active = false, color = "", page = "") =>
  `<${page ? "button" : "div"} class="nav-item ${active ? "active" : ""}" ${page ? `data-page="${page}"` : ""}><i ${color ? `style="--c:${color}"` : ""}></i>${label}<small>${count}</small></${page ? "button" : "div"}>`;
function navigation() {
  const top = `<div><div class="nav-caption">WORKSPACE <small>demo-eks</small></div><div class="nav-list">${item("Cluster overview", "", current === "eks", "#9cdec7", "eks")}${item("Resources", "", current === "inventory", "#9cdec7", "inventory")}${item("Capabilities", "6", current === "advisor", "#aabbd9", "advisor")}${item("Node watch", "12", current === "watch", "#91c4d3", "watch")}</div></div>`;
  const content =
    current === "inventory"
      ? `<div><div class="nav-caption">KUBERNETES</div><div class="nav-list">${item("Workloads", "8", true, "#92d9bf")}${item("Pods", "25", false, "#92d9bf")}${item("Nodes", "12", false, "#83c8df")}${item("Network", "", false, "#9dbce9")}${item("Storage", "", false, "#b7a5df")}${item("Security & identity")}${item("Policies")}${item("Images")}${item("Custom resources")}</div></div><div><div class="nav-caption">NAMESPACES <small>3</small></div><div class="nav-list">${item("All namespaces", "", true)}${item("checkout", "5")}${item("kube-system", "2")}${item("observability", "1")}</div></div>`
      : current === "advisor"
        ? `<div><div class="nav-caption">DOMAINS</div><div class="nav-list">${item("All domains", "6", true)}${item("EKS lifecycle", "2", false, "#d1b17c")}${item("Networking", "2", false, "#9dbce9")}${item("Storage", "2", false, "#b7a5df")}${item("Platform APIs", "0")}</div></div><div><div class="nav-caption">EVIDENCE</div><div class="nav-feature">Assessment and coverage<br>are separate signals.</div><div class="nav-list">${item("Complete coverage", "5")}${item("Collection gaps", "1", false, "#d1b17c")}</div></div>`
        : current === "watch"
          ? `<div><div class="nav-caption">NODE GROUPS <small>2</small></div><div class="nav-list">${item("All node groups", "12", true)}${item("general", "9", false, "#9cdec7")}${item("system", "3", false, "#93adce")}</div></div><div><div class="nav-caption">AVAILABILITY ZONES</div><div class="nav-list">${item("eu-west-1a", "4")}${item("eu-west-1b", "4")}${item("eu-west-1c", "4")}</div></div><div class="nav-feature">Observe replacement.<br>Compare target and actual.<br>No cluster mutations.</div>`
          : `<div><div class="nav-caption">EKS</div><div class="nav-list">${item("Overview", "", true)}${item("Compute", "12")}${item("Network", "3 AZs")}${item("Security & identity")}${item("Managed add-ons", "3")}${item("Upgrade insights")}</div></div><div><div class="nav-caption">CONNECTED VIEWS</div><div class="nav-list">${item("Node watch", "›", false, "#91c4d3", "watch")}${item("Advisor", "2", false, "#d1b17c", "advisor")}${item("Kubernetes inventory", "›", false, "#9cdec7", "inventory")}</div></div>`;
  return (
    top +
    content +
    `<div class="nav-footer"><span class="info-marker">●</span> Snapshot available<p>Kubernetes + AWS evidence<br>Recorded · 03:00 UTC</p></div>`
  );
}
function inventory() {
  const data = (inventoryTab === "controllers" ? workloads : pods).filter(
    (w) =>
      (ns === "all" || w.ns === ns) &&
      `${w.name} ${w.kind} ${w.image}`
        .toLowerCase()
        .includes(query.toLowerCase()),
  );
  return (
    pageHead(
      "INVENTORY / KUBERNETES",
      "Workloads",
      "Browse controllers, follow Pods, inspect declared configuration.",
      `<button class="head-action" data-intent="Open in Explore">◇ Open in Explore</button>`,
    ) +
    `<div class="stats">${stat("Controllers", "8", "6 Deployments · 1 StatefulSet · 1 DaemonSet")}${stat("Ready Pods", "23 <small>/ 25</small>", "2 Pods pending", "mint")}${stat("Need attention", "2", "Controllers below desired replicas", "amber")}${stat("Namespaces", "3", "Across the current inventory")}</div>` +
    `<div class="section-tools"><div class="tabs"><button data-inventory-tab="controllers" class="${inventoryTab === "controllers" ? "active" : ""}">Controllers <small>8</small></button><button data-inventory-tab="pods" class="${inventoryTab === "pods" ? "active" : ""}">Pods <small>25</small></button></div><div class="tools"><input id="filter-query" type="search" placeholder="Find a workload…" aria-label="Find a workload"><select id="namespace-filter" aria-label="Namespace"><option value="all">All namespaces</option><option>checkout</option><option>kube-system</option><option>observability</option></select></div></div>` +
    `<div class="inventory-scroll"><table class="inventory-table"><thead><tr><th>NAME</th><th>KIND</th><th>NAMESPACE</th><th>${inventoryTab === "pods" ? "STATUS" : "READY / DESIRED"}</th><th>IMAGE</th></tr></thead><tbody>${data.map((w) => `<tr class="${(w.kind === "Pod" ? w.name === chosenPod : !chosenPod && w.name === chosenWorkload) && showInspector ? "selected" : ""}"><td><button class="resource-name" ${w.kind === "Pod" ? `data-pod="${w.name}"` : `data-workload="${w.name}"`} title="${w.name}">${model(w.kind)}<span>${w.name}</span></button></td><td>${w.kind}</td><td><span class="namespace">${w.ns}</span></td><td><span class="replica ${w.ready < w.total ? "warn" : ""}"><i></i>${w.kind === "Pod" ? (w.ready ? "Ready" : "Pending") : `${w.ready} / ${w.total}`}</span></td><td class="mono" title="${w.image}">${w.image}</td></tr>`).join("")}</tbody></table>${!data.length ? `<div class="empty">No matching resources. Try another name or namespace.</div>` : ""}</div><div class="table-foot"><span>${data.length} ${inventoryTab} · names and images are searchable</span><span>Configuration values · no usage metrics</span></div>` +
    `<div class="split-row"><section class="box"><div class="box-head"><h2>Pods of ${chosenWorkload}</h2><small>Ownership chain</small></div><div class="box-body">${pods
      .filter((p) => p.parent === chosenWorkload)
      .slice(0, 3)
      .map(
        (p, i) =>
          `<div class="pod-line"><i class="pod-shape"></i><span>${p.name}</span><small>${p.ready ? "Ready" : "Pending"}</small></div>`,
      )
      .join(
        "",
      )}<p class="fineprint">${workloads.find((w) => w.name === chosenWorkload).kind === "Deployment" ? "Deployment → ReplicaSet → Pod" : `${workloads.find((w) => w.name === chosenWorkload).kind} → Pod`} · showing ${Math.min(3, pods.filter((p) => p.parent === chosenWorkload).length)} of ${pods.filter((p) => p.parent === chosenWorkload).length} Pods</p></div></section><section class="box"><div class="box-head"><h2>Declared resources</h2><small>Per Pod</small></div><div class="box-body"><div class="config-values"><div><label>CPU request</label><b>100 <small>mCPU</small></b></div><div><label>Memory limit</label><b>256 <small>MiB</small></b></div></div><p class="fineprint">Requests and limits describe configuration.<br>Actual CPU / memory usage is unavailable.</p></div></section></div>` +
    footer()
  );
}
function inventoryInspector() {
  const parent = workloads.find((w) => w.name === chosenWorkload);
  const w = chosenPod ? pods.find((p) => p.name === chosenPod) : parent;
  const pod = w.kind === "Pod";
  const ownerKind = parent.kind === "Deployment" ? "ReplicaSet" : parent.kind;
  const ownerName =
    parent.kind === "Deployment" ? `${parent.name}-7c86` : parent.name;
  const related = pod
    ? relation(ownerKind, ownerName, `${ownerKind} · owner reference`)
    : w.kind === "Deployment"
      ? relation(
          "ReplicaSet",
          `${w.name}-7c86`,
          "ReplicaSet · owned by controller",
        )
      : relation(
          "Pod",
          `${w.total} owned Pods`,
          `${w.kind} → Pod · direct ownership`,
        );
  return (
    inspectHead(
      w.kind,
      w.name,
      `${w.ns} / ${pod ? "v1" : "apps/v1"}`,
      badge(
        pod ? (w.ready ? "Ready" : "Pending") : `${w.ready} / ${w.total} ready`,
        w.ready < w.total ? "amber" : "",
      ) + `<span class="muted" style="font-size:9px">Recorded</span>`,
    ) +
    inspectTabs(["Overview", "Config", "Events", "Relations"]) +
    `<div class="inspector-content">` +
    section(
      "Relationships",
      relation(
        "Service",
        parent.name,
        "Service · selector match",
        "#9dbce9",
        "Network",
      ) +
        related +
        relation(
          "ConfigMap",
          `${parent.name}-config`,
          "ConfigMap · template reference",
          "#b7a5df",
          "Configuration",
        ),
      "Declared / resolved",
    ) +
    section(
      "Runtime summary",
      rows(
        pod
          ? [
              ["Phase", w.ready ? "Running" : "Pending"],
              ["Ready condition", w.ready ? "True" : "False"],
              ["Image", w.image],
              ["Controller", parent.name],
            ]
          : [
              ["Desired / ready", `${w.total} / ${w.ready}`],
              ["Strategy", "RollingUpdate"],
              ["Image", w.image],
              ["Service account", w.name],
            ],
      ),
    ) +
    section(
      "Resource configuration",
      `<div class="config-values"><div><label>CPU request</label><b>100 <small>mCPU</small></b></div><div><label>Memory limit</label><b>256 <small>MiB</small></b></div></div><p class="fineprint">Declared per Pod · usage unavailable</p>`,
    ) +
    section(
      "Evidence",
      `<p class="fineprint">Snapshot · Kubernetes API<br>Ownership and selectors describe configured relationships, not observed traffic.</p>`,
    ) +
    `</div><div class="inspector-foot">› Inspect raw resource</div>`
  );
}
function advisor() {
  const list = findings.filter(
    (f) =>
      (assessment === "all" || f.state === assessment) &&
      `${f.title} ${f.scope} ${f.domain}`
        .toLowerCase()
        .includes(query.toLowerCase()),
  );
  return (
    pageHead(
      "ADVISOR / CLUSTER CAPABILITIES",
      "Capabilities",
      "Prioritize what needs attention. Keep unknowns and coverage visible.",
      `<button class="subtle-button" data-intent="View assessment rules">Rule-based assessment ⓘ</button>`,
    ) +
    `<div class="stats">${stat("Needs attention", "2", "Observed issues to inspect", "amber")}${stat("Unknown", "2", "Evidence is insufficient")}${stat("Supported", "2", "Capability evidence found", "mint")}${stat("Collection gap", "1", "May overlap with assessments")}</div>` +
    `<div class="section-tools"><div class="tabs">${[
      ["all", "All", 6],
      ["attention", "Attention", 2],
      ["unknown", "Unknown", 2],
      ["supported", "Supported", 2],
    ]
      .map(
        ([id, name, count]) =>
          `<button data-assessment="${id}" class="${assessment === id ? "active" : ""}">${name}<small>${count}</small></button>`,
      )
      .join(
        "",
      )}</div><div class="tools"><input id="filter-query" type="search" placeholder="Search assessments…" aria-label="Search assessments"></div></div><div class="finding-list">${list.map((f) => `<button class="finding ${chosenFinding === f.id && showInspector ? "selected" : ""}" data-finding="${f.id}" aria-pressed="${chosenFinding === f.id && showInspector}"><span class="finding-icon ${f.state === "unknown" ? "blue" : f.state === "supported" ? "mint" : ""}">${f.state === "attention" ? "!" : f.state === "unknown" ? "?" : "✓"}</span><div class="finding-main"><div class="finding-title"><strong>${f.title}</strong>${badge(assessmentName(f.state), tone(f.state))}</div><p>${f.summary}</p><div class="finding-meta"><span class="tag">${f.scope}</span><span>${f.domain}</span><span>${f.basis}</span>${f.coverage === "Partial" ? `<span style="color:var(--amber)">Partial coverage</span>` : ""}</div></div><small>Inspect ›</small></button>`).join("") || `<div class="empty">No assessments match this filter.</div>`}</div><div class="assessment-note"><span>ⓘ</span><span><b>Unknown is not unsupported.</b> Missing evidence does not prove a capability is absent.</span></div>` +
    footer("Rules v1 · 6 assessments in this example", "Rule-based assessments")
  );
}
function advisorInspector() {
  const f = findings.find((f) => f.id === chosenFinding);
  return (
    inspectHead(
      "CAPABILITY ASSESSMENT",
      f.scope,
      `${f.domain} / recorded evidence`,
      badge(assessmentName(f.state), tone(f.state)),
    ) +
    inspectTabs(["Assessment", "Evidence"]) +
    `<div class="inspector-content">` +
    section(
      "What was observed",
      `<p style="font-size:11px;color:#afc4d0;line-height:1.8">${f.summary}</p>`,
    ) +
    section(
      "Assessment context",
      `<div class="risk-split"><div><label>Basis</label><b>${f.basis}</b></div><div><label>Coverage</label><b>${f.coverage}</b></div></div>`,
    ) +
    section(
      "Field evidence",
      `<div class="evidence-block"><code>${f.field}</code><br>${f.value}<br><small class="muted">08 Dec · 03:00 UTC</small></div>`,
      "1 source",
    ) +
    section(
      "Interpretation boundary",
      `<div class="notice blue">${f.boundary}</div>`,
    ) +
    section(
      "Continue inspection",
      `<button class="subtle-button" data-page="${f.id === "nodes" ? "watch" : "eks"}">${f.id === "nodes" ? "Open Node watch" : "Open EKS overview"} ›</button>`,
    ) +
    `</div><div class="inspector-foot">Deterministic assessment · snapshot evidence</div>`
  );
}
function watch() {
  const list = nodes.filter((n) =>
    `${n.name} ${n.group} ${n.az}`.includes(query.toLowerCase()),
  );
  return (
    pageHead(
      "EKS / UPGRADES / NODE WATCH",
      "Node watch",
      "Compare actual instances with the target template. Keep readiness separate.",
      `<button class="subtle-button" data-intent="Recorded snapshot">◷ Recorded</button>`,
    ) +
    `<div class="stats five">${stat("Ready on target", "9 <small>/ 12</small>", "12 verifiable instances", "mint")}${stat("Ready nodes", "11 <small>/ 12</small>", "Includes 1 cordoned")}${stat("Cordoned", "1", "Scheduling disabled", "amber")}${stat("non-DS / DS Pods", "12 <small>/ 11</small>", "Bound, non-terminal")}${stat("Pending / terminating", "2 <small>/ 1</small>", "Cluster-wide snapshot")}</div><div class="watch-status"><div><strong>general · target launch template v17</strong><p>6 / 9 ready on target · 1 previous · 1 cordoned · 1 joining</p></div><div class="alignment"><div><span>Ready on target · cluster</span><span>9 / 12</span></div><div class="progress"><i></i></div></div></div><div class="section-tools"><h2>Node map</h2><div class="tools"><input id="filter-query" type="search" placeholder="Find node / group / AZ…" aria-label="Find node"></div></div><section class="box"><div class="node-legend">${Object.entries(
      stateNames,
    )
      .map(([k, v]) => `<span><i style="--c:${colors[k]}"></i>${v}</span>`)
      .join("")}<span>non-DS / DS Pod counts</span></div>${["general", "system"]
      .map((group) => {
        const filtered = list.filter((n) => n.group === group);
        return filtered.length
          ? `<div class="node-group"><div class="group-title"><b>${group}<small>${filtered.length} nodes · 3 availability zones</small></b><span class="group-target">lt-demo-${group} / v17</span></div><div class="node-grid">${filtered.map((n) => `<button class="node-tile ${n.state} ${chosenNode === n.name && showInspector ? "selected" : ""}" data-node="${n.name}" aria-pressed="${chosenNode === n.name && showInspector}">${model("Node", colors[n.state], "Compute")}<b>${n.name}</b><span class="counts">${n.nonDS} <small>/ ${n.ds} Pods</small></span><small>${n.lt} · ${n.az.slice(-2)} · ${n.state === "target" ? "target" : n.state}</small></button>`).join("")}</div></div>`
          : "";
      })
      .join(
        "",
      )}${!list.length ? `<div class="empty">No matching nodes.</div>` : ""}</section><section class="box watch-lower"><div class="box-head"><h2>Recent scaling activity</h2><small>AWS-reported events</small></div><div class="box-body"><div class="activity-line"><time>02:58:42</time><div><strong>Instance launched · general-09</strong><small>ASG general · target template v17</small></div><span>Successful</span></div><div class="activity-line"><time>02:56:10</time><div><strong>Instance termination requested</strong><small>ASG general · previous instance i-0a17c90000</small></div><span>In progress</span></div></div></section>` +
    footer(
      "Target alignment is not upgrade completion",
      "Read-only · no drain or upgrade actions",
    )
  );
}
function watchInspector() {
  const n = nodes.find((n) => n.name === chosenNode);
  return (
    inspectHead(
      "KUBERNETES NODE",
      n.name,
      `${n.az} / ${n.group}`,
      badge(
        stateNames[n.state],
        n.state === "cordon" ? "amber" : n.state === "target" ? "" : "blue",
      ),
    ) +
    inspectTabs(["Node", "Bound Pods", "Evidence"]) +
    `<div class="inspector-content">` +
    section(
      "Target comparison",
      `<div class="risk-split"><div><label>Actual instance</label><b>${n.lt}</b></div><div><label>ASG target</label><b>v17</b></div></div><p class="fineprint">${n.lt === "v17" ? "Matches the observed target template." : "Differs from the observed target template."}</p>`,
    ) +
    section(
      "Runtime state",
      rows([
        ["Kubernetes readiness", n.state === "joining" ? "False" : "True"],
        ["Scheduling", n.state === "cordon" ? "Cordoned" : "Uncordoned"],
        ["non-DS / DS Pods", `${n.nonDS} / ${n.ds}`],
        ["Terminating Pods", n.state === "cordon" ? "1" : "0"],
        ["Kubelet", n.lt === "v17" ? "v1.32.1" : "v1.31.5"],
      ]),
    ) +
    section(
      "Instance identity",
      rows([
        ["Instance ID", n.instance],
        ["Type", "m6i.large"],
        ["AMI", n.lt === "v17" ? "ami-demo-new" : "ami-demo-previous"],
        ["ASG lifecycle", "InService"],
        ["Node group", n.group],
      ]),
    ) +
    section(
      "Observation boundary",
      `<div class="notice ${n.state === "cordon" ? "" : "blue"}">${n.state === "cordon" ? "2 non-DaemonSet Pods remain on this node. Cordon alone does not indicate that draining has started or completed." : "Readiness and matching the target template do not guarantee schedulability. Check taints, resources and Pod constraints."}</div>`,
    ) +
    `</div><div class="inspector-foot">Kubernetes + EC2 + ASG · snapshot evidence</div>`
  );
}
function eks() {
  return (
    pageHead(
      "AWS / ELASTIC KUBERNETES SERVICE",
      "Cluster overview",
      "Connect control plane, compute and collection coverage.",
      `<button class="head-action" data-page="watch">Open Node watch ›</button>`,
    ) +
    `<div class="stats">${stat("Kubernetes version", "1.32", "Control plane · EKS platform eks.12")}${stat("Managed nodegroups", "2", "12 observed nodes")}${stat("Availability zones", "3", "Private worker subnets")}${stat("Needs attention", "2", "Advisor assessments", "amber")}</div><section class="box map-box"><div class="box-head"><h2>Cluster structure</h2><small>Scope and configuration · not traffic</small></div><div class="cluster-map"><svg viewBox="0 0 800 290" preserveAspectRatio="none" aria-hidden="true"><g fill="none" stroke="#3e635e" stroke-width="1"><path d="M400 69V118H200V169M400 118H600V169"/><path d="M200 203V237H600V203" stroke="#304956" stroke-dasharray="3 5"/></g><g fill="#729f8c"><circle cx="400" cy="118" r="2"/><circle cx="200" cy="118" r="2"/><circle cx="600" cy="118" r="2"/></g></svg><span class="map-label" style="left:5%;top:19px">VPC · vpc-demo-eks</span><button class="map-object ${chosenScope === "cluster" ? "active" : ""}" style="left:50%;top:23%" data-scope="cluster">${model("Cluster", "#9cdec7", "Compute")}<span><b>demo-eks</b><small>Control plane · ACTIVE</small></span></button><span class="map-label" style="left:39%;top:40%">MANAGED COMPUTE</span><button class="map-object ${chosenScope === "general" ? "active" : ""}" style="left:25%;top:63%" data-scope="general">${model("Nodegroup", "#9cdec7", "Compute")}<span><b>general</b><small>9 nodes · 6 ready on target</small></span></button><button class="map-object ${chosenScope === "system" ? "active" : ""}" style="left:75%;top:63%" data-scope="system">${model("Nodegroup", "#9dbce9", "Compute")}<span><b>system</b><small>3 nodes · 3 ready on target</small></span></button><div class="az-row"><span>eu-west-1a</span><span>eu-west-1b</span><span>eu-west-1c</span></div></div><div class="diagram-caption">Select a cluster or nodegroup to inspect its recorded configuration.</div></section><div class="eks-grid"><section class="box"><div class="box-head"><h2>Managed add-ons</h2><small>3 recorded</small></div><div class="box-body">${[
      ["vpc-cni", "v1.19.0", "Health issue", "amber"],
      ["coredns", "v1.11.4", "Active", ""],
      ["kube-proxy", "v1.32.0", "Active", ""],
    ]
      .map(
        ([name, version, status, cls]) =>
          `<div class="addon-row">${model("DaemonSet", name === "vpc-cni" ? "#d3b082" : "#9dbce9", "Workloads")}<div><b>${name}</b><small>${version}</small></div>${badge(status, cls)}</div>`,
      )
      .join(
        "",
      )}</div></section><section class="box"><div class="box-head"><h2>Collection coverage</h2><small>Source state</small></div><div class="box-body"><div class="coverage-row"><i class="coverage-dot"></i><span>Core Kubernetes resources</span><span>Complete</span></div><div class="coverage-row"><i class="coverage-dot"></i><span>EKS / EC2 / Auto Scaling</span><span>Complete</span></div><div class="coverage-row partial"><i class="coverage-dot"></i><span>GatewayClasses</span><span>Partial</span></div><p class="fineprint" style="margin-top:10px">Coverage describes collection, not cluster health.<br>Last snapshot: 08 Dec · 03:00 UTC</p></div></section></div><div class="cluster-inline-note"><span>2 assessments need inspection · 2 capabilities remain unknown</span><button data-page="advisor">Review in Advisor ›</button></div>` +
    footer()
  );
}
function eksInspector() {
  const cluster = chosenScope === "cluster",
    general = chosenScope === "general";
  return (
    inspectHead(
      cluster ? "EKS CLUSTER" : "MANAGED NODEGROUP",
      cluster ? "demo-eks" : chosenScope,
      `AWS / eu-west-1`,
      badge(
        cluster ? "ACTIVE" : general ? "UPDATING" : "ACTIVE",
        general ? "amber" : "",
      ),
    ) +
    inspectTabs(["Overview", "Network", "Identity"]) +
    `<div class="inspector-content">` +
    section(
      cluster ? "Control plane" : "Compute configuration",
      rows(
        cluster
          ? [
              ["Kubernetes version", "1.32"],
              ["Platform version", "eks.12"],
              ["Endpoint access", "Private + public"],
              ["Authentication", "API_AND_CONFIG_MAP"],
              ["Secrets encryption", "KMS configured"],
            ]
          : [
              ["Desired / observed", general ? "9 / 9" : "3 / 3"],
              ["Capacity", "ON_DEMAND"],
              ["Instance types", "m6i.large"],
              ["Target template", "v17"],
              ["Ready on target", general ? "6 / 9" : "3 / 3"],
            ],
      ),
    ) +
    section(
      "Network scope",
      rows([
        ["VPC", "vpc-demo-eks"],
        ["Worker subnets", "3 private"],
        ["Availability zones", "eu-west-1a / 1b / 1c"],
        ["IP family", "IPv4"],
      ]),
    ) +
    section(
      "Connected resources",
      relation(
        cluster ? "Nodegroup" : "Cluster",
        cluster ? "general + system" : "demo-eks",
        cluster ? "2 managed nodegroups" : "EKS cluster · parent scope",
        "#90c6d8",
        "Compute",
      ) +
        relation(
          "ServiceAccount",
          "Pod Identity",
          "2 recorded associations",
          "#b7a5df",
          "Identity",
        ),
    ) +
    section(
      "Evidence",
      `<p class="fineprint">AWS API · recorded snapshot<br>ACTIVE describes the control-plane state. It is not an overall workload-health verdict.</p>`,
    ) +
    `</div><div class="inspector-foot">› Inspect AWS resource configuration</div>`
  );
}
const notes = {
  inventory: [
    "01 · Inventory / 浏览与定位",
    "<strong>以资源列表为主。</strong> 搜索、类型、namespace 收到同一操作带，去掉重复的 Workload lookup 卡片。",
    "<strong>选中后保留上下文。</strong> 列表不跳页，右侧沿用 Explore 的关联优先详情；下方展示所属 Pods 与声明配置。",
    "<strong>可复用骨架。</strong> Nodes、Network、Storage、Security、Images 和 CRDs 沿用相同列表／详情结构，各自保留专业字段。",
  ],
  advisor: [
    "02 · Advisor / 从结论回到证据",
    "<strong>三个评估状态并列。</strong> Needs attention、Unknown、Supported 不压成单一健康分。Coverage 独立呈现，避免重复计数误读。",
    "<strong>列表负责判断，侧栏负责解释。</strong> 固定信息顺序：观察结果 → 证据字段 → 解释边界 → 相关视图。",
    "<strong>保留现有能力。</strong> 按状态和关键词筛选；Networking、Storage、EKS lifecycle、Platform APIs 继续作为领域入口。",
  ],
  watch: [
    "03 · Node watch / 看清替换过程",
    "<strong>用紧凑节点阵列替代大蜂窝。</strong> 每个节点只保留名称、Pod 计数、模板版本与 AZ；实例身份移入详情。",
    "<strong>状态分开表达。</strong> Kubernetes Ready、cordon、目标模板匹配、AWS 生命周期彼此独立。9/12 表示 Ready 且匹配目标模板的节点数，不代表升级完成率。",
    "<strong>只展示观测事实。</strong> ASG 活动与当前状态分区；不把 cordon 推断成 drain，不提供未经支持的升级操作。",
  ],
  eks: [
    "04 · EKS / 集群概览与入口",
    "<strong>结构图替代字段堆叠。</strong> 先看 control plane → nodegroups → AZ 的配置关系，再进入网络、身份和插件细节。",
    "<strong>异常与覆盖并列。</strong> Add-on 状态、Advisor 提示和采集覆盖各自呈现，不用一个绿色 ACTIVE 代表整个集群健康。",
    "<strong>连接其余工作区。</strong> Node watch、Advisor、Inventory 保持显式入口。结构线表达配置范围，不暗示流量。",
  ],
};
function paint() {
  document.querySelectorAll("canvas[data-model]").forEach((canvas) => {
    const r = canvas.getBoundingClientRect(),
      dpr = Math.min(devicePixelRatio || 1, 2);
    canvas.width = Math.max(1, r.width * dpr);
    canvas.height = Math.max(1, r.height * dpr);
    const ctx = canvas.getContext("2d");
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const scale = Math.min(r.width / 48, r.height / 35);
    const camera = { angle: -0.45, tilt: 0.88, zoom: scale };
    const project = (x, y, z) => ({
      x:
        r.width / 2 +
        (x * Math.cos(camera.angle) - z * Math.sin(camera.angle)) * scale,
      y:
        r.height / 2 +
        3 +
        (x * Math.sin(camera.angle) + z * Math.cos(camera.angle)) *
          Math.sin(camera.tilt) *
          scale -
        y * Math.cos(camera.tilt) * scale,
      depth: x * Math.sin(camera.angle) + z * Math.cos(camera.angle),
    });
    drawLightModel(ctx, project, camera, {
      kind: canvas.dataset.model,
      color: canvas.dataset.color,
      family: canvas.dataset.family,
    });
  });
}
function render() {
  document.title = `Teleskope · ${titles[current]} design review`;
  $("#review-page").textContent =
    `${String(names.indexOf(current) + 1).padStart(2, "0")} / 04`;
  document.querySelectorAll(".app-header nav [data-page]").forEach((b) => {
    b.classList.toggle("active", b.dataset.page === current);
    b.setAttribute(
      "aria-current",
      b.dataset.page === current ? "page" : "false",
    );
  });
  $("#navigator").innerHTML = navigation();
  $("#main").className = `${current}-main`;
  $("#main").innerHTML = { inventory, advisor, watch, eks }[current]();
  $("#inspector").hidden = !showInspector;
  $("#inspector").innerHTML = {
    inventory: inventoryInspector,
    advisor: advisorInspector,
    watch: watchInspector,
    eks: eksInspector,
  }[current]();
  $("#toggle-inspector").setAttribute("aria-pressed", showInspector);
  $("#toggle-inspector").textContent = showInspector ? "选中状态" : "总览状态";
  $("#toggle-notes").setAttribute("aria-pressed", showNotes);
  $("#design-notes").hidden = !showNotes;
  const [heading, ...body] = notes[current];
  $("#design-notes").innerHTML =
    `<button class="close" id="close-notes" aria-label="Close design notes">×</button><h3>${heading}</h3>${body.map((p) => `<p>${p}</p>`).join("")}`;
  if ($("#filter-query")) $("#filter-query").value = query;
  if ($("#namespace-filter")) $("#namespace-filter").value = ns;
  requestAnimationFrame(paint);
}
function switchPage(page) {
  if (!names.includes(page)) return;
  current = page;
  query = "";
  ns = "all";
  showInspector = true;
  location.hash = page;
  render();
  window.scrollTo({ top: 0, behavior: "instant" });
}
let toastTimer;
document.addEventListener("click", (e) => {
  const b = e.target.closest("button");
  if (!b) return;
  if (b.dataset.page) {
    switchPage(b.dataset.page);
    return;
  }
  if (b.dataset.pod) {
    chosenPod = b.dataset.pod;
    chosenWorkload = pods.find((p) => p.name === chosenPod).parent;
    showInspector = true;
  } else if (b.dataset.workload) {
    chosenWorkload = b.dataset.workload;
    chosenPod = null;
    showInspector = true;
  } else if (b.dataset.finding) {
    chosenFinding = b.dataset.finding;
    showInspector = true;
  } else if (b.dataset.node) {
    chosenNode = b.dataset.node;
    showInspector = true;
  } else if (b.dataset.scope) {
    chosenScope = b.dataset.scope;
    showInspector = true;
  } else if (b.dataset.inventoryTab) {
    inventoryTab = b.dataset.inventoryTab;
    chosenPod =
      inventoryTab === "pods"
        ? pods.find((p) => p.parent === chosenWorkload).name
        : null;
    query = "";
  } else if (b.dataset.assessment) {
    assessment = b.dataset.assessment;
  } else if (b.hasAttribute("data-close")) {
    showInspector = false;
  } else if (b.id === "toggle-inspector") {
    showInspector = !showInspector;
  } else if (b.id === "toggle-notes" || b.id === "close-notes") {
    showNotes = !showNotes;
  } else if (b.dataset.intent) {
    clearTimeout(toastTimer);
    $("#review-toast").hidden = false;
    $("#review-toast").textContent = {
      "Open in Explore": "设计入口：在 Explore 中定位当前选中的同一资源。",
      "View assessment rules":
        "此页沿用现有确定性规则评估；mock 不生成新的诊断结论。",
      "Recorded snapshot": "示例为固定快照；当前没有实时采集连接。",
    }[b.dataset.intent];
    toastTimer = setTimeout(() => ($("#review-toast").hidden = true), 3500);
    return;
  } else return;
  render();
});
document.addEventListener("input", (e) => {
  if (e.target.id !== "filter-query") return;
  query = e.target.value;
  const start = e.target.selectionStart;
  render();
  const input = $("#filter-query");
  input.focus();
  input.setSelectionRange(start, start);
});
document.addEventListener("change", (e) => {
  if (e.target.id === "namespace-filter") {
    ns = e.target.value;
    render();
  }
});
window.addEventListener("hashchange", () => {
  const next = location.hash.slice(1);
  if (names.includes(next) && next !== current) {
    current = next;
    query = "";
    ns = "all";
    render();
  }
});
window.addEventListener("resize", paint);
render();
