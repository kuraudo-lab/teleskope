# Experimental spatial explorer

The Overview toolbar includes **Enable spatial (experimental)**. It is off by default. Enabling the explorer opens **Top view**; **Spatial** preserves orbit, tilt and semantic zoom. **Classic view** returns to the existing topology. The enable preference uses `teleskope.experimental.spatial` in local storage. `?view=top` and `?view=spatial` also enter the explorer. No server or cluster settings change.

The workspace follows the approved [page mock](../web/spatial-review.html): a 57px global header, 184px resource navigator, flat namespace boundaries, edge-aligned camera controls, and a 292px inspector that appears on selection. Explore, Inventory, Advisor and Node watch remain accessible. Graph returns to the existing topology; Table opens the workload inventory. The explorer keeps its dark palette independently of the classic report theme.

## Interaction

- Drag to pan; wheel or +/- to zoom. In Spatial mode, Shift-drag or Q/E changes the orbit. Arrow keys pan a focused canvas; Escape clears selection.
- Select a resource for details; double-click or Focus centers it. Search by name, kind or namespace; `/` focuses search. Search includes resources hidden by semantic zoom.
- Below **65%** zoom, namespaces and counts replace resource entities. In Spatial mode, **65–125%** reveals primary resources and **125%+** reveals Pods and supporting objects. Top view displays all resource types once namespaces expand.
- Namespace entries focus their scope. Resource-family buttons and With issues filter the map. A selected object and its direct graph neighbors remain visible when traversing relationships across filters.
- Fit all clears selection and the namespace/issue filters, then fits the actual namespace bounds. The family filter is retained. The resulting zoom depends on the graph and viewport dimensions.
- Top view and Spatial preserve selection, scale and the world point at the viewport center when changing projection. Spatial restores the previous orbit. Selection, camera, projection, detail tab and filters survive navigation and reload within the browser session, scoped by cluster. Restoration waits for an actual graph publication.
- Relations toggles relationship lines. The inspector's Relations tab traverses actual graph neighbors; Back returns to previous selections within the mounted explorer.
- On narrow screens, Resources opens the navigator and the inspector occupies the bottom portion of the workspace. The canvas resizes above it.
- Motion pauses directional cues and makes camera/level changes immediate. System reduced-motion preferences disable animation. Cues indicate graph direction, never measured traffic.

## Layout and models

Namespace sizes follow their resource counts. Unequal scopes pack into columns with 24 world-unit gutters instead of reserving a largest-scope cell for every namespace. Ownership and resolved neighbors are placed near each other. Zoom transitions animate poses without changing permanent graph slots or identities.

The [65-kind model catalog](spatial-resource-models.md) uses shallow semantic symbols shared by the production explorer and model gallery. Deployment uses offset instance cards with a static update mark. Decorative layers do not represent replica counts or health. The gallery retains the previous detailed models for comparison. Unknown kinds use a neutral fallback.

Namespace boundaries are flat and the background has no ground grid or thick pedestals. Labels truncate to the available screen width; hovering reveals full identity, and selected details retain the full name. Unrelated resources dim while selected neighbors remain legible.

## Data and compatibility

The view consumes the same graph/snapshot publication as classic topology. Inventory details match by UID and kind/namespace, using names only when a graph node has no UID. A replacement UID cannot inherit the old resource's details. Accepted updates retain camera, selection, detail tab and scroll; removing the selected graph node clears the inspector and reports its removal.

Top-view overviews draw in-scope ownership/resolved relationships for graphs of at most 200 resources. Selecting a resource shows its direct relationships, including cross-scope edges. Spatial and larger graph overviews reveal edges on selection. Declared and inferred relationships are dashed; direction and evidence remain available in the inspector. Scope placement is not itself a connection.

Inspector sections:

- **Overview:** direct relationships, collected runtime fields, configuration/metrics, expandable evidence and raw resource data.
- **Config:** identity, containers, images, resources, scheduling, rollout, volumes, labels and annotations where collected.
- **Events:** resource-scoped Kubernetes events or an explicit missing-coverage message; collector logs are not relabeled as Kubernetes events.
- **Relations:** navigable neighbors, object/relationship evidence and graph coverage.

Supported or unknown Advisor assessments do not create warnings merely because a finding reference exists. Unsupported assessments and recorded unhealthy resource states still warn. Configuration requests and limits retain declared semantics; one snapshot sample never becomes a trend. No production data is fabricated. Inventory-derived HTML is escaped.

The renderer is component-owned and isolated from classic topology. Animation effects use a separate canvas capped at 30 fps and stop when paused, hidden/offscreen, during morph transitions, or under reduced motion. Offscreen resources are culled. Unmounting disposes observers, listeners and animation frames. Canvas failure restores classic topology. Offline reports remain self-contained, without a CDN, WebGL or new package dependency.

## Validation and remaining graduation work

Unit tests cover graph identity/recreation, deterministic unequal-scope packing, non-overlap, supported/unsupported assessments, metric semantics, event association, HTML escaping, empty graphs and denied storage. Browser tests cover all 65 models, selection and traversal, projection continuity, reload/navigation restoration, family filtering, live publication updates, deletion, mobile bounds and navigation, Canvas fallback, isolated animation, reduced motion, reversible level transitions and large-graph panning. Existing classic, Hub, offline and navigation acceptance tests remain applicable.

The feature remains experimental. Large-graph performance and label occlusion need further acceptance work, touch pinch is not implemented, and canvas objects have no individual screen-reader semantics; the DOM resource navigator and Relations provide an alternative.
