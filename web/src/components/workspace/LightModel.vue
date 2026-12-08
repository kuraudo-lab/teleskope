<script setup lang="ts">
import { ref, watch, onMounted, onUnmounted } from "vue";
import { drawLightModel } from "../../domain/spatial-light-art.js";
const props = withDefaults(
  defineProps<{ kind: string; color?: string; family?: string }>(),
  { color: "#9cdec7", family: "Workloads" },
);
const canvas = ref<HTMLCanvasElement>();
let observer: ResizeObserver | undefined;
function paint() {
  const el = canvas.value;
  if (!el) return;
  const r = el.getBoundingClientRect(),
    dpr = Math.min(devicePixelRatio || 1, 2);
  if (!r.width || !r.height) return;
  el.width = r.width * dpr;
  el.height = r.height * dpr;
  const ctx = el.getContext("2d");
  if (!ctx) return;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  const scale = Math.min(r.width / 48, r.height / 35);
  const camera = { angle: -0.45, tilt: 0.88, zoom: scale };
  const project = (x: number, y: number, z: number) => ({
    x:
      r.width / 2 +
      (x * Math.cos(camera.angle) - z * Math.sin(camera.angle)) * scale,
    y:
      r.height / 2 +
      3 +
      (x * Math.sin(camera.angle) + z * Math.cos(camera.angle)) *
        Math.sin(camera.tilt) *
        scale -
      y * Math.cos(camera.tilt) * scale,
    depth: x * Math.sin(camera.angle) + z * Math.cos(camera.angle),
  });
  drawLightModel(ctx, project, camera, props);
}
onMounted(() => {
  paint();
  observer = new ResizeObserver(paint);
  if (canvas.value) observer.observe(canvas.value);
});
onUnmounted(() => observer?.disconnect());
watch(() => [props.kind, props.color, props.family], paint, { flush: "post" });
</script>
<template>
  <canvas ref="canvas" class="light-model" aria-hidden="true"></canvas>
</template>
