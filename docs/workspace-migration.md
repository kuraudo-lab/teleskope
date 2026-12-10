# Single workspace migration

The old cluster SVG page, drawer, detailed model renderer, experimental switch and original spatial mock are removed. The fleet Hub is a separate multi-cluster product surface and remains available; drilldown opens Explore.

## Preserved implementation knowledge

- Data safety — `spatial-model.ts`, `workspace.ts`: preserve UID and namespace matching, deletion notices, and one-hop relationships. Never attach a replacement object to a stale selection.
- Operational — `report-store.ts`, `topology-update.ts`: keep accepted snapshot/delta revisions and full resync on gaps. Live demo checks now exercise Explore selection and stable world coordinates.
- Compatibility — `App.vue`: offline JSON/Markdown exports, analysis scope, theme and pause controls remain available. Overview actions are accessible in its header. Old opt-out preferences and graph URLs cannot restore removed pages.
- Product — `SpatialView.vue`: Canvas failure offers retry and Inventory within the new workspace. Renderer disposal still owns animation and event cleanup. No silent fallback to a removed UI.
- Verification — scale fixtures measure the current Canvas draw, not removed SVG rendering. Large-scene, offline, Hub drilldown and live-delta checks remain in browser acceptance.
