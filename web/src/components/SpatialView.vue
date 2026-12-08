<script setup lang="ts">
import { onMounted, onUnmounted, ref, watch } from "vue";
import { createSpatialRenderer } from "../domain/spatial-renderer.js";
import type { SpatialInput } from "../domain/spatial-model";
import "../spatial.css";
const props = defineProps<SpatialInput>();
const emit = defineEmits<{
  unavailable: [message: string];
  classic: [];
  inventory: [];
}>();
const root = ref<HTMLElement>();
let renderer: ReturnType<typeof createSpatialRenderer> | undefined;
defineExpose({
  focusResource: (resource: Record<string, any>) =>
    renderer?.focusResource(resource) ?? false,
});
onMounted(() => {
  try {
    renderer = createSpatialRenderer(root.value!, props);
  } catch {
    emit(
      "unavailable",
      "Spatial rendering is unavailable in this browser. The classic view has been restored.",
    );
  }
});
watch(
  () => [
    props.graph,
    props.snapshot,
    props.advisor,
    props.sources,
    props.namespace,
    props.resource,
  ],
  () => {
    try {
      renderer?.update(props);
    } catch {
      emit(
        "unavailable",
        "Spatial rendering could not update. The classic view has been restored.",
      );
    }
  },
  { flush: "post" },
);
onUnmounted(() => renderer?.dispose());
</script>
<template>
  <div class="spatial-view" ref="root" data-testid="spatial-view">
    <aside class="panel left">
      <div class="eyebrow nav-title">Workspace <kbd>/</kbd></div>
      <input
        id="search"
        aria-label="Search resources"
        placeholder="Find a resource…"
        type="search"
      />
      <button
        id="browse-resources"
        class="browse-resources"
        aria-expanded="false"
        aria-controls="results"
      >
        Browse all resources
      </button>
      <div id="results" class="results" aria-label="Matching resources"></div>
      <div id="namespaces" class="section"></div>
      <div class="section resource-families">
        <div class="eyebrow">Resource types</div>
        <div id="families"></div>
      </div>
      <div class="nav-bottom small">
        <span class="dot"></span><span id="count"></span> resources in graph<br /><span
          id="source-caption"
        ></span>
      </div>
    </aside>
    <main class="spatial-stage">
      <div class="explore-toolbar">
        <button id="mobile-nav" class="mobile" aria-expanded="false">
          Resources
        </button>
        <nav class="view-tabs" aria-label="Map view">
          <button id="spatial" aria-pressed="false">◇ Spatial</button>
          <button id="top" class="active" aria-pressed="true">
            ▱ Top view
          </button>
          <button @click="emit('classic')">⌘ Graph</button>
          <button @click="emit('inventory')">☷ Table</button>
        </nav>
        <div class="canvas-options">
          <button id="issues" aria-pressed="false">With issues</button
          ><button
            id="relations"
            aria-label="Show relationships"
            aria-pressed="true"
          >
            Relations
          </button>
        </div>
      </div>
      <div class="scope">
        <div>
          <button id="breadcrumb">Cluster</button
          ><strong id="crumb">/ All namespaces</strong>
        </div>
        <span id="map-summary"></span>
      </div>
      <div id="selection-path" class="selection-path" hidden></div>
      <div class="map-viewport">
        <canvas
          id="world"
          aria-label="Spatial resource map. Select a namespace to expand it. Use the resource navigator to select resources, arrow keys to pan, plus and minus to zoom, Q and E to rotate."
          tabindex="0"
        ></canvas>
        <canvas id="spatial-effects" aria-hidden="true"></canvas>
        <div id="spatial-message" class="spatial-message" role="status"></div>
        <p id="level" class="level-hint"></p>
      </div>
      <div class="canvas-footer">
        <div class="edge-legend">
          <span>— Resolved / ownership</span><span>┄ Declared</span>
        </div>
        <div class="toolbar">
          <button id="minus" aria-label="Zoom out">−</button
          ><span id="zoom">100%</span
          ><button id="plus" aria-label="Zoom in">+</button
          ><span class="separator"></span> <button id="home">Fit all</button
          ><button id="rotate" aria-label="Rotate view">↻</button
          ><button
            id="motion"
            aria-pressed="true"
            title="Animate transitions and relationship directions, not traffic"
          >
            Motion</button
          ><button id="back" aria-label="Previous selected resource" disabled>
            Back
          </button>
        </div>
      </div>
      <div class="help">
        Drag to pan · Shift + drag to orbit · Scroll to zoom · Double-click to
        focus
      </div>
    </main>
    <aside class="panel right" id="inspector" aria-live="polite"></aside>
  </div>
</template>
