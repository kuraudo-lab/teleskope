# Experimental spatial explorer

The Overview toolbar includes **Enable spatial (experimental)**. It is off by default. The **EXPERIMENTAL · ON** badge in the spatial header immediately remounts the existing topology view, including its URL-based search, projection and camera settings. The preference is stored under `teleskope.experimental.spatial` in browser local storage; if storage is blocked, switching still works for the current page. No server or cluster setting changes.

The implementation follows the approved [interactive mock](mockups/topology-spatial-explorer.html): dark namespace platforms, type-specific resource silhouettes, pan/orbit/zoom, progressive resource reveal, one-hop relations, neighbor traversal and a scrollable four-section inspector. Experimental mode replaces the entire report navbar and toolbar with the mock’s 68px Teleskope header, Workspace / Spatial explorer breadcrumb, experiment badge and source label. The canvas fills the remaining viewport without outer margins. The badge switches back to classic mode. Classic namespace/resource filters and page navigation are restored on exit; their hidden state does not constrain spatial browsing. The spatial workspace keeps its own dark palette even when the report uses the light theme.

## Interaction

- Drag to pan; Shift-drag or Q/E to orbit; wheel or +/- to zoom around the pointer.
- Select a resource for details; double-click or Focus resource to center it.
- Zoom has three semantic levels. Below **65%**, only namespace models (plus a separate Cluster scope group) and resource counts are shown. From **65% to below 125%**, workloads, Services and primary infrastructure appear. At **125% and above**, Pods and supporting resources join them. Fit all returns to the namespace overview.
- Click a namespace model or its navigator entry to expand and center its primary resources. Search lists all matching graph resources regardless of zoom and focuses a result at detail level. Selecting an explicit relationship also reveals its immediate context at resource/detail levels.
- Zooming back to namespace level collapses all resource entities and their relationship lines, including the current selection. Its inspector stays open; Focus resource returns to detail level without losing that selection.
- Primary resources occupy the center of each namespace and supporting resources fill outward. Zooming toward a namespace model reveals resources around that same position; crossing levels does not relayout entities.
- Level changes morph over approximately 420 ms: namespace models shrink and fade while primary resources spread from their centers; supporting resources emerge from their recorded owner when available, otherwise from the namespace center. Shrinking reverses the movement. Scale, opacity, labels, relationship endpoints and hit targets follow the rendered pose, while graph coordinates and identities remain unchanged. Rapid direction changes retarget from the current pose. Only sufficiently visible models are selectable.
- Use the namespace islands and resource search to narrow the view.
- Following an explicit relationship can reveal its selected object and one-hop context across the overview filters.
- Follow Relations to traverse the actual graph; Back returns to previous selections. Fit all resets the camera and local filters.
- Top view changes projection. Keyboard arrows pan a focused canvas; Escape clears selection. Search results, detail tabs and relationship buttons work with the keyboard.
- On narrow screens, Resources opens the navigator and details appear in a bottom panel. Camera interpolation respects reduced motion.
- **Motion** pauses relationship animation and switches level/camera transitions to immediate changes. Moving highlights illustrate direction only, never measured traffic. Undirected relations use a soft pulse without a traveling highlight. System reduced-motion preferences disable these effects, including when changed while the view is open. Finite morph frames stop once settled, and pending transitions settle when hidden/offscreen.

## Data and compatibility

The view consumes the same accepted graph/snapshot publication as the classic view. Stable graph IDs identify resources; inventory details are matched by UID and kind/namespace, with name matching only when the graph has no UID. A recreated resource with a new UID cannot inherit the old selection's details. Updates retain camera, selection, inspector section and scroll; deleting the selected graph node clears the inspector and displays a removal notice.

Relations preserve direction, kind, provider, freshness and evidence. The overview draws no edges; selection draws only incident straight lines. Platform placement represents scope, not a network connection. Type silhouettes are symbolic, not replica or connection counters.

The ground grid is derived from the inverse projection of the viewport corners, including camera pan, orbit and tilt. Its spacing adapts to zoom to keep line density and drawing work bounded. There is no fixed world-sized grid boundary, so large graph layouts, distant zoom and panning do not expose a grid edge.

Resource miniatures use a [65-kind semantic model catalog](spatial-resource-models.md), with beveled metal bodies, ceramic insets, family-colored accents and soft contact shadows. Nodes are server cabinets; EC2 instances are compute blades; Nodegroups and Clusters have distinct multi-server compositions. Workload controllers, routing objects, storage resources, configuration, credentials, permissions, policies and extension types each have their own recipe. StatefulSets show ordered runtime capsules attached to storage, while PersistentVolumes are separate disk models. Type aliases and casing are normalized before choosing a model; unsupported kinds use an explicit neutral fallback. Background miniatures fade as complete objects so their surfaces remain opaque. Selected relations use fine gradient strokes, endpoint ports and static direction chevrons; inferred relations retain a dashed core.

Inspector sections:

- **Overview:** recorded metric series and their semantics, runtime summary, available conditions, advisor findings and direct relationships.
- **Config:** actual identity, container images/status/resources, scheduling, rollout, volumes, labels and annotations where available.
- **Events:** resource-scoped Kubernetes events if present; otherwise explicit missing coverage, plus collection source state. Collector log entries are not relabeled as Kubernetes resource events.
- **Relations:** navigable neighbors, object and relationship evidence, graph coverage.

No synthetic demo data is used in production. Configuration requests/limits are labeled declared; a single snapshot sample never becomes a trend. Actual usage, probes, events and other unavailable fields remain explicitly unavailable. All inventory-derived HTML is escaped.

The renderer and styles are isolated from the existing topology. Relationship effects use a separate canvas capped at 30 frames per second, without redrawing the settled scene. They stop during a morph, with no selected relationships, when paused, when hidden/offscreen, or under reduced motion. During a morph, static relationship lines follow the moving endpoints. Offscreen resource slots remain culled so a large namespace does not draw every resource gathered at its center. Mounting owns its observers, event listeners and animation frames; unmounting disposes them. Canvas initialization/update failure disables the experiment and restores classic view. Archived reports remain self-contained with no CDN, WebGL, or new package dependency. The same cluster view is also available when drilling down from Hub.

## Validation and remaining graduation work

Unit tests cover identity/recreation, deterministic ordering, health uncertainty, metric semantics, event association, HTML escaping, empty graphs, denied storage, semantic zoom thresholds, and viewport grid coverage across extreme pan, zoom, tilt and rotation. Browser tests cover the default-off/persistence/rollback path, classic URL preservation, real resource details, traversal, filtering, camera controls, mobile bounds, publication continuity, deletion, unsupported Canvas fallback, isolated animation, pause/resume, dynamic reduced-motion changes, animation cleanup, level transitions with a retained selection, and actual grid pixels in every viewport corner on the large graph fixture. Existing classic view and navigation acceptance tests remain applicable.

This feature stays experimental: large-graph spatial performance and label occlusion need further acceptance work, touch pinch is not implemented, and the canvas itself has no per-object screen-reader semantics (the DOM resource navigator and Relations provide an alternative). The default classic graph/table remains available throughout.
