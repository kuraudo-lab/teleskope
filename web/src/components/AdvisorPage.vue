<script setup lang="ts">
import { computed, ref, watch } from "vue";
import {
  advisorDomain,
  advisorDomainCatalog,
  advisorPriority,
  advisorSearchText,
  advisorTitle,
  formatAdvisorTime,
} from "../domain/advisor.js";
import StatsStrip from "./workspace/StatsStrip.vue";
import InspectorPane from "./workspace/InspectorPane.vue";
import DetailFields from "./workspace/DetailFields.vue";
const props = withDefaults(
  defineProps<{ report: Record<string, any>; domain?: string }>(),
  { domain: "all" },
);
const emit = defineEmits<{
  navigate: [page: string];
  "update:domain": [value: string];
}>();
const query = ref(""),
  status = ref("all"),
  chosen = ref(""),
  closed = ref(false),
  tab = ref("Assessment");
const capabilities = computed(() => props.report.capabilities || []);
const key = (c: any) => `${c.ruleId || c.key}/${c.scope || ""}`;
const matchesStatus = (c: any, value: string) =>
  value === "all" ||
  (value === "attention"
    ? c.assessment === "unsupported"
    : value === "gap"
      ? c.coverage !== "complete"
      : c.assessment === value);
const count = (value: string) =>
  capabilities.value.filter((c: any) => matchesStatus(c, value)).length;
const statuses = [
  ["all", "All"],
  ["attention", "Attention"],
  ["unknown", "Unknown"],
  ["supported", "Supported"],
  ["gap", "Coverage gap"],
];
const label = (c: any) =>
  c.assessment === "unsupported"
    ? "Needs attention"
    : c.assessment === "supported"
      ? "Supported"
      : "Unknown";
const tone = (c: any) =>
  c.assessment === "unsupported"
    ? "amber"
    : c.assessment === "supported"
      ? "mint"
      : "blue";
const domainLabel = (c: any) =>
  advisorDomainCatalog.find(([id]: string[]) => id === advisorDomain(c))?.[1] ||
  "Platform APIs";
const visible = computed(() =>
  capabilities.value
    .filter(
      (c: any) =>
        matchesStatus(c, status.value) &&
        (props.domain === "all" || advisorDomain(c) === props.domain) &&
        advisorSearchText(c).includes(query.value.toLowerCase()),
    )
    .sort(
      (a: any, b: any) =>
        advisorPriority(a) - advisorPriority(b) ||
        String(a.key).localeCompare(String(b.key)),
    ),
);
const selected = computed(() =>
  capabilities.value.find((c: any) => key(c) === chosen.value),
);
watch(
  visible,
  (items) => {
    if (!chosen.value && !closed.value && items.length)
      chosen.value = key(items[0]);
  },
  { immediate: true },
);
function select(c: any) {
  chosen.value = key(c);
  closed.value = false;
  tab.value = "Assessment";
}
const stats = computed(() => [
  {
    label: "Needs attention",
    value: count("attention"),
    note: "Recorded issues to inspect",
    tone: "amber",
  },
  {
    label: "Unknown",
    value: count("unknown"),
    note: "Evidence is insufficient",
  },
  {
    label: "Supported",
    value: count("supported"),
    note: "Capability evidence found",
    tone: "mint",
  },
  {
    label: "Collection gap",
    value: count("gap"),
    note: "May overlap with assessments",
  },
]);
const nextPage = computed(() =>
  selected.value?.key === "eks.nodegroup"
    ? "eks-node-watch"
    : {
        eks: "eks",
        networking: "network",
        storage: "storage",
        extensions: "crds",
      }[advisorDomain(selected.value || {})] || "workloads",
);
const nextLabel = computed(
  () =>
    ({
      "eks-node-watch": "Node watch",
      eks: "EKS overview",
      network: "Network",
      storage: "Storage",
      crds: "Custom resources",
      workloads: "Inventory",
    })[nextPage.value],
);
</script>
<template>
  <div class="workspace-page" data-section="advisor">
    <main class="advisor-main">
      <div class="page-head">
        <div>
          <div class="eyebrow">ADVISOR / CLUSTER CAPABILITIES</div>
          <h1>Capabilities</h1>
          <p>
            Prioritize what needs attention. Keep unknowns and coverage visible.
          </p>
        </div>
        <details class="inline-help">
          <summary class="subtle-button">Rule-based assessment ⓘ</summary>
          <p id="advisor-summary">
            {{ report.summary || "Deterministic evidence assessment." }} Unknown
            means evidence is missing, not that a capability is absent. Runtime
            behavior is not verified.
          </p>
        </details>
      </div>
      <StatsStrip :items="stats" /><slot name="analysis" />
      <div class="section-tools">
        <div id="advisor-status-filters" class="tabs">
          <button
            v-for="[value, name] in statuses"
            :key="value"
            :aria-pressed="status === value"
            :class="{ active: status === value }"
            @click="status = value"
          >
            {{ name }}<small>{{ count(value) }}</small>
          </button>
        </div>
        <div class="tools">
          <input
            id="advisor-search"
            v-model="query"
            type="search"
            placeholder="Search assessments…"
            aria-label="Search capabilities"
          /><select
            class="mobile-domain-filter"
            aria-label="Capability domain"
            :value="domain"
            @change="
              emit('update:domain', ($event.target as HTMLSelectElement).value)
            "
          >
            <option value="all">All domains</option>
            <option
              v-for="[value, name] in advisorDomainCatalog"
              :key="value"
              :value="value"
            >
              {{ name }}
            </option>
          </select>
        </div>
      </div>
      <div id="advisor-capabilities" class="finding-list">
        <button
          v-for="c in visible"
          :key="key(c)"
          class="finding"
          :class="{ selected: !closed && key(c) === chosen }"
          :aria-pressed="!closed && key(c) === chosen"
          @click="select(c)"
        >
          <span class="finding-icon" :class="tone(c)">{{
            c.assessment === "unsupported"
              ? "!"
              : c.assessment === "supported"
                ? "✓"
                : "?"
          }}</span>
          <div class="finding-main">
            <div class="finding-title">
              <strong>{{ advisorTitle(c) }}</strong
              ><span class="badge" :class="tone(c)"><i></i>{{ label(c) }}</span>
            </div>
            <p>{{ c.summary || "No conclusion recorded." }}</p>
            <div class="finding-meta">
              <span class="tag">{{ c.scope || "cluster" }}</span
              ><span>{{ domainLabel(c) }}</span
              ><span>{{ c.basis || "Basis unrecorded" }}</span
              ><span v-if="c.coverage !== 'complete'" class="amber"
                >{{ c.coverage || "Unknown" }} coverage</span
              >
            </div>
          </div>
          <small>Inspect ›</small>
        </button>
      </div>
      <p v-if="!visible.length" id="advisor-empty" class="empty">
        No capability matches these filters.
      </p>
      <div class="assessment-note">
        <span>ⓘ</span
        ><span
          ><b>Unknown is not unsupported.</b> Missing evidence does not prove a
          capability is absent.</span
        >
      </div>
      <div class="page-footer">
        <span id="advisor-result-count"
          >{{ visible.length }} capabilities · assessment and coverage counts
          may overlap</span
        ><span>Rule-based assessments</span>
      </div>
    </main>
    <InspectorPane
      v-if="chosen && !closed"
      kind="Capability assessment"
      :title="selected?.scope || 'Selection unavailable'"
      :subtitle="selected ? `${domainLabel(selected)} / recorded evidence` : ''"
      :tabs="['Assessment', 'Evidence']"
      v-model:tab="tab"
      @close="closed = true"
    >
      <template #status
        ><span v-if="selected" class="badge" :class="tone(selected)"
          ><i></i>{{ label(selected) }}</span
        ></template
      >
      <p v-if="!selected" class="notice">
        The selected assessment is no longer in this report. Select another
        assessment.
      </p>
      <template v-else>
        <template v-if="tab === 'Assessment'"
          ><section class="detail-section">
            <h3>What was observed</h3>
            <p class="observation">
              {{ selected.summary || "No conclusion recorded." }}
            </p>
          </section>
          <section class="detail-section">
            <h3>Assessment context</h3>
            <div class="risk-split">
              <div>
                <label>Basis</label><b>{{ selected.basis || "Unknown" }}</b>
              </div>
              <div>
                <label>Coverage</label
                ><b>{{ selected.coverage || "Unknown" }}</b>
              </div>
            </div>
          </section></template
        >
        <section class="detail-section">
          <h3>
            Field evidence<small
              >{{ selected.evidence?.length || 0 }} sources</small
            >
          </h3>
          <div
            v-for="(item, index) in tab === 'Evidence'
              ? selected.evidence
              : selected.evidence?.slice(0, 2)"
            :key="index"
            class="evidence-block"
          >
            <b>{{
              [item.resource?.namespace, item.resource?.name]
                .filter(Boolean)
                .join("/") || "Resource not recorded"
            }}</b
            ><code>{{ item.field }}</code>
            <p>
              {{
                typeof item.value === "object"
                  ? JSON.stringify(item.value)
                  : item.value
              }}
            </p>
            <small>{{ formatAdvisorTime(item.collectedAt) }}</small>
          </div>
          <p v-if="!selected.evidence?.length" class="fineprint">
            No resource or field evidence was recorded.
          </p>
          <button
            v-if="tab === 'Assessment' && selected.evidence?.length > 2"
            class="subtle-button"
            @click="tab = 'Evidence'"
          >
            View all evidence ›
          </button>
        </section>
        <section class="detail-section">
          <h3>Interpretation boundary</h3>
          <div class="notice blue">
            <p v-for="(constraint, index) in selected.constraints" :key="index">
              {{ constraint }}
            </p>
            <p v-if="!selected.constraints?.length">
              This assessment describes recorded evidence. It does not
              independently verify runtime behavior.
            </p>
          </div>
        </section>
        <section
          v-if="selected.collection?.some((c: any) => c.status !== 'complete')"
          class="detail-section"
        >
          <h3>Collection gaps</h3>
          <div
            v-for="(gap, index) in selected.collection.filter(
              (c: any) => c.status !== 'complete',
            )"
            :key="index"
            class="evidence-block"
          >
            <b>{{ gap.area }} / {{ gap.resource }}</b>
            <p>{{ gap.reason || "Collection incomplete" }}</p>
            <small
              >{{ gap.status }} ·
              {{ formatAdvisorTime(gap.collectedAt) }}</small
            >
          </div>
        </section>
        <section v-if="tab === 'Evidence'" class="detail-section">
          <h3>Rule & freshness</h3>
          <DetailFields
            :items="[
              ['Rule', selected.ruleId],
              ['Freshness', selected.freshness],
              ['Implementation', selected.implementation],
              ['Assessment', selected.assessment],
            ]"
          />
          <details class="raw-resource">
            <summary>Inspect raw assessment</summary>
            <pre>{{ JSON.stringify(selected, null, 2) }}</pre>
          </details>
        </section>
        <section class="detail-section">
          <h3>Continue inspection</h3>
          <button class="subtle-button" @click="emit('navigate', nextPage)">
            Open {{ nextLabel }} ›
          </button>
        </section>
      </template>
      <template #footer>Deterministic assessment · snapshot evidence</template>
    </InspectorPane>
  </div>
</template>
