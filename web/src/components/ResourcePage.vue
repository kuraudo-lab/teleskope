<script setup lang="ts">
import { computed, ref, watch } from "vue";
import { inventoryModel } from "../domain/inventory.js";
import { pages } from "../domain/pages";
import {
  identity,
  desired,
  belowDesired,
  workloadPods,
  imageNames,
  shortImage,
  resourceRecords,
} from "../domain/workspace";
import type { Snapshot, Resource, Graph } from "../runtime/types";
import ResourceTable from "./ResourceTable.vue";
import LightModel from "./workspace/LightModel.vue";
import StatsStrip from "./workspace/StatsStrip.vue";
import ResourceInspector from "./workspace/ResourceInspector.vue";
const props = defineProps<{
  page: string;
  snapshot: Snapshot;
  projection: Record<string, any>;
  namespace: string;
  namespaces?: string[];
  graph?: Graph;
  inventoryTab?: string;
}>();
const emit = defineEmits<{
  select: [resource: Resource | null];
  "update:namespace": [value: string];
  "update:inventoryTab": [value: string];
  explore: [resource: Resource];
  navigate: [page: string];
}>();
const query = ref(""),
  activePanel = ref(""),
  chosen = ref<Resource | null>(null),
  closed = ref(false),
  knownSelection = ref(false);
const panels = computed(
  () => pages.find((p) => p.id === props.page)?.panels || [],
);
const model = computed(() =>
  inventoryModel(
    props.snapshot,
    props.projection,
    props.namespace,
    panels.value.map((p) => p.id),
  ),
);
const k = computed(() => props.snapshot.kubernetes || {});
const workloads = computed(() => model.value.filtered(k.value.workloads));
const pods = computed(() => model.value.filtered(k.value.pods));
const tab = computed(() =>
  props.inventoryTab === "pods" ? "pods" : "controllers",
);
const panel = computed(
  () => panels.value.find((p) => p.id === activePanel.value) || panels.value[0],
);
const table = computed(
  () =>
    model.value.tables[panel.value?.id || ""] || {
      id: "resourcesTable",
      headers: [],
      rows: [],
    },
);
const filtered = computed(() =>
  table.value.rows.filter((row: any) =>
    JSON.stringify(row.resource)
      .toLowerCase()
      .includes(query.value.trim().toLowerCase()),
  ),
);
const matches = computed(() =>
  (tab.value === "pods" ? pods.value : workloads.value).filter((r: Resource) =>
    JSON.stringify(r).toLowerCase().includes(query.value.trim().toLowerCase()),
  ),
);
const records = computed(() => [
  ...resourceRecords(props.snapshot),
  ...Object.values(model.value.tables).flatMap((t: any) =>
    t.rows.map((r: any) => r.resource),
  ),
]);
const selected = computed(() =>
  chosen.value
    ? records.value.find((r) => identity(r) === identity(chosen.value!)) ||
      chosen.value
    : null,
);
const missing = computed(
  () =>
    knownSelection.value &&
    !!chosen.value &&
    !records.value.some((r) => identity(r) === identity(chosen.value!)),
);
function select(r: Resource) {
  knownSelection.value = records.value.some(
    (item) => identity(item) === identity(r),
  );
  chosen.value = r;
  closed.value = false;
  emit("select", r);
}
function close() {
  closed.value = true;
  emit("select", null);
}
watch(
  () => props.namespace,
  () => {
    chosen.value = null;
    closed.value = false;
  },
);
watch(
  [matches, filtered],
  () => {
    if (!chosen.value && !closed.value) {
      const r =
        props.page === "workloads"
          ? matches.value[0]
          : filtered.value[0]?.resource;
      if (r) select(r);
    }
  },
  { immediate: true },
);
watch(
  () => props.inventoryTab,
  () => {
    chosen.value = null;
    closed.value = false;
    const r = matches.value[0];
    if (r) select(r);
  },
);
watch(selected, (r) => {
  if (!closed.value) emit("select", missing.value ? null : r);
});
const selectedPods = computed(() =>
  selected.value && !missing.value
    ? workloadPods(props.snapshot, selected.value)
    : [],
);
const firstContainer = computed(() => selected.value?.containers?.[0]);
const stats = computed(() =>
  props.page === "workloads"
    ? [
        {
          label: "Controllers",
          value: workloads.value.length,
          note: "Observed workload controllers",
        },
        {
          label: "Running Pods",
          value: `${pods.value.filter((p: Resource) => p.phase === "Running").length} / ${pods.value.length}`,
          note: "Observed phase · not Pod readiness",
          tone: "mint",
        },
        {
          label: "Need attention",
          value: workloads.value.filter(belowDesired).length,
          note: "Controllers below desired replicas",
          tone: "amber",
        },
        {
          label: "Namespaces",
          value: new Set(
            [...workloads.value, ...pods.value]
              .map((r: Resource) => r.namespace)
              .filter(Boolean),
          ).size,
          note: "Across the current inventory",
        },
      ]
    : [
        {
          label: "Resources",
          value: table.value.rows.length,
          note: "Observed in selected category",
        },
        {
          label: "Categories",
          value: panels.value.length,
          note: "Available inventory tables",
        },
        {
          label: "Namespace",
          value: props.namespace === "all" ? "All" : props.namespace,
          note: "Current scope",
        },
        {
          label: "Evidence",
          value: "Snapshot",
          note: props.snapshot.collectedAt || "Timestamp unavailable",
        },
      ],
);
const title = computed(
  () =>
    ({
      workloads: "Workloads",
      nodes: "Nodes",
      images: "Running images",
      crds: "Custom resources",
      network: "Network",
      security: "Security & identity",
      policies: "Policies",
      storage: "Storage",
      "eks-upgrades": "Upgrade insights",
      "eks-compute": "Compute",
      "eks-network": "Network",
      "eks-security": "Security & identity",
      "eks-addons": "Managed add-ons",
    })[props.page] || props.page,
);
</script>
<template>
  <div class="workspace-page" :data-section="page">
    <main class="inventory-main">
      <div class="page-head">
        <div>
          <div class="eyebrow">
            {{
              page.startsWith("eks") ? "AWS / EKS" : "INVENTORY / KUBERNETES"
            }}
          </div>
          <h1>{{ title }}</h1>
          <p>
            {{
              page === "workloads"
                ? "Browse controllers, follow Pods, inspect declared configuration."
                : "Browse recorded resources and inspect their configuration."
            }}
          </p>
        </div>
        <button
          v-if="page === 'eks-upgrades'"
          class="head-action"
          @click="emit('navigate', 'eks-node-watch')"
        >
          Open Node watch</button
        ><button
          v-else-if="selected && selected.kind && !page.startsWith('eks')"
          class="head-action"
          :disabled="missing"
          @click="emit('explore', selected)"
        >
          ◇ Open in Explore
        </button>
      </div>
      <StatsStrip :items="stats" />
      <slot name="analysis" />
      <div class="section-tools">
        <div class="tabs" v-if="page === 'workloads'">
          <button
            v-for="[value, label, count] in [
              ['controllers', 'Controllers', workloads.length],
              ['pods', 'Pods', pods.length],
            ]"
            :key="String(value)"
            :class="{ active: tab === value }"
            @click="emit('update:inventoryTab', String(value))"
          >
            {{ label }}<small>{{ count }}</small>
          </button>
        </div>
        <div v-else class="tabs category-tabs">
          <button
            v-for="p in panels"
            :key="p.id"
            :class="{ active: panel?.id === p.id }"
            @click="
              activePanel = p.id;
              chosen = null;
              closed = false;
            "
          >
            {{ p.title }}
          </button>
        </div>
        <div class="tools">
          <input
            :id="page === 'workloads' ? 'workloadSearch' : 'inventory-search'"
            v-model="query"
            type="search"
            aria-label="Search workloads and resources"
            placeholder="Find a resource…"
          /><select
            id="focus"
            :value="namespace"
            aria-label="Namespace"
            @change="
              emit(
                'update:namespace',
                ($event.target as HTMLSelectElement).value,
              )
            "
          >
            <option value="all">All namespaces</option>
            <option v-for="ns in namespaces" :key="ns">{{ ns }}</option>
          </select>
        </div>
      </div>
      <div v-if="page === 'workloads'" class="inventory-scroll">
        <table
          :id="tab === 'controllers' ? 'workloadsTable' : 'podsTable'"
          class="inventory-table"
        >
          <thead>
            <tr>
              <th>NAME</th>
              <th>KIND</th>
              <th>NAMESPACE</th>
              <th>{{ tab === "pods" ? "PHASE" : "READY / DESIRED" }}</th>
              <th>IMAGE</th>
            </tr>
          </thead>
          <tbody id="workloadSearchResults">
            <tr
              v-for="r in matches"
              :key="identity(r)"
              :class="{
                selected:
                  !closed && selected && identity(r) === identity(selected),
              }"
            >
              <td>
                <button
                  class="resource-name"
                  :title="r.name"
                  @click="select(r)"
                >
                  <LightModel :kind="r.kind || 'Resource'" /><span>{{
                    r.name
                  }}</span>
                </button>
              </td>
              <td>{{ r.kind }}</td>
              <td>
                <span class="namespace">{{ r.namespace || "Cluster" }}</span>
              </td>
              <td>
                <span
                  class="replica"
                  :class="{
                    warn:
                      belowDesired(r) ||
                      r.phase === 'Pending' ||
                      r.phase === 'Failed',
                  }"
                  ><i></i
                  >{{
                    r.kind === "Pod"
                      ? r.deletionTimestamp
                        ? "Terminating"
                        : r.phase || "Unknown"
                      : `${r.readyReplicas ?? "—"} / ${desired(r) ?? "—"}`
                  }}</span
                >
              </td>
              <td class="mono" :title="imageNames(r).join(', ')">
                {{
                  imageNames(r).map(shortImage).join(", ") || "Not collected"
                }}
              </td>
            </tr>
            <tr v-if="!matches.length">
              <td colspan="5" class="empty">
                No matching data. Try another name or namespace.
              </td>
            </tr>
          </tbody>
        </table>
      </div>
      <ResourceTable
        v-else
        v-bind="table"
        :rows="filtered"
        :selected="closed ? null : selected"
        @select="select"
      />
      <div class="table-foot">
        <span
          >{{
            page === "workloads" ? matches.length : filtered.length
          }}
          resources · names and configuration are searchable</span
        ><span>Configuration values · no usage metrics</span>
      </div>
      <div
        v-if="page === 'workloads' && selected && !missing"
        class="split-row"
      >
        <section class="box">
          <div class="box-head">
            <h2>
              {{
                selected.kind === "Pod"
                  ? "Selected Pod"
                  : `Pods of ${selected.name}`
              }}
            </h2>
            <small>Resolved ownership</small>
          </div>
          <div class="box-body">
            <button
              v-for="p in selectedPods.slice(0, 3)"
              :key="identity(p)"
              class="pod-line"
              @click="select(p)"
            >
              <i class="pod-shape"></i><span>{{ p.name }}</span
              ><small>{{
                p.deletionTimestamp ? "Terminating" : p.phase || "Unknown"
              }}</small>
            </button>
            <p class="fineprint">
              {{
                selectedPods.length
                  ? `Showing ${Math.min(3, selectedPods.length)} of ${selectedPods.length} observed Pods`
                  : "No owned Pods resolved in this snapshot."
              }}
            </p>
          </div>
        </section>
        <section class="box">
          <div class="box-head">
            <h2>Declared resources</h2>
            <small>{{ firstContainer?.name || "No container data" }}</small>
          </div>
          <div class="box-body">
            <div class="config-values">
              <div>
                <label>CPU request</label
                ><b>{{ firstContainer?.resources?.["requests.cpu"] ?? "—" }}</b>
              </div>
              <div>
                <label>Memory limit</label
                ><b>{{
                  firstContainer?.resources?.["limits.memory"] ?? "—"
                }}</b>
              </div>
            </div>
            <p class="fineprint">
              Declared for this container.<br />Actual CPU / memory usage is
              unavailable.
            </p>
          </div>
        </section>
      </div>
      <div class="page-footer">
        <span>Snapshot · {{ snapshot.collectedAt || "Not recorded" }}</span
        ><span>Read-only inventory</span>
      </div>
    </main>
    <ResourceInspector
      v-if="selected && !closed"
      :resource="selected"
      :snapshot="snapshot"
      :graph="graph"
      :missing="missing"
      @select="select"
      @close="close"
    />
  </div>
</template>
