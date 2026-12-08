<script setup lang="ts">
import { computed, ref, watch } from "vue";
import type { Snapshot, Resource } from "../../runtime/types";
import { advisorDomainCatalog, advisorDomain } from "../../domain/advisor.js";
import { sourceLabel, sourceDetail } from "../../runtime/source-status";
const props = defineProps<{
  page: string;
  snapshot: Snapshot;
  advisor: Record<string, any>;
  sources: Record<string, Resource>;
  mode: string;
  loading: boolean;
  paused: boolean;
  namespace: string;
  namespaces: string[];
  domain: string;
  nodegroup: string;
}>();
const emit = defineEmits<{
  navigate: [page: string];
  "update:namespace": [value: string];
  "update:domain": [value: string];
  "update:nodegroup": [value: string];
  pods: [];
}>();
const browse = ref(false);
watch(
  () => props.page,
  () => (browse.value = false),
);
const k = computed(() => props.snapshot.kubernetes || {});
const eks = computed(() => props.snapshot.eks || {});
const cluster = computed(() => eks.value.cluster || {});
const family = computed(() =>
  props.page === "advisor"
    ? "advisor"
    : props.page === "eks-node-watch"
      ? "watch"
      : props.page.startsWith("eks")
        ? "eks"
        : "inventory",
);
const mainNav = [
  ["overview", "Explore"],
  ["workloads", "Inventory"],
  ["advisor", "Advisor"],
  ["eks-node-watch", "Node watch"],
  ["eks", "EKS"],
];
const inventoryNav = [
  ["workloads", "Workloads"],
  ["nodes", "Nodes"],
  ["network", "Network"],
  ["storage", "Storage"],
  ["security", "Security & identity"],
  ["policies", "Policies"],
  ["images", "Images"],
  ["crds", "Custom resources"],
];
const eksNav = [
  ["eks", "Overview"],
  ["eks-compute", "Compute"],
  ["eks-network", "Network"],
  ["eks-security", "Security & identity"],
  ["eks-addons", "Managed add-ons"],
  ["eks-upgrades", "Upgrade insights"],
];
const navActive = (id: string) =>
  id === "workloads"
    ? family.value === "inventory"
    : id === "eks"
      ? family.value === "eks"
      : props.page === id;
const recorded = computed(
  () =>
    Object.values(props.sources).length > 0 &&
    Object.values(props.sources).every((s) => s.mode === "recorded"),
);
const modeLabel = computed(() =>
  recorded.value
    ? "Recorded snapshot"
    : props.mode === "offline"
      ? "Archived report"
      : "Live inventory",
);
const groups = computed(
  () =>
    [
      ...new Set(
        (k.value.nodes || []).map(
          (n: Resource) =>
            n.labels?.["eks.amazonaws.com/nodegroup"] ||
            "Unassigned Node Group",
        ),
      ),
    ] as string[],
);
const zones = computed(
  () =>
    [
      ...new Set(
        (k.value.nodes || [])
          .map((n: Resource) => n.labels?.["topology.kubernetes.io/zone"])
          .filter(Boolean),
      ),
    ] as string[],
);
const capabilities = computed(() => props.advisor.capabilities || []);
function navigate(page: string) {
  browse.value = false;
  emit("navigate", page);
}
</script>
<template>
  <div class="workspace-ui">
    <header class="app-header">
      <div class="brand">
        <svg viewBox="0 0 30 30" fill="none" aria-hidden="true">
          <circle cx="15" cy="15" r="10" />
          <ellipse
            cx="15"
            cy="15"
            rx="16"
            ry="6"
            transform="rotate(-38 15 15)"
          /></svg
        ><strong>teleskope</strong>
      </div>
      <button class="cluster-link" @click="navigate('eks')">
        <span aria-hidden="true">◇</span
        ><b id="title">{{
          cluster.name || k.context || "Kubernetes cluster"
        }}</b
        ><small>{{ snapshot.aws?.region || "" }}</small>
      </button>
      <nav aria-label="Workspace pages">
        <button
          v-for="[id, label] in mainNav"
          :key="id"
          :class="{ active: navActive(id) }"
          :data-target="id"
          :aria-current="navActive(id) ? 'page' : undefined"
          @click="navigate(id)"
        >
          {{ label }}
        </button>
      </nav>
      <div class="source">
        <i></i>{{ loading ? "Updating" : modeLabel
        }}<span>{{
          paused
            ? "Updates paused"
            : snapshot.collectedAt
              ? new Date(snapshot.collectedAt).toLocaleString()
              : "Awaiting snapshot"
        }}</span>
      </div>
      <details class="workspace-actions">
        <summary aria-label="Workspace actions">⋯</summary>
        <div class="workspace-actions-menu"><slot name="actions" /></div>
      </details>
    </header>
    <div class="mobile-browse">
      <button
        :aria-expanded="browse"
        aria-controls="workspace-navigation"
        @click="browse = !browse"
      >
        {{ browse ? "Close navigation" : "Browse workspace" }}
        <span>⌄</span></button
      ><span>{{ cluster.name || k.context }}</span>
    </div>
    <slot name="alerts" />
    <div class="workspace">
      <aside
        id="workspace-navigation"
        class="navigator"
        :class="{ 'mobile-open': browse }"
        aria-label="Workspace navigation"
      >
        <div>
          <div class="nav-caption">
            WORKSPACE <small>{{ cluster.name || k.context }}</small>
          </div>
          <div class="nav-list">
            <button
              v-for="[id, label, count] in [
                ['eks', 'Cluster overview', ''],
                ['workloads', 'Resources', ''],
                ['advisor', 'Capabilities', capabilities.length],
                ['eks-node-watch', 'Node watch', (k.nodes || []).length],
              ]"
              :key="String(id)"
              class="nav-item"
              :class="{ active: page === id }"
              @click="navigate(String(id))"
            >
              <i></i>{{ label }}<small>{{ count }}</small>
            </button>
          </div>
        </div>
        <template v-if="family === 'inventory'"
          ><div>
            <div class="nav-caption">KUBERNETES</div>
            <div class="nav-list">
              <template v-for="[id, label] in inventoryNav" :key="id"
                ><button
                  class="nav-item"
                  :class="{ active: page === id }"
                  :data-target="id === 'workloads' ? undefined : id"
                  @click="navigate(id)"
                >
                  <i></i>{{ label
                  }}<small v-if="id === 'workloads'">{{
                    k.workloads?.length || 0
                  }}</small></button
                ><button
                  v-if="id === 'workloads'"
                  class="nav-item"
                  @click="
                    navigate('workloads');
                    $emit('pods');
                  "
                >
                  <i></i>Pods<small>{{ k.pods?.length || 0 }}</small>
                </button></template
              >
            </div>
          </div>
          <div>
            <div class="nav-caption">
              NAMESPACES <small>{{ namespaces.length }}</small>
            </div>
            <div class="nav-list">
              <button
                v-for="value in ['all', ...namespaces]"
                :key="value"
                class="nav-item"
                :class="{ active: namespace === value }"
                @click="$emit('update:namespace', value)"
              >
                <i></i>{{ value === "all" ? "All namespaces" : value }}
              </button>
            </div>
          </div></template
        >
        <template v-else-if="family === 'advisor'"
          ><div>
            <div class="nav-caption">DOMAINS</div>
            <div class="nav-list">
              <button
                v-for="[value, label] in [
                  ['all', 'All domains'],
                  ...advisorDomainCatalog,
                ]"
                :key="value"
                class="nav-item"
                :class="{ active: domain === value }"
                @click="$emit('update:domain', value)"
              >
                <i></i>{{ label
                }}<small>{{
                  capabilities.filter(
                    (c: any) => value === "all" || advisorDomain(c) === value,
                  ).length
                }}</small>
              </button>
            </div>
          </div>
          <div>
            <div class="nav-caption">EVIDENCE</div>
            <div class="nav-feature">
              Assessment and coverage<br />are separate signals.
            </div>
            <div class="nav-list">
              <div class="nav-item">
                Complete coverage<small>{{
                  capabilities.filter((c: any) => c.coverage === "complete")
                    .length
                }}</small>
              </div>
              <div class="nav-item">
                Collection gaps<small>{{
                  capabilities.filter((c: any) => c.coverage !== "complete")
                    .length
                }}</small>
              </div>
            </div>
          </div></template
        >
        <template v-else-if="family === 'watch'"
          ><div>
            <div class="nav-caption">
              NODE GROUPS <small>{{ groups.length }}</small>
            </div>
            <div class="nav-list">
              <button
                v-for="value in ['all', ...groups]"
                :key="value"
                class="nav-item"
                :class="{ active: nodegroup === value }"
                @click="$emit('update:nodegroup', value)"
              >
                <i></i>{{ value === "all" ? "All node groups" : value }}
              </button>
            </div>
          </div>
          <div>
            <div class="nav-caption">AVAILABILITY ZONES</div>
            <div class="nav-list">
              <div v-for="zone in zones" :key="zone" class="nav-item">
                <i></i>{{ zone }}
              </div>
            </div>
          </div>
          <div class="nav-feature">
            Observe replacement.<br />Compare target and actual.<br />No cluster
            mutations.
          </div></template
        >
        <template v-else
          ><div>
            <div class="nav-caption">EKS</div>
            <div class="nav-list">
              <button
                v-for="[id, label] in eksNav"
                :key="id"
                class="nav-item"
                :data-target="id === 'eks' ? undefined : id"
                :class="{ active: page === id }"
                @click="navigate(id)"
              >
                <i></i>{{ label }}
              </button>
            </div>
          </div>
          <div>
            <div class="nav-caption">CONNECTED VIEWS</div>
            <div class="nav-list">
              <button
                v-for="[id, label] in [
                  ['eks-node-watch', 'Node watch'],
                  ['advisor', 'Advisor'],
                  ['workloads', 'Kubernetes inventory'],
                ]"
                :key="id"
                class="nav-item"
                @click="navigate(id)"
              >
                <i></i>{{ label }}<small>›</small>
              </button>
            </div>
          </div></template
        >
        <div class="nav-footer">
          <span class="info-marker">●</span> {{ modeLabel }}
          <p
            v-for="(source, name) in sources"
            :key="name"
            :title="sourceDetail(source)"
          >
            {{ name }} · {{ sourceLabel(source) }}
          </p>
          <p>{{ snapshot.collectedAt || "No snapshot available" }}</p>
        </div>
      </aside>
      <slot />
    </div>
  </div>
</template>
