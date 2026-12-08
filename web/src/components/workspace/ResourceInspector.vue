<script setup lang="ts">
import { computed, ref, watch } from "vue";
import type { Resource, Snapshot, Graph } from "../../runtime/types";
import { inventoryModel } from "../../domain/inventory.js";
import {
  identity,
  desired,
  workloadPods,
  imageNames,
  shortImage,
  resourceEvents,
  ownedBy,
} from "../../domain/workspace";
import InspectorPane from "./InspectorPane.vue";
import DetailFields from "./DetailFields.vue";
import LightModel from "./LightModel.vue";
const props = defineProps<{
  resource: Resource;
  snapshot: Snapshot;
  graph?: Graph;
  missing?: boolean;
}>();
const emit = defineEmits<{ close: []; select: [value: Resource] }>();
const tab = ref("Overview");
watch(
  () => identity(props.resource),
  () => (tab.value = "Overview"),
);
const model = computed(() => inventoryModel(props.snapshot, {}, "all", []));
const pod = computed(() => props.resource.kind === "Pod");
const workload = computed(() => model.value.isWorkload(props.resource));
const containers = computed(() => [
  ...(props.resource.containers || []),
  ...(props.resource.initContainers || []).map((c: Resource) => ({
    ...c,
    init: true,
  })),
]);
const relations = computed(() => {
  const r = props.resource,
    k = props.snapshot.kubernetes || {},
    result: { resource: Resource; label: string }[] = [];
  for (const owner of r.ownerReferences || [])
    result.push({
      resource: { ...owner, namespace: owner.namespace || r.namespace },
      label: "Owner reference",
    });
  if (workload.value) {
    for (const child of (k.workloads || []).filter((c: Resource) =>
      ownedBy(c, r),
    ))
      result.push({ resource: child, label: "Owned by controller" });
    for (const p of workloadPods(props.snapshot, r))
      result.push({ resource: p, label: "Resolved ownership" });
    for (const config of model.value.configRefsForWorkload(r))
      result.push({ resource: config, label: "Template reference" });
  }
  const labels = r.selector || r.labels;
  if (labels)
    for (const service of k.services || [])
      if (
        service.namespace === r.namespace &&
        Object.keys(service.selector || {}).length &&
        Object.entries(service.selector).every(
          ([key, value]) => labels[key] === value,
        )
      )
        result.unshift({ resource: service, label: "Selector match" });
  return result;
});
const fields = computed(() =>
  pod.value
    ? [
        ["Phase", props.resource.phase],
        ["Node", props.resource.nodeName],
        ["Service account", props.resource.serviceAccountName],
        ["Pod IP", props.resource.podIp],
        [
          "Images",
          imageNames(props.resource).map(shortImage).join(", ") || undefined,
        ],
      ]
    : workload.value
      ? [
          [
            "Desired / ready",
            `${desired(props.resource) ?? "—"} / ${props.resource.readyReplicas ?? "—"}`,
          ],
          [
            "Strategy",
            props.resource.strategy || props.resource.updateStrategy,
          ],
          ["Schedule", props.resource.schedule],
          [
            "Images",
            imageNames(props.resource).map(shortImage).join(", ") || undefined,
          ],
          ["Service account", props.resource.serviceAccountName],
        ]
      : Object.entries(props.resource)
          .filter(
            ([key, value]) =>
              !["uid", "kind", "apiVersion", "name", "namespace"].includes(
                key,
              ) && ["string", "number", "boolean"].includes(typeof value),
          )
          .slice(0, 12),
);
const events = computed(() => resourceEvents(props.snapshot, props.resource));
const firstContainer = computed(() => props.resource.containers?.[0]);
</script>
<template>
  <InspectorPane
    :kind="resource.kind || 'Resource'"
    :title="
      resource.name ||
      resource.image ||
      resource.field ||
      resource.instanceId ||
      'Resource details'
    "
    :subtitle="
      [resource.namespace || 'Cluster scope', resource.apiVersion]
        .filter(Boolean)
        .join(' / ')
    "
    :tabs="['Overview', 'Config', 'Events', 'Relations']"
    v-model:tab="tab"
    @close="emit('close')"
  >
    <template #status
      ><span
        class="badge"
        :class="{
          amber: resource.phase === 'Pending' || resource.phase === 'Failed',
        }"
        ><i></i
        >{{
          pod
            ? resource.deletionTimestamp
              ? "Terminating"
              : resource.phase || "Unknown"
            : workload
              ? `${resource.readyReplicas ?? "—"} / ${desired(resource) ?? "—"} ready`
              : "Recorded"
        }}</span
      ></template
    >
    <p v-if="missing" class="notice">
      Selection no longer in this snapshot. Select another resource.
    </p>
    <template v-else>
      <template v-if="tab === 'Overview' || tab === 'Relations'">
        <section class="detail-section">
          <h3>Relationships<small>Declared / resolved</small></h3>
          <button
            v-for="(item, index) in tab === 'Overview'
              ? relations.slice(0, 4)
              : relations"
            :key="identity(item.resource) + index"
            class="relation-row"
            @click="emit('select', item.resource)"
          >
            <LightModel :kind="item.resource.kind || 'Resource'" />
            <div>
              <b>{{ item.resource.name }}</b
              ><small>{{ item.resource.kind }} · {{ item.label }}</small>
            </div>
            <span>›</span>
          </button>
          <p v-if="!relations.length" class="fineprint">
            No relationships recorded for this resource.
          </p>
          <button
            v-if="tab === 'Overview' && relations.length > 4"
            class="subtle-button"
            @click="tab = 'Relations'"
          >
            View all {{ relations.length }} relationships
          </button>
        </section>
        <section v-if="tab === 'Relations' && workload" class="detail-section">
          <h3>Workload dependencies</h3>
          <div
            class="legacy-dependencies"
            v-html="model.workloadDetailHTML(resource)"
          ></div>
        </section>
      </template>
      <template v-if="tab === 'Overview'">
        <section class="detail-section">
          <h3>Runtime summary</h3>
          <DetailFields :items="fields" />
        </section>
        <section class="detail-section">
          <h3>
            Resource configuration<small>{{
              firstContainer?.name || "Not collected"
            }}</small>
          </h3>
          <div class="config-values">
            <div>
              <label>CPU request</label
              ><b>{{ firstContainer?.resources?.["requests.cpu"] ?? "—" }}</b>
            </div>
            <div>
              <label>Memory limit</label
              ><b>{{ firstContainer?.resources?.["limits.memory"] ?? "—" }}</b>
            </div>
          </div>
          <p class="fineprint">Declared per container · usage unavailable</p>
        </section>
        <section class="detail-section">
          <h3>Evidence</h3>
          <p class="fineprint">
            Snapshot · {{ snapshot.collectedAt || "Not recorded"
            }}<br />Ownership and selectors describe configuration, not observed
            traffic.
          </p>
        </section>
      </template>
      <template v-if="tab === 'Config'">
        <section class="detail-section">
          <h3>Identity</h3>
          <DetailFields
            :items="[
              ['API version', resource.apiVersion],
              ['Kind', resource.kind],
              ['Namespace', resource.namespace],
              ['UID', resource.uid],
            ]"
          />
        </section>
        <section
          v-for="(c, index) in containers"
          :key="index"
          class="detail-section"
        >
          <h3>{{ c.init ? "Init container" : "Container" }} · {{ c.name }}</h3>
          <DetailFields
            :items="[
              ['Image', c.image],
              ['State', c.state],
              ['Ready', c.ready],
              ['Restarts', c.restartCount],
              ...Object.entries(c.resources || {}),
            ]"
          />
        </section>
        <section class="detail-section">
          <h3>Scheduling & rollout</h3>
          <DetailFields
            :items="[
              ['Strategy', resource.strategy || resource.updateStrategy],
              ['Service account', resource.serviceAccountName],
              ['Runtime class', resource.runtimeClassName],
              ['Desired', desired(resource)],
            ]"
          />
        </section>
      </template>
      <template v-if="tab === 'Events'"
        ><section class="detail-section">
          <h3>Resource events</h3>
          <article
            v-for="(event, index) in events"
            :key="index"
            class="evidence-block"
          >
            <b>{{ event.reason }}</b>
            <p>{{ event.message || event.note }}</p>
            <small
              >{{ event.type }} ·
              {{
                event.lastTimestamp || event.eventTime || "Time not recorded"
              }}</small
            >
          </article>
          <p v-if="!events.length" class="fineprint">
            No resource-scoped Kubernetes events were collected. This does not
            mean no events occurred.
          </p>
        </section></template
      >
      <details class="detail-section raw-resource">
        <summary>Inspect raw resource</summary>
        <pre>{{ JSON.stringify(resource, null, 2) }}</pre>
      </details>
    </template>
  </InspectorPane>
</template>
