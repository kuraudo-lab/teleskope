// @vitest-environment happy-dom
import { mount } from "@vue/test-utils";
import { expect, it } from "vitest";
import ResourcePage from "../ResourcePage.vue";
import AdvisorPage from "../AdvisorPage.vue";
import EksOverview from "./EksOverview.vue";
import type { Snapshot } from "../../runtime/types";
it("refreshes selected inventory identity, and marks deletion without showing a replacement as the old object", async () => {
  const r = {
    kind: "Deployment",
    apiVersion: "apps/v1",
    name: "api",
    namespace: "app",
    uid: "original",
    replicas: 2,
    readyReplicas: 1,
  };
  const snapshot: Snapshot = { kubernetes: { workloads: [r] } };
  const wrapper = mount(ResourcePage, {
    props: { page: "workloads", snapshot, projection: {}, namespace: "all" },
  });
  expect(wrapper.find(".inspector-head h2").text()).toBe("api");
  await wrapper.setProps({
    snapshot: { kubernetes: { workloads: [{ ...r, readyReplicas: 2 }] } },
  });
  expect(wrapper.find(".inspector .status-row").text()).toContain("2 / 2");
  await wrapper.setProps({
    snapshot: {
      kubernetes: {
        workloads: [{ ...r, uid: "replacement", readyReplicas: 0 }],
      },
    },
  });
  expect(wrapper.find(".inspector").text()).toContain(
    "Selection no longer in this snapshot",
  );
  await wrapper.find(".resource-name").trigger("click");
  expect(wrapper.find(".inspector .status-row").text()).toContain("0 / 2");
  wrapper.unmount();
});
it("keeps assessment and coverage separate and retires a removed selected finding", async () => {
  const f = {
    key: "networking.gateway",
    scope: "cluster",
    assessment: "unknown",
    coverage: "partial",
    evidence: [],
    constraints: ["Collection incomplete"],
  };
  const wrapper = mount(AdvisorPage, {
    props: { report: { capabilities: [f] } },
  });
  expect(wrapper.find(".inspector .status-row").text()).toBe("Unknown");
  expect(wrapper.find(".risk-split").text()).toContain("partial");
  await wrapper.setProps({ report: { capabilities: [] } });
  expect(wrapper.find(".inspector").text()).toContain(
    "no longer in this report",
  );
  wrapper.unmount();
});
it("does not let ACTIVE hide add-on issues or missing coverage and preserves removed EKS scope", async () => {
  const snapshot: Snapshot = {
    eks: {
      cluster: { name: "demo", status: "ACTIVE" },
      nodegroups: [{ name: "general", status: "UPDATING" }],
      addons: [
        {
          name: "vpc-cni",
          status: "ACTIVE",
          issues: [{ code: "InsufficientFreeAddresses" }],
        },
      ],
    },
  };
  const wrapper = mount(EksOverview, {
    props: { snapshot, advisor: {}, projection: {} },
  });
  expect(wrapper.find(".addon-row .badge").text()).toBe("Health issue");
  expect(wrapper.find(".coverage-row").text()).toContain("Unknown");
  await wrapper.setProps({
    snapshot: {
      ...snapshot,
      coverage: [
        { area: "eks", resource: "DescribeCluster", status: "complete" },
        {
          area: "ec2",
          resource: "DescribeInstances",
          status: "error",
          reason: "AccessDenied",
        },
      ],
    },
  });
  expect(wrapper.findAll(".coverage-row")[1].text()).toContain("Incomplete");
  expect(wrapper.text()).toContain("AccessDenied");
  await wrapper.setProps({
    snapshot: {
      ...snapshot,
      coverage: [
        { area: "eks", resource: "DescribeCluster", status: "complete" },
      ],
    },
  });
  expect(wrapper.findAll(".coverage-row")[1].text()).toContain("Unknown");
  await wrapper.findAll(".map-object")[1].trigger("click");
  await wrapper.setProps({
    snapshot: { ...snapshot, eks: { ...snapshot.eks, nodegroups: [] } },
  });
  expect(wrapper.find(".inspector").text()).toContain(
    "no longer in the snapshot",
  );
  wrapper.unmount();
});
