<script setup lang="ts">
import { computed, ref, watch, onMounted, onUnmounted } from "vue";
import type { Resource, Snapshot } from "../runtime/types";
import {
  collectionStatus,
  displayTime,
  nodeStates,
  nodeWatch,
  type WatchNode,
} from "../domain/node-watch";
import { sourceLabel, sourceDetail } from "../runtime/source-status";
import LightModel from "./workspace/LightModel.vue";
import StatsStrip from "./workspace/StatsStrip.vue";
import InspectorPane from "./workspace/InspectorPane.vue";
import DetailFields from "./workspace/DetailFields.vue";
const props = defineProps<{
  nodegroup?: string;
  snapshot: Snapshot;
  sources: Record<string, Resource>;
  mode: string;
  paused: boolean;
  loading: boolean;
  error: string;
}>();
const model = computed(() => nodeWatch(props.snapshot));
const emit = defineEmits<{ "update:nodegroup": [value: string] }>();
const closed = ref(false),
  tab = ref("Node");
const group = ref(props.nodegroup || "all"),
  search = ref(""),
  selectedKey = ref(""),
  limit = ref(300);
watch(
  () => props.nodegroup,
  (value) => {
    group.value = value || "all";
  },
);
watch(group, (value) => emit("update:nodegroup", value));
const tooltip = ref<{ node: WatchNode; left: number; top: number } | null>(
  null,
);
watch(
  () => model.value.nodes,
  (nodes) => {
    if (!selectedKey.value && nodes.length)
      selectedKey.value = (
        nodes.find((n) => n.state === "cordon") || nodes[0]
      ).key;
    tooltip.value = null;
  },
  { immediate: true },
);
watch([group, search], () => {
  limit.value = 300;
  tooltip.value = null;
});
const groups = computed(() => [
  ...new Set(model.value.nodes.map((n) => n.group)),
]);
const filtered = computed(() =>
  model.value.nodes.filter(
    (n) =>
      (group.value === "all" || n.group === group.value) &&
      `${n.name} ${n.az} ${n.group} ${n.instance?.instanceId || ""}`
        .toLowerCase()
        .includes(search.value.toLowerCase().trim()),
  ),
);
const visibleGroups = computed(() =>
  groups.value
    .map((name) => ({
      name,
      nodes: filtered.value
        .slice(0, limit.value)
        .filter((n) => n.group === name),
      asgs: model.value.asgs.filter((g) => g.nodegroupName === name),
    }))
    .filter((g) => g.nodes.length),
);
const selected = computed(() =>
  model.value.nodes.find((n) => n.key === selectedKey.value),
);
const activities = computed(() =>
  model.value.activities.filter(
    (a) => group.value === "all" || a.nodegroupName === group.value,
  ),
);
const activityCoverage = computed(() =>
  collectionStatus(props.snapshot, "DescribeScalingActivities"),
);
const coverage = computed(() =>
  [
    "Nodes",
    "Pods",
    "Nodegroups",
    "DescribeInstances",
    "DescribeAutoScalingGroups",
    "Deployments",
    "StatefulSets",
    "DaemonSets",
    "PodDisruptionBudgets",
  ]
    .map((resource) => ({
      resource,
      ...collectionStatus(props.snapshot, resource),
    }))
    .filter((c) => c.status !== "complete"),
);
const formatCount = (n: number | null) => (n === null ? "—" : n);
const metrics = computed(() => {
  const nodes = model.value.nodes,
    known = nodes.filter((n) => n.target !== "unknown"),
    match = nodes.filter((n) => n.target === "match" && n.state === "ready");
  return [
    [
      "Ready on target template",
      known.length
        ? `${match.length} / ${nodes.length}`
        : `— / ${nodes.length}`,
      `${known.length} verifiable nodes · ${nodes.length - known.length} unknown`,
    ],
    [
      "Ready nodes",
      `${nodes.filter((n) => n.node.ready === "True").length} / ${nodes.length}`,
      "Cluster-wide · includes cordoned nodes",
    ],
    [
      "Cordoned",
      nodes.filter((n) => n.node.unschedulable).length,
      "Not accepting new scheduling",
    ],
    [
      "non-DS / DS Pods",
      model.value.podsKnown
        ? `${nodes.reduce((s, n) => s + n.nonDS!, 0)} / ${nodes.reduce((s, n) => s + n.ds!, 0)}`
        : "— / —",
      "Bound, non-terminal · includes terminating",
    ],
    [
      "Pending / Terminating",
      `${formatCount(model.value.pending)} / ${formatCount(model.value.terminating)}`,
      "Cluster-wide · unbound pending / terminating",
    ],
  ];
});
const modeLabel = computed(() =>
  Object.values(props.sources).some((s) => s.mode === "recorded")
    ? "Recorded · historical snapshot"
    : props.mode === "offline"
      ? "Offline · saved report"
      : "Live · collecting updates",
);
function showTooltip(event: Event, node: WatchNode) {
  positionTooltip(event.currentTarget as HTMLElement, node);
}
function positionTooltip(element: HTMLElement, node: WatchNode) {
  const rect = element.getBoundingClientRect();
  tooltip.value = {
    node,
    left: Math.max(8, Math.min(window.innerWidth - 290, rect.right + 10)),
    top: Math.max(8, Math.min(window.innerHeight - 260, rect.top)),
  };
}
function hideTooltip() {
  const active = document.activeElement;
  if (
    tooltip.value &&
    active instanceof HTMLElement &&
    active.matches("button.node") &&
    active.dataset.node === tooltip.value.node.name
  ) {
    positionTooltip(active, tooltip.value.node);
    return;
  }
  tooltip.value = null;
}
onMounted(() => {
  window.addEventListener("scroll", hideTooltip, true);
  window.addEventListener("resize", hideTooltip);
});
onUnmounted(() => {
  window.removeEventListener("scroll", hideTooltip, true);
  window.removeEventListener("resize", hideTooltip);
});
function selectNode(node: WatchNode) {
  selectedKey.value = node.key;
  closed.value = false;
  tab.value = "Node";
  tooltip.value = null;
}
function info(node: WatchNode) {
  return [
    ["Node Group", node.group],
    ["AMI ID", node.instance?.imageId || "Not collected"],
    ["Instance launch template", node.template],
    ["EC2 launch time", displayTime(node.instance?.launchTime)],
    ["Node registration time", displayTime(node.node.createdAt)],
    [
      "Kubelet / Instance",
      `${node.node.kubeletVersion || "Unknown"} / ${node.instance?.instanceType || node.node.labels?.["node.kubernetes.io/instance-type"] || "Unknown"}`,
    ],
    ["Instance ID", node.instance?.instanceId || "Not linked"],
    ["ASG", node.instance?.autoScalingGroupName || "Not linked"],
    ["ASG lifecycle", node.instance?.lifecycleState || "Not collected"],
    [
      "Cordon",
      node.node.unschedulable ? "spec.unschedulable = true" : "Uncordoned",
    ],
    [
      "Taints",
      node.node.taints
        ?.map(
          (t: Resource) =>
            `${t.key}${t.value ? "=" + t.value : ""}:${t.effect}`,
        )
        .join(", ") || "None",
    ],
  ];
}

const metricItems = computed(() =>
  metrics.value.map((m, i) => ({
    label: i === 0 ? "Ready on target" : String(m[0]),
    value: m[1]!,
    note: i === 0 ? `${m[2]} · Ready & uncordoned` : String(m[2]),
    tone: i === 0 ? "mint" : i === 2 ? "amber" : "",
  })),
);
const targetCount = computed(
  () =>
    model.value.nodes.filter((n) => n.target === "match" && n.state === "ready")
      .length,
);
const knownCount = computed(
  () => model.value.nodes.filter((n) => n.target !== "unknown").length,
);
const selectedTarget = computed(() =>
  model.value.asgs.find(
    (g) => g.name === selected.value?.instance?.autoScalingGroupName,
  ),
);
function tileClass(n: WatchNode) {
  return n.state === "ready"
    ? n.target === "match"
      ? "target"
      : n.target === "different"
        ? "old"
        : "unknown"
    : n.state;
}
function tileColor(n: WatchNode) {
  return n.state === "notready"
    ? "#de9292"
    : n.state === "cordon"
      ? "#d2b182"
      : n.state === "ready" && n.target === "match"
        ? "#8fceaf"
        : "#96add0";
}
</script>
<template>
  <div
    class="workspace-page watch"
    data-section="eks-node-watch"
    @keydown.esc="tooltip = null"
  >
    <main class="watch-main">
      <div class="page-head">
        <div>
          <div class="eyebrow">EKS / UPGRADES / NODE WATCH</div>
          <h1>Node watch</h1>
          <p>
            Compare actual instances with the target template. Keep readiness
            separate.
          </p>
        </div>
        <span class="subtle-button">{{ modeLabel }}</span>
      </div>
      <p v-if="error" role="alert" class="notice">
        Update failed. Showing the last available snapshot: {{ error }}
      </p>
      <details v-if="coverage.length" class="coverage-note">
        <summary>
          Incomplete coverage ·
          {{ coverage.map((c) => c.resource).join(" / ") }} (observed objects
          only)
        </summary>
        <p v-for="c in coverage" :key="c.resource">
          {{ c.resource }} · {{ c.status }} ·
          {{ c.reason || "Collection incomplete" }} ·
          {{ displayTime(c.collectedAt) }}
        </p>
      </details>
      <StatsStrip :items="metricItems" />
      <div class="watch-status">
        <div>
          <strong
            >{{ group === "all" ? "All node groups" : group }} · actual vs
            target template</strong
          >
          <p>
            {{ knownCount }} verifiable nodes ·
            {{ model.nodes.length - knownCount }} unknown ·
            {{ paused ? "Updates paused" : loading ? "Updating" : modeLabel }}
          </p>
        </div>
        <div class="alignment">
          <div>
            <span>Ready on target · cluster</span
            ><span
              >{{ knownCount ? targetCount : "—" }} /
              {{ model.nodes.length }}</span
            >
          </div>
          <div class="progress">
            <i
              :style="{
                width:
                  (model.nodes.length
                    ? (targetCount / model.nodes.length) * 100
                    : 0) + '%',
              }"
            ></i>
          </div>
        </div>
      </div>
      <div class="section-tools">
        <h2>Node map</h2>
        <div class="tools">
          <select v-model="group" aria-label="Filter node group">
            <option value="all">All node groups</option>
            <option
              v-if="group !== 'all' && !groups.includes(group)"
              :value="group"
            >
              {{ group }} (no nodes remaining)
            </option>
            <option v-for="name in groups" :key="name">
              {{ name }}
            </option></select
          ><input
            v-model="search"
            aria-label="Search nodes"
            placeholder="Find node / group / AZ…"
            type="search"
          />
        </div>
      </div>
      <section class="box" aria-label="Node map">
        <div class="node-legend">
          <span v-for="(state, id) in nodeStates" :key="id"
            ><i :style="{ '--c': state.color }"></i>{{ state.label }}</span
          ><span>non-DS / DS Pod counts</span>
        </div>
        <div v-for="g in visibleGroups" :key="g.name" class="node-group">
          <div class="group-title">
            <b
              >{{ g.name
              }}<small
                >{{ g.nodes.length }} nodes ·
                {{ new Set(g.nodes.map((n) => n.az)).size }} observed
                zones</small
              ></b
            ><span class="group-target">{{
              g.asgs
                .map(
                  (a) =>
                    `${a.launchTemplateId || "Unknown"} / ${a.launchTemplateVersion || "Unknown"}`,
                )
                .join("; ") || "Target not collected"
            }}</span>
          </div>
          <div class="node-grid">
            <button
              v-for="node in g.nodes"
              :key="node.key"
              class="node node-tile"
              :class="[
                tileClass(node),
                { selected: !closed && node.key === selectedKey },
              ]"
              :data-node="node.name"
              :aria-pressed="!closed && node.key === selectedKey"
              :aria-describedby="
                tooltip?.node.key === node.key
                  ? 'node-watch-tooltip'
                  : undefined
              "
              :aria-label="`${node.name}, ${formatCount(node.nonDS)} non-DS Pods, ${formatCount(node.ds)} DS Pods, ${nodeStates[node.state].label}, template ${node.target}`"
              @click="selectNode(node)"
              @mouseenter="showTooltip($event, node)"
              @mouseleave="tooltip = null"
              @focus="showTooltip($event, node)"
              @blur="tooltip = null"
            >
              <LightModel
                kind="Node"
                family="Compute"
                :color="tileColor(node)"
              /><b :title="node.name">{{ node.name }}</b
              ><span class="counts"
                >{{ formatCount(node.nonDS) }}
                <small>/ {{ formatCount(node.ds) }} Pods</small></span
              ><small class="node-state">{{
                nodeStates[node.state].label
              }}</small
              ><small :title="node.template"
                >{{
                  node.instance?.launchTemplateSource ===
                    "autoscaling-instance" &&
                  node.instance?.launchTemplateVersion
                    ? "v" + node.instance.launchTemplateVersion
                    : "LT unknown"
                }}
                · {{ node.az.split("-").at(-1) }} ·
                {{ node.target === "match" ? "target" : node.target }}</small
              ><small v-if="node.node.unschedulable && node.state !== 'cordon'"
                >Cordoned</small
              >
            </button>
          </div>
        </div>
        <p v-if="!filtered.length" class="empty">
          {{
            model.nodes.length
              ? "No matching nodes."
              : "No node data in this snapshot. Check Kubernetes collection scope and permissions."
          }}
        </p>
        <button
          v-if="filtered.length > limit"
          class="subtle-button"
          @click="limit += 300"
        >
          Show more ({{ limit }} / {{ filtered.length }} shown)
        </button>
      </section>
      <div v-if="model.unregistered.length" class="notice unregistered">
        <details>
          <summary>
            Instances not linked to a Kubernetes Node ·
            {{ model.unregistered.length }}
          </summary>
          <p>
            Instances may be starting, registering, or leaving the cluster.
            Collection times can also differ.
          </p>
          <p v-for="i in model.unregistered" :key="i.instanceId">
            {{ i.instanceId }} · {{ i.nodegroupName || "Unknown group" }} ·
            {{ i.state || "Unknown" }} ·
            {{ i.lifecycleState || "Lifecycle unknown" }}
          </p>
        </details>
      </div>
      <div class="watch-lower">
        <section class="box">
          <div class="box-head">
            <h2>Recent scaling activity</h2>
            <span class="badge">{{
              group === "all" ? "All node groups" : group
            }}</span>
          </div>
          <div class="activity">
            <p class="collection-label">
              AWS · {{ displayTime(activityCoverage.collectedAt) }} ·
              {{ activityCoverage.status }}
            </p>
            <p v-if="activityCoverage.status !== 'complete'" class="notice">
              {{
                activityCoverage.reason ||
                "Activity not collected. Requires autoscaling:DescribeScalingActivities permission."
              }}
            </p>
            <div class="activity-scroll">
              <div v-for="a in activities" :key="a.activityId" class="event">
                <time :title="displayTime(a.startTime)">{{
                  a.startTime
                    ? new Date(a.startTime).toLocaleTimeString("en-US")
                    : "—"
                }}</time>
                <div>
                  {{ a.description || a.activityId
                  }}<small>{{ a.autoScalingGroupName }}</small
                  ><small>{{ a.statusMessage || a.cause }}</small>
                </div>
                <span
                  class="event-status"
                  :class="{
                    warn: ['Failed', 'Cancelled'].includes(a.statusCode),
                  }"
                  >{{ a.statusCode || "Unknown"
                  }}<small v-if="a.progress != null"
                    >{{ a.progress }}%</small
                  ></span
                >
              </div>
            </div>
            <p v-if="!activities.length" class="empty">
              {{
                activityCoverage.status === "complete"
                  ? "No matching ASG activity in this collection."
                  : "No ASG activity data available."
              }}
            </p>
          </div>
        </section>
        <details class="box continuity">
          <summary class="box-head">Workload continuity · cluster-wide</summary>
          <div class="workload-scroll">
            <table>
              <thead>
                <tr>
                  <th>Workload</th>
                  <th>Ready / Desired</th>
                  <th>Observation</th>
                </tr>
              </thead>
              <tbody>
                <tr
                  v-for="w in model.workloads"
                  :key="`${w.kind}/${w.namespace}/${w.name}`"
                >
                  <td>
                    {{ w.name }}<small>{{ w.namespace }} · {{ w.kind }}</small>
                  </td>
                  <td>{{ w.ready }} / {{ w.desired ?? "—" }}</td>
                  <td
                    :class="
                      w.desired !== null && w.ready < w.desired
                        ? 'warn'
                        : 'muted'
                    "
                  >
                    {{
                      w.desired === null
                        ? "Desired count unknown"
                        : w.ready < w.desired
                          ? "Below desired readiness"
                          : "Ready count meets desired"
                    }}
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
          <p v-if="!model.workloads.length" class="empty">
            No Deployment, StatefulSet, or DaemonSet data in this snapshot.
          </p>
          <div class="pdb-note">
            <details v-if="model.pdbs.length">
              <summary class="warn">
                PDBs with no available disruption budget:
                {{ model.pdbs.length }}
              </summary>
              <p
                v-for="pdb in model.pdbs"
                :key="`${pdb.namespace}/${pdb.name}`"
              >
                {{ pdb.namespace }}/{{ pdb.name }} · healthy
                {{ pdb.currentHealthy ?? 0 }} / desired
                {{ pdb.desiredHealthy ?? 0 }}
              </p>
            </details>
            <p>
              PDB budgets indicate risk, not proof of a blocked eviction.
              Unbound Pending Pods are counted separately.
            </p>
          </div>
        </details>
      </div>
      <details class="source-notes">
        <summary>Collection sources & count definitions</summary>
        <p v-for="(source, name) in sources" :key="name">
          {{ name }} · {{ sourceLabel(source) }} · {{ sourceDetail(source) }} ·
          {{ source.error || "" }}
        </p>
        <p>
          Counts include bound, non-terminal Pods, including terminating Pods.
          DS ownership uses DaemonSet ownerReferences. Target matching requires
          actual instance templates and explicit numeric versions. Ready on
          target excludes cordoned nodes. Unknown templates do not count as
          matches.
        </p>
      </details>
      <div class="page-footer">
        <span>Snapshot · {{ displayTime(snapshot.collectedAt) }}</span
        ><span>Target alignment is not upgrade completion</span>
      </div>
    </main>
    <InspectorPane
      v-if="!closed"
      kind="Kubernetes node"
      :title="selected?.name || 'Node details'"
      :subtitle="selected ? `${selected.az} / ${selected.group}` : ''"
      :tabs="['Node', 'Bound Pods', 'Evidence']"
      v-model:tab="tab"
      @close="closed = true"
    >
      <template #status
        ><div v-if="selected" class="status-line">
          <span
            class="badge"
            :class="{
              amber: selected.state === 'cordon',
              blue: selected.state === 'unknown',
            }"
            >{{ nodeStates[selected.state].label }}</span
          >
        </div></template
      >
      <div v-if="selected" class="detail">
        <template v-if="tab === 'Node'"
          ><section class="detail-section">
            <h3>Target comparison</h3>
            <div class="risk-split">
              <div>
                <label>Actual instance</label><b>{{ selected.template }}</b>
              </div>
              <div>
                <label>ASG target</label
                ><b
                  >{{ selectedTarget?.launchTemplateId || "Unknown" }} /
                  {{ selectedTarget?.launchTemplateVersion || "Unknown" }}</b
                >
              </div>
            </div>
            <p class="fineprint">
              {{
                selected.target === "match"
                  ? "Matches target template"
                  : selected.target === "different"
                    ? "Differs from target template"
                    : "Target template unknown"
              }}
            </p>
          </section>
          <section class="detail-section">
            <h3>Runtime state</h3>
            <DetailFields
              :items="[
                ['Kubernetes readiness', selected.node.ready || 'Unknown'],
                [
                  'Scheduling',
                  selected.node.unschedulable ? 'Cordoned' : 'Uncordoned',
                ],
                [
                  'non-DS / DS Pods',
                  `${formatCount(selected.nonDS)} / ${formatCount(selected.ds)}`,
                ],
                ['Terminating Pods', formatCount(selected.terminating)],
                ['Kubelet', selected.node.kubeletVersion],
              ]"
            />
          </section>
          <section class="detail-section">
            <h3>Instance identity</h3>
            <DetailFields :items="info(selected)" />
          </section>
          <section class="detail-section">
            <h3>Observation boundary</h3>
            <div class="notice" :class="{ blue: !selected.node.unschedulable }">
              {{
                selected.node.unschedulable
                  ? `${formatCount(selected.nonDS)} non-DS Pods remain on this node; ${formatCount(selected.terminating)} Pods are terminating. Cordon alone does not indicate that draining has started or completed.`
                  : "Ready and uncordoned does not guarantee scheduling. Check taints, resources, and Pod constraints."
              }}
            </div>
          </section></template
        >
        <section v-if="tab === 'Bound Pods'" class="detail-section">
          <h3>
            Bound non-terminal Pods<small>{{
              model.podsKnown ? selected.pods.length : "Unknown"
            }}</small>
          </h3>
          <div
            v-for="pod in selected.pods"
            :key="pod.uid || `${pod.namespace}/${pod.name}`"
            class="evidence-block"
          >
            <b>{{ pod.name }}</b>
            <p>
              {{ pod.namespace }} ·
              {{
                pod.deletionTimestamp ? "Terminating" : pod.phase || "Unknown"
              }}
            </p>
          </div>
          <p v-if="!selected.pods.length" class="fineprint">
            {{
              model.podsKnown
                ? "No observed bound non-terminal Pods."
                : "Pod collection unavailable."
            }}
          </p>
        </section>
        <section v-if="tab === 'Evidence'" class="detail-section">
          <h3>Collection evidence</h3>
          <p class="fineprint">
            Snapshot · {{ displayTime(snapshot.collectedAt) }}
          </p>
          <p
            v-for="(source, name) in sources"
            :key="name"
            class="evidence-block"
          >
            {{ name }} · {{ sourceLabel(source) }}<br />{{
              sourceDetail(source)
            }}
          </p>
          <details class="raw-resource">
            <summary>Inspect node & instance</summary>
            <pre>{{
              JSON.stringify(
                {
                  node: selected.node,
                  instance: selected.instance,
                  target: selectedTarget,
                },
                null,
                2,
              )
            }}</pre>
          </details>
        </section>
      </div>
      <p v-else class="empty">
        {{
          selectedKey
            ? "The selected node is no longer in this snapshot. Select another node."
            : "Select a node to view details."
        }}
      </p>
      <template #footer>Kubernetes + EC2 + ASG · snapshot evidence</template>
    </InspectorPane>
    <div
      v-if="tooltip"
      id="node-watch-tooltip"
      class="tooltip"
      role="tooltip"
      :style="{ left: tooltip.left + 'px', top: tooltip.top + 'px' }"
    >
      <strong>{{ tooltip.node.name }}</strong
      ><br />Node Group: {{ tooltip.node.group }}<br />AMI:
      {{ tooltip.node.instance?.imageId || "Not collected" }}<br />Launch
      Template: {{ tooltip.node.template }}<br />EC2 launch:
      {{ displayTime(tooltip.node.instance?.launchTime) }}<br />{{
        tooltip.node.az
      }}
      · {{ nodeStates[tooltip.node.state].label }}<br /><span class="muted"
        >Click for full details</span
      >
    </div>
  </div>
</template>
