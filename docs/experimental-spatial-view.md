# Experimental spatial explorer

The Overview toolbar includes **Enable spatial (experimental)**. It is off by default. The **EXPERIMENTAL · ON** badge in the spatial header immediately remounts the existing topology view, including its URL-based search, projection and camera settings. The preference is stored under `teleskope.experimental.spatial` in browser local storage; if storage is blocked, switching still works for the current page. No server or cluster setting changes.

The implementation follows the approved [interactive mock](mockups/topology-spatial-explorer.html): dark namespace platforms, type-specific resource silhouettes, pan/orbit/zoom, progressive resource reveal, one-hop relations, neighbor traversal and a scrollable four-section inspector. Experimental mode replaces the entire report navbar and toolbar with the mock’s 68px Teleskope header, Workspace / Spatial explorer breadcrumb, experiment badge and source label. The canvas fills the remaining viewport without outer margins. The badge switches back to classic mode. Classic namespace/resource filters and page navigation are restored on exit; their hidden state does not constrain spatial browsing. The spatial workspace keeps its own dark palette even when the report uses the light theme.

## Interaction

- Drag to pan; Shift-drag or Q/E to orbit; wheel or +/- to zoom around the pointer.
- Select a resource for details; double-click or Focus resource to center it.
- Overview initially shows primary resources. Zoom past 125% reveals supporting resources and Pods. Search lists all matching graph resources regardless of zoom.
- Use the namespace islands and resource search to narrow the view.
- Following an explicit relationship can reveal its selected object and one-hop context across the overview filters.
- Follow Relations to traverse the actual graph; Back returns to previous selections. Fit all resets the camera and local filters.
- Top view changes projection. Keyboard arrows pan a focused canvas; Escape clears selection. Search results, detail tabs and relationship buttons work with the keyboard.
- On narrow screens, Resources opens the navigator and details appear in a bottom panel. Camera interpolation respects reduced motion.

## Data and compatibility

The view consumes the same accepted graph/snapshot publication as the classic view. Stable graph IDs identify resources; inventory details are matched by UID and kind/namespace, with name matching only when the graph has no UID. A recreated resource with a new UID cannot inherit the old selection's details. Updates retain camera, selection, inspector section and scroll; deleting the selected graph node clears the inspector and displays a removal notice.

Relations preserve direction, kind, provider, freshness and evidence. The overview draws no edges; selection draws only incident straight lines. Platform placement represents scope, not a network connection. Type silhouettes are symbolic, not replica or connection counters.

Inspector sections:

- **Overview:** recorded metric series and their semantics, runtime summary, available conditions, advisor findings and direct relationships.
- **Config:** actual identity, container images/status/resources, scheduling, rollout, volumes, labels and annotations where available.
- **Events:** resource-scoped Kubernetes events if present; otherwise explicit missing coverage, plus collection source state. Collector log entries are not relabeled as Kubernetes resource events.
- **Relations:** navigable neighbors, object and relationship evidence, graph coverage.

No synthetic demo data is used in production. Configuration requests/limits are labeled declared; a single snapshot sample never becomes a trend. Actual usage, probes, events and other unavailable fields remain explicitly unavailable. All inventory-derived HTML is escaped.

The renderer and styles are isolated from the existing topology. Mounting owns its resize observer and animation frame; unmounting disposes both. Canvas initialization/update failure disables the experiment and restores classic view. Archived reports remain self-contained with no CDN, WebGL, or new package dependency. The same cluster view is also available when drilling down from Hub.

## Validation and remaining graduation work

Unit tests cover identity/recreation, deterministic ordering, health uncertainty, metric semantics, event association, HTML escaping, empty graphs and denied storage. Browser tests cover the default-off/persistence/rollback path, classic URL preservation, real resource details, traversal, filtering, camera controls, mobile bounds, publication continuity, deletion, and unsupported Canvas fallback. Existing classic view and navigation acceptance tests remain applicable.

This feature stays experimental: large-graph spatial performance and label occlusion need further acceptance work, touch pinch is not implemented, and the canvas itself has no per-object screen-reader semantics (the DOM resource navigator and Relations provide an alternative). The default classic graph/table remains available throughout.
