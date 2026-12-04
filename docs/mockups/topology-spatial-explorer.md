# Spatial explorer interaction mock

Open `topology-spatial-explorer.html` directly in a browser. No build, network dependency, or backend is required. For local serving, run `python3 -m http.server 4173 --bind 127.0.0.1 --directory docs/mockups` from the repository root.

This standalone 2.5D Canvas prototype explores spatial navigation without changing the production topology view. It contains a synthetic EKS snapshot with three namespaces, 18 workloads/services, and 36 pods. It is not connected to a cluster; status and relationships are demo data.

- Drag to pan, Shift-drag to orbit, scroll to zoom around the pointer.
- Zoom above 125% to reveal pods; select a workload to reveal its pods at any zoom.
- Click a resource for details and its one-hop ownership/selector relations. Double-click or use Focus resource to center it.
- Select a relationship in the inspector to traverse; Back retraces selections.
- Search by resource name, kind, or namespace. Namespace buttons focus and filter an island.
- Spatial / Top view change the camera. Fit all clears namespace and health filtering and restores the overview.
- Keyboard: arrow keys pan, Q/E orbit, +/- zoom, 0 fits all, Escape clears selection. Search and relationship buttons provide a DOM navigation alternative to canvas picking.
- Narrow screens use a Resources toggle; reduced-motion settings disable camera interpolation.

The overview deliberately has no relationship edges. Selecting a resource reveals only its one-hop relations; selector matches are labeled resolved, not observed traffic. Namespace platforms convey containment, not connectivity.

Limitations: mock-scale renderer, no live data, no large-graph performance claim, no touch pinch gesture, and no production integration. Label decluttering and full accessibility review remain follow-up work before adopting this renderer.

Resource silhouettes: Deployment uses a three-capsule replica group, Service a radial network hub, StatefulSet a layered storage cylinder, and Pod a single capsule. These are type symbols: the three Deployment units do not encode actual replica counts, and the Service arms do not encode graph edges. Actual counts and relationships remain in the inspector. Models use world-coordinate geometry and preserve their silhouettes when orbiting or switching to top view.

The selected-resource inspector includes Overview, Config, Events, and Relations sections in a scrollable panel with a persistent resource header. Content differs for workloads, Services, and Pods. Synthetic CPU/memory sparklines include request budgets; Pending Pods have no usage samples and Services have endpoint configuration instead of invented traffic metrics. Findings link to the affected Pod. Configuration includes identity, labels, image, probes, resource requests/limits, rollout or scheduling, and StatefulSet storage. All data is explicitly marked synthetic; no runtime telemetry is claimed.
