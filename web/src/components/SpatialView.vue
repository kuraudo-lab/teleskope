<script setup lang="ts">
import { onMounted, onUnmounted, ref, watch } from "vue";
import { createSpatialRenderer } from "../domain/spatial-renderer.js";
import type { SpatialInput } from "../domain/spatial-model";
import "../spatial.css";
const props = defineProps<SpatialInput>();
const emit = defineEmits<{ unavailable: [message: string] }>();
const root = ref<HTMLElement>();
let renderer: ReturnType<typeof createSpatialRenderer> | undefined;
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
    <canvas
      id="world"
      aria-label="Spatial resource map. Select a namespace to expand it. Use the resource navigator to select resources, arrow keys to pan, plus and minus to zoom, Q and E to rotate."
      tabindex="0"
    ></canvas>
    <canvas id="spatial-effects" aria-hidden="true"></canvas>
    <button id="mobile-nav" class="mobile" aria-expanded="false">
      Resources
    </button>
    <aside class="panel left">
      <div class="eyebrow">Resource navigator</div>
      <h1>Your cluster, in space.</h1>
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
      <div id="namespaces" class="section">
        <div class="eyebrow">Namespaces</div>
      </div>
      <div class="section">
        <div class="eyebrow">Visibility</div>
        <button id="issues" class="ns" aria-pressed="false">
          <span>Only resources with issues</span>
        </button>
        <p class="small">
          Zoom through namespaces, workloads, then Pods and supporting
          resources. Select a namespace to expand it.
        </p>
      </div>
      <div class="section small">
        <span class="dot"></span><span id="count"></span> resources in graph<br /><span
          id="source-caption"
        ></span>
      </div>
    </aside>
    <div class="scope">
      <button id="breadcrumb">Cluster</button
      ><strong id="crumb">/ All namespaces</strong>
      <p id="level">NAMESPACE VIEW · Select a namespace to expand</p>
    </div>
    <aside class="panel right" id="inspector" aria-live="polite"></aside>
    <div id="spatial-message" class="spatial-message" role="status"></div>
    <div class="legend">
      <div class="eyebrow">Resource types</div>
      <div>
        <i class="shape replicas" style="--c: #82e8cc"></i>Deployment &nbsp;
        <i class="shape hub" style="--c: #8cadff"></i>Service
      </div>
      <div>
        <i class="shape storage" style="--c: #bd9bea"></i>StatefulSet &nbsp;
        <i class="shape capsule" style="--c: #e9c77f"></i>Pod
      </div>
    </div>
    <div class="help">
      Drag to pan · Shift + drag to orbit · Scroll to zoom · Double-click to
      focus
    </div>
    <div class="panel toolbar">
      <button id="spatial" class="active" aria-pressed="true">◇ Spatial</button
      ><button id="top" aria-pressed="false">▱ Top view</button
      ><span class="separator"></span
      ><button id="minus" aria-label="Zoom out">−</button
      ><span id="zoom">100%</span
      ><button id="plus" aria-label="Zoom in">+</button
      ><span class="separator"></span
      ><button
        id="motion"
        aria-pressed="true"
        title="Animate level transitions and relationship direction cues, not traffic"
      >
        Motion</button
      ><button id="rotate" aria-label="Rotate view">↻</button
      ><button id="home">Fit all</button
      ><button id="back" aria-label="Previous selected resource" disabled>
        Back
      </button>
    </div>
    <div class="panel minimap">
      <div class="eyebrow">Orientation</div>
      <svg viewBox="0 0 150 65" aria-hidden="true">
        <path
          d="M75 6 L140 32 L75 60 L10 32Z"
          fill="#172631"
          stroke="#3c5669"
        />
        <path
          d="M45 20l30 12-30 13-30-13zM105 20l30 12-30 13-30-13zM75 36l25 10-25 11-25-11z"
          fill="#24483f"
          stroke="#58897c"
        />
        <path
          id="direction"
          d="M75 19v24m-5-19 5-5 5 5"
          stroke="#b5f3df"
          fill="none"
        />
      </svg>
    </div>
  </div>
</template>
