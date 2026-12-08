<script setup lang="ts">
import { computed, ref } from "vue";
import type { Resource, Snapshot } from "../../runtime/types";
import { nodeWatch } from "../../domain/node-watch";
import { inventoryModel } from "../../domain/inventory.js";
import LightModel from "./LightModel.vue";
import StatsStrip from "./StatsStrip.vue";
import InspectorPane from "./InspectorPane.vue";
import DetailFields from "./DetailFields.vue";
import ResourceTable from "../ResourceTable.vue";
const props = defineProps<{
  snapshot: Snapshot;
  advisor: Record<string, any>;
  projection: Record<string, any>;
}>();
const emit = defineEmits<{ navigate: [page: string] }>();
const chosen = ref("cluster"),
  tab = ref("Overview"),
  closed = ref(false);
const eks = computed(() => props.snapshot.eks || {}),
  cluster = computed(() => eks.value.cluster || {}),
  infra = computed(() => eks.value.infrastructure || {});
const groups = computed<Resource[]>(() => eks.value.nodegroups || []),
  addons = computed<Resource[]>(() => eks.value.addons || []);
const model = computed(() => nodeWatch(props.snapshot));
const zones = computed(
  () =>
    [
      ...new Set(
        [
          ...(infra.value.subnets || []).map(
            (s: Resource) => s.availabilityZone,
          ),
          ...model.value.nodes.map((n) =>
            n.az === "AZ unknown" ? null : n.az,
          ),
        ].filter(Boolean),
      ),
    ] as string[],
);
const findings = computed(() => props.advisor.capabilities || []);
const attention = computed(
  () =>
    findings.value.filter((f: Resource) => f.assessment === "unsupported")
      .length,
);
const unknown = computed(
  () =>
    findings.value.filter((f: Resource) => f.assessment === "unknown").length,
);
const isCluster = computed(() => chosen.value === "cluster");
const selected = computed(() =>
  isCluster.value
    ? cluster.value
    : groups.value.find((g) => g.name === chosen.value),
);
const selectedNodes = computed(() =>
  model.value.nodes.filter((n) => isCluster.value || n.group === chosen.value),
);
function select(name: string) {
  chosen.value = name;
  closed.value = false;
  tab.value = "Overview";
}
const ready = (name: string) =>
  model.value.nodes.filter(
    (n) => n.group === name && n.state === "ready" && n.target === "match",
  ).length;
const observed = (name: string) =>
  model.value.nodes.filter((n) => n.group === name).length;
const verified = (name: string) =>
  model.value.nodes.some((n) => n.group === name && n.target !== "unknown");
const columns = computed(() => Math.min(3, Math.max(1, groups.value.length)));
const mapHeight = computed(() =>
  Math.max(290, 190 + Math.ceil(groups.value.length / columns.value) * 100),
);
function groupPoint(i: number) {
  return {
    x: (((i % columns.value) + 0.5) * 800) / columns.value,
    y: 182 + Math.floor(i / columns.value) * 100,
  };
}
const stats = computed(() => [
  {
    label: "Kubernetes version",
    value: cluster.value.version || "—",
    note: `Control plane · ${cluster.value.platformVersion || "Platform not collected"}`,
  },
  {
    label: "Managed nodegroups",
    value: groups.value.length,
    note: `${model.value.nodes.length} observed nodes`,
  },
  {
    label: "Availability zones",
    value: zones.value.length || "—",
    note: "Observed subnet / node zones",
  },
  {
    label: "Needs attention",
    value: attention.value,
    note: "Advisor assessments",
    tone: "amber",
  },
]);
const coverage = computed(() => {
  const records = props.snapshot.coverage || [];
  return [
    {
      label: "Core Kubernetes resources",
      required: ["Nodes", "Pods"],
      items: records.filter(
        (r) =>
          r.area === "kubernetes" &&
          !/Gateway|HTTPRoute|GRPCRoute|TCPRoute|TLSRoute|UDPRoute|ReferenceGrant/.test(
            r.resource || "",
          ),
      ),
    },
    {
      label: "EKS / EC2 / Auto Scaling",
      required: [
        "DescribeCluster",
        "Nodegroups",
        "Addons",
        "DescribeInstances",
        "DescribeAutoScalingGroups",
      ],
      items: records.filter((r) =>
        ["eks", "ec2", "autoscaling"].includes(r.area),
      ),
    },
    {
      label: "Gateway API",
      required: ["GatewayClasses", "Gateways"],
      items: records.filter(
        (r) =>
          r.area === "kubernetes" &&
          /Gateway|HTTPRoute|GRPCRoute|TCPRoute|TLSRoute|UDPRoute|ReferenceGrant/.test(
            r.resource || "",
          ),
      ),
    },
  ].map((g) => {
    const missing = g.required.filter(
      (resource) => !g.items.some((item) => item.resource === resource),
    );
    return {
      ...g,
      missing,
      status: g.items.some((item) => item.status !== "complete")
        ? "Incomplete"
        : missing.length
          ? "Unknown"
          : "Complete",
    };
  });
});

const endpoint = computed(() =>
  typeof cluster.value.vpc?.endpointPrivateAccess === "boolean" &&
  typeof cluster.value.vpc?.endpointPublicAccess === "boolean"
    ? [
        cluster.value.vpc.endpointPrivateAccess ? "Private" : "",
        cluster.value.vpc.endpointPublicAccess ? "Public" : "",
      ]
        .filter(Boolean)
        .join(" + ") || "Disabled"
    : "Not collected",
);
const info = computed(
  () =>
    (isCluster.value
      ? [
          ["Kubernetes version", cluster.value.version],
          ["Platform version", cluster.value.platformVersion],
          ["Endpoint access", endpoint.value],
          ["Authentication", cluster.value.accessConfig?.authenticationMode],
          [
            "Secrets encryption",
            cluster.value.encryption?.some((e: Resource) =>
              e.resources?.includes("secrets"),
            )
              ? "KMS configured"
              : "Not recorded",
          ],
        ]
      : [
          [
            "Desired / observed",
            `${selected.value?.desiredSize ?? "—"} / ${selectedNodes.value.length}`,
          ],
          ["Capacity", selected.value?.capacityType],
          ["Instance types", selected.value?.instanceTypes?.join(", ")],
          ["Nodegroup template", selected.value?.launchTemplateVersion],
          [
            "Ready on ASG target",
            verified(chosen.value)
              ? `${ready(chosen.value)} / ${observed(chosen.value)}`
              : "Not verifiable",
          ],
        ]) as (string | number | undefined)[][],
);
const projectionTable = computed(
  () =>
    inventoryModel(props.snapshot, props.projection, "all", [
      "eksOverviewTable",
    ]).tables.eksOverviewTable,
);
</script>
<template>
  <div class="workspace-page" data-section="eks">
    <main class="eks-main">
      <div class="page-head">
        <div>
          <div class="eyebrow">AWS / ELASTIC KUBERNETES SERVICE</div>
          <h1>Cluster overview</h1>
          <p>Connect control plane, compute and collection coverage.</p>
        </div>
        <button class="head-action" @click="emit('navigate', 'eks-node-watch')">
          Open Node watch ›
        </button>
      </div>
      <StatsStrip :items="stats" /><slot name="analysis" />
      <p v-if="!cluster.name" class="notice">
        EKS cluster configuration was not collected. Kubernetes inventory
        remains available.
      </p>
      <section class="box map-box">
        <div class="box-head">
          <h2>Cluster structure</h2>
          <small>Scope and configuration · not traffic</small>
        </div>
        <div class="cluster-map" :style="{ height: mapHeight + 'px' }">
          <svg
            :viewBox="`0 0 800 ${mapHeight}`"
            preserveAspectRatio="none"
            aria-hidden="true"
          >
            <g fill="none" stroke="currentColor" stroke-width="1">
              <path
                v-for="(g, i) in groups"
                :key="g.name"
                :d="`M400 69V118H${groupPoint(i).x}V${groupPoint(i).y - 18}`"
              />
              <path
                v-if="groups.length"
                :d="`M${groupPoint(0).x} ${mapHeight - 80}V${mapHeight - 53}H${groupPoint(Math.min(columns - 1, groups.length - 1)).x}V${mapHeight - 80}`"
                stroke-dasharray="3 5"
              />
            </g>
          </svg>
          <span class="map-label" style="left: 5%; top: 19px"
            >VPC · {{ cluster.vpc?.vpcId || "Not collected" }}</span
          ><button
            class="map-object"
            :class="{ active: isCluster && !closed }"
            style="left: 50%; top: 67px"
            @click="select('cluster')"
          >
            <LightModel kind="Cluster" family="Compute" /><span
              ><b>{{ cluster.name || "Cluster not collected" }}</b
              ><small
                >Control plane · {{ cluster.status || "Unknown" }}</small
              ></span
            ></button
          ><span class="map-label compute-label" style="left: 39%; top: 116px"
            >MANAGED COMPUTE</span
          >
          <button
            v-for="(g, i) in groups"
            :key="g.name"
            class="map-object"
            :class="{ active: chosen === g.name && !closed }"
            :style="{
              left: groupPoint(i).x / 8 + '%',
              top: groupPoint(i).y + 'px',
            }"
            @click="select(g.name || '')"
          >
            <LightModel
              kind="Nodegroup"
              family="Compute"
              :color="i % 2 ? '#9dbce9' : '#9cdec7'"
            /><span
              ><b :title="g.name">{{ g.name }}</b
              ><small
                >{{ observed(g.name || "") }} nodes ·
                {{
                  verified(g.name || "")
                    ? ready(g.name || "") + " ready on target"
                    : "target unknown"
                }}</small
              ></span
            >
          </button>
          <p v-if="!groups.length" class="map-empty">
            No managed nodegroups observed.
          </p>
          <div class="az-row">
            <span v-for="zone in zones" :key="zone">{{ zone }}</span
            ><span v-if="!zones.length">Availability zones not collected</span>
          </div>
        </div>
        <div class="diagram-caption">
          Select a cluster or nodegroup to inspect its recorded configuration.
        </div>
      </section>
      <div class="eks-grid">
        <section class="box">
          <div class="box-head">
            <h2>Managed add-ons</h2>
            <button class="text-action" @click="emit('navigate', 'eks-addons')">
              {{ addons.length }} recorded ›
            </button>
          </div>
          <div class="box-body">
            <button
              v-for="addon in addons"
              :key="addon.name"
              class="addon-row"
              @click="emit('navigate', 'eks-addons')"
            >
              <LightModel
                :kind="addon.name === 'coredns' ? 'Deployment' : 'DaemonSet'"
                :color="addon.issues?.length ? '#d3b082' : '#9dbce9'"
              />
              <div>
                <b>{{ addon.name }}</b
                ><small>{{ addon.version || "Version not collected" }}</small>
              </div>
              <span
                class="badge"
                :class="{
                  amber: addon.issues?.length || addon.status !== 'ACTIVE',
                }"
                ><i></i
                >{{
                  addon.issues?.length
                    ? "Health issue"
                    : addon.status || "Unknown"
                }}</span
              >
            </button>
            <p v-if="!addons.length" class="fineprint">
              No managed add-ons recorded in this snapshot.
            </p>
          </div>
        </section>
        <section class="box">
          <div class="box-head">
            <h2>Collection coverage</h2>
            <small>Source state</small>
          </div>
          <div class="box-body">
            <details v-for="c in coverage" :key="c.label">
              <summary
                class="coverage-row"
                :class="{ partial: c.status !== 'Complete' }"
              >
                <i class="coverage-dot"></i><span>{{ c.label }}</span
                ><span>{{ c.status }}</span>
              </summary>
              <div
                v-for="(item, index) in c.items"
                :key="index"
                class="coverage-item"
              >
                {{ item.resource }} · {{ item.status
                }}<small>{{ item.reason || "" }}</small>
              </div>
              <p v-if="c.missing.length" class="fineprint">
                Coverage not recorded: {{ c.missing.join(", ") }}
              </p>
              <p v-if="!c.items.length" class="fineprint">
                No collection coverage recorded.
              </p>
            </details>
            <p class="fineprint">
              Coverage describes collection, not cluster health.<br />Last
              snapshot: {{ snapshot.collectedAt || "Not recorded" }}
            </p>
          </div>
        </section>
      </div>
      <div class="cluster-inline-note">
        <span
          >{{ attention }} assessments need inspection ·
          {{ unknown }} capabilities remain unknown</span
        ><button @click="emit('navigate', 'advisor')">
          Review in Advisor ›
        </button>
      </div>
      <div class="page-footer">
        <span>Snapshot · {{ snapshot.collectedAt || "Not recorded" }}</span
        ><span>Read-only inventory</span>
      </div>
    </main>
    <InspectorPane
      v-if="!closed"
      :kind="isCluster ? 'EKS cluster' : 'Managed nodegroup'"
      :title="selected?.name || 'Selection unavailable'"
      :subtitle="`AWS / ${snapshot.aws?.region || 'Region not collected'}`"
      :tabs="['Overview', 'Network', 'Identity']"
      v-model:tab="tab"
      @close="closed = true"
    >
      <template #status
        ><span
          class="badge"
          :class="{ amber: selected?.status && selected.status !== 'ACTIVE' }"
          ><i></i>{{ selected?.status || "Unknown" }}</span
        ></template
      >
      <p v-if="!selected" class="notice">
        This nodegroup is no longer in the snapshot. Select another scope.
      </p>
      <template v-else
        ><section v-if="tab === 'Overview'" class="detail-section">
          <h3>{{ isCluster ? "Control plane" : "Compute configuration" }}</h3>
          <DetailFields :items="info" />
        </section>
        <section
          v-if="tab === 'Overview' || tab === 'Network'"
          class="detail-section"
        >
          <h3>Network scope</h3>
          <DetailFields
            :items="[
              ['VPC', cluster.vpc?.vpcId],
              [
                'Subnets',
                isCluster
                  ? cluster.vpc?.subnetIds?.length
                  : selected.subnets?.length,
              ],
              ['Availability zones', zones.join(' / ') || undefined],
              ['IP family', cluster.network?.ipFamily],
            ]"
          /><template v-if="tab === 'Network'"
            ><DetailFields
              :items="[
                ['Endpoint', cluster.endpoint],
                [
                  'Public access CIDRs',
                  cluster.vpc?.publicAccessCidrs?.join(', '),
                ],
                [
                  'Control-plane security group',
                  cluster.vpc?.clusterSecurityGroupId,
                ],
                ['Service IPv4 CIDR', cluster.network?.serviceIpv4Cidr],
              ]"
            /><button
              class="subtle-button"
              @click="emit('navigate', 'eks-network')"
            >
              Inspect network resources ›
            </button></template
          >
        </section>
        <section v-if="tab === 'Overview'" class="detail-section">
          <h3>Connected resources</h3>
          <button
            class="relation-row"
            @click="
              isCluster ? emit('navigate', 'eks-compute') : select('cluster')
            "
          >
            <LightModel
              :kind="isCluster ? 'Nodegroup' : 'Cluster'"
              family="Compute"
              color="#90c6d8"
            />
            <div>
              <b>{{
                isCluster ? `${groups.length} managed nodegroups` : cluster.name
              }}</b
              ><small>{{
                isCluster
                  ? "Observed compute configuration"
                  : "EKS cluster · parent scope"
              }}</small>
            </div>
            <span>›</span></button
          ><button
            class="relation-row"
            @click="emit('navigate', 'eks-security')"
          >
            <LightModel
              kind="ServiceAccount"
              family="Identity"
              color="#b7a5df"
            />
            <div>
              <b>Pod Identity</b
              ><small
                >{{ eks.podIdentityAssociations?.length || 0 }} recorded
                associations</small
              >
            </div>
            <span>›</span>
          </button>
        </section>
        <section v-if="tab === 'Identity'" class="detail-section">
          <h3>Identity configuration</h3>
          <DetailFields
            :items="[
              ['ARN', selected.arn],
              ['IAM role', selected.roleArn || selected.nodeRoleArn],
              ['Authentication', cluster.accessConfig?.authenticationMode],
              ['OIDC issuer', cluster.oidcIssuer],
              ['Created at', selected.createdAt],
            ]"
          /><button
            class="subtle-button"
            @click="emit('navigate', 'eks-security')"
          >
            Inspect access & identity ›
          </button>
        </section>
        <section class="detail-section">
          <h3>Evidence</h3>
          <p class="fineprint">
            AWS API · recorded snapshot<br />ACTIVE describes the selected
            resource state. It is not an overall workload-health verdict.
          </p>
        </section>
        <details class="detail-section raw-resource">
          <summary>Inspect AWS resource configuration</summary>
          <pre>{{ JSON.stringify(selected, null, 2) }}</pre>
          <ResourceTable
            v-if="isCluster && projectionTable"
            v-bind="projectionTable"
          />
        </details>
      </template>
    </InspectorPane>
  </div>
</template>
