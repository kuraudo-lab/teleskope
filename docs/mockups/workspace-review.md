# Workspace mock review — Inventory, Advisor, Node watch, EKS

Static design proposal using synthetic `demo-eks` data. Entry: `web/workspace-review.html`.
With the web Vite server running, open `/workspace-review.html#inventory`; the other routes are `#advisor`, `#watch`, and `#eks`.

The four pages extend the approved Explore visual language: narrow navigation, compact spacing, shallow shared models, restrained color, and contextual details. The existing Explore top view and spatial 3D view remain part of the product.

| Page | Proposed focus | Existing semantics retained |
| --- | --- | --- |
| Inventory | Integrated search/namespace controls, controller and Pod lists, selected-resource inspector | Declared resource requests/limits are not utilization. Deployment ownership traverses ReplicaSets; StatefulSet and DaemonSet own Pods directly. |
| Advisor | Prioritized assessment list, evidence and interpretation in the inspector | Attention, Unknown and Supported remain distinct. Collection gaps are independent of assessment status. |
| Node watch | Compact node array grouped by nodegroup, target comparison, scaling activity | Readiness, scheduling, template matching and AWS lifecycle remain separate. Cordon does not establish draining. Bound non-terminal Pod counts include terminating Pods. |
| EKS | Selectable cluster/nodegroup structure, add-ons, collection coverage | Structure links describe configuration, not observed traffic. Control-plane ACTIVE is not an overall cluster health judgment. |

Inventory demonstrates Workloads as the shared list/detail pattern. Nodes, Network, Storage, Security, Policies, Images, CRDs and EKS subsection entries illustrate the navigation hierarchy; they are not additional completed page mocks.

## Review interactions

- Switch the four main pages and follow connected-view buttons.
- Search Inventory, Advisor or Node watch; filter Inventory by namespace and Advisor by assessment.
- Switch Controllers/Pods; select individual resources, assessments, nodes or EKS scopes.
- Toggle the inspector with `选中状态 / 总览状态` and read page-specific `设计说明`.
- Detail tabs, most sidebar subsection entries and raw-resource links are static design elements. Explore remains a labeled integration intent in this standalone review.

All values are examples, not a diagnosis of a connected cluster. In this example there are 12 nodes: 10 match the target template, of which 9 are Ready; 11 nodes are Ready overall, including one cordoned node. The 9/12 indicator is explicitly Ready-on-target, not upgrade completion.

## Validation

Checked all four pages at 1440px desktop and 390px mobile widths, including screenshots, search/empty results, filtering, exact Pod selection, ownership display, inspector toggle and connected-view navigation. The self-contained exported HTML runs with HTTP(S) blocked, with no script errors or external requests. Production components and API behavior are unchanged by these mock files.
