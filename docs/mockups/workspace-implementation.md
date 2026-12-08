# Implemented workspace pages

The approved four-page mock in [workspace-review.md](workspace-review.md) is implemented in the production Vue application. All values come from the report store and existing snapshot / Advisor / EKS projections; no mock values are imported into the application.

- Shared shell: 57px header, 184px navigator, 292px inspector, reviewed colors, spacing and shallow canvas models. Mobile navigation exposes every subsection and moves details below the content; light mode retains the same geometry.
- Inventory: integrated namespace and text filters, Controllers/Pods tabs, exact resource selection, declared configuration, ownership links, events and raw fields. Other inventory and EKS subsections share the list/detail layout while retaining their original columns under category tabs.
- Advisor: assessment list, independent assessment/coverage counts, domain and status filters, source fields, collection gaps, constraints and rule/freshness details. Contextual navigation opens the relevant resource view.
- Node watch: compact grouped node tiles, explicit readiness/scheduling/template signals, target comparison, instance details, bound Pods, source evidence and ASG activity. Workload continuity/PDB observations and unregistered instances remain available as expandable sections.
- EKS overview: data-driven cluster/nodegroup structure, add-on issues, collection coverage and configuration inspector. Details expand to the existing overview projection and raw fields. Missing EC2/Auto Scaling coverage is Unknown; incomplete provider operations are not hidden by complete EKS collection.
- Explore integration: “Open in Explore” selects and focuses the same resource. Existing Top, Spatial and classic graph modes, source semantics, reduced-motion behavior and saved camera state remain available.

## Data-dependent differences from the static mock

The snapshot schema stores Pod phase and container readiness but not a Pod Ready condition. Inventory therefore labels the observed count **Running Pods**, explicitly distinguishing phase from Pod readiness. Requested CPU and memory limits identify the actual container and use `—` when absent. Short image references keep list cells readable; Config, tooltips and raw records retain the full reference.

Assessment, nodegroup, namespace, Pod and add-on counts reflect the current report. Missing values and collection gaps are not replaced with the sample mock’s healthy values. A removed selected object remains marked as missing rather than silently resolving to a new object with the same name.

## Validation

- Production typecheck and Vite build; embedded JS/CSS and both generated demo reports updated.
- 38 frontend unit tests, including ownership/UID matching, publication updates/deletions and cross-provider coverage.
- Full 35-test Playwright suite passed; affected report/workspace checks repeated after final refinements. Checks cover desktop/mobile geometry, filters, details, navigation, exports, analysis, offline behavior and existing Explore 3D behavior.
- Go test/vet and snapshot sanitizer checks.

Browser fixture preparation now builds the binary and regenerates offline reports before testing, preventing stale embedded assets from being tested accidentally.
