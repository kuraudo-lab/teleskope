import { spatialCatalog } from "../domain/spatial-catalog.js";
import { drawLightModel } from "./light-models.js";
// Fixed design data. This mock does not read inventory or call service APIs.
const nodes = [
  ["public", "Gateway", 92, 140],
  ["checkout-api", "Service", 229, 140],
  ["checkout", "Deployment", 405, 140, "selected"],
  ["checkout-7c86", "ReplicaSet", 405, 245],
  ["checkout-7c86-a", "Pod", 340, 340],
  ["checkout-7c86-b", "Pod", 470, 340],
  ["orders-data", "PersistentVolumeClaim", 92, 340],
  ["app-config", "ConfigMap", 92, 245],
  ["coredns", "Deployment", 630, 130, "secondary"],
  ["kube-dns", "Service", 710, 130, "secondary"],
  ["aws-node", "DaemonSet", 788, 130, "secondary"],
  ["worker-01", "Node", 650, 325],
  ["worker-02", "Node", 775, 325],
  ["prometheus", "StatefulSet", 180, 505, "secondary"],
  ["node-exporter", "DaemonSet", 405, 505, "secondary"],
  ["grafana", "Service", 630, 505, "secondary"],
];
const alias = { PersistentVolumeClaim: "PVC", ConfigMap: "ConfigMap" };
for (const [name, kind, x, y, state = ""] of nodes) {
  const model = spatialCatalog.find((m) => m.kind === kind);
  const el = document.createElement("div");
  el.className = `resource ${state}`;
  el.style.left = `${x - 55}px`;
  el.style.top = `${y - 34}px`;
  const canvas = document.createElement("canvas");
  canvas.setAttribute("role", "img");
  canvas.setAttribute("aria-label", `${kind} ${name}，设计示例`);
  const title = document.createElement("div");
  title.className = "node-name";
  title.textContent = name;
  const type = document.createElement("div");
  type.className = "node-kind";
  type.textContent = alias[kind] || kind;
  if (kind === "Pod" || kind === "Node") {
    const status = document.createElement("span");
    status.className = "node-state";
    const dot = document.createElement("i");
    status.append(dot, document.createTextNode("Ready"));
    type.append(status);
  }
  el.append(canvas, title, type);
  document.querySelector("#nodes").append(el);
  const ctx = canvas.getContext("2d");
  const camera = { angle: -Math.PI / 6, tilt: 0.8, zoom: 1.13 };
  const project = (x, y, z) => ({
    x:
      35 +
      (x * Math.cos(camera.angle) - z * Math.sin(camera.angle)) * camera.zoom,
    y:
      29 +
      ((x * Math.sin(camera.angle) + z * Math.cos(camera.angle)) *
        Math.sin(camera.tilt) -
        y * Math.cos(camera.tilt)) *
        camera.zoom,
    depth: x * Math.sin(camera.angle) + z * Math.cos(camera.angle),
  });
  const ratio = Math.min(devicePixelRatio || 1, 2);
  canvas.width = 70 * ratio;
  canvas.height = 54 * ratio;
  ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
  drawLightModel(ctx, project, camera, model);
}
const edges = [
  ["M 119 133 H 200", "main-path"],
  ["M 257 133 H 350", "main-path"],
  ["M 405 187 V 215", "main-path"],
  ["M 395 292 V 305 H 340 V 310", "main-path"],
  ["M 415 292 V 305 H 470 V 310", "main-path"],
  ["M 367 333 H 593 Q 610 333 620 325", ""],
  ["M 497 333 H 604 Q 618 333 628 348 H 745 V 340", "secondary"],
  ["M 313 333 H 122", "declared"],
  ["M 350 151 H 300 Q 287 151 287 164 V 238 H 123", "declared"],
  [
    "M 382 187 V 208 H 160 Q 143 208 143 227 V 299 Q 143 309 123 325",
    "declared",
  ],
  ["M 658 123 H 683", "secondary"],
  ["M 208 498 H 376", "secondary"],
];
for (const [d, style] of edges) {
  const p = document.createElementNS("http://www.w3.org/2000/svg", "path");
  p.setAttribute("d", d);
  p.setAttribute("class", style);
  document.querySelector("#edges").append(p);
}
const viewport = document.querySelector("#map-viewport"),
  world = document.querySelector("#world");
function fit() {
  const w = viewport.clientWidth,
    h = viewport.clientHeight;
  const scale = Math.min((w - 16) / 860, (h - 8) / 620, 1.2);
  world.style.transform = `translate(${(w - 860 * scale) / 2}px, ${Math.max(0, (h - 620 * scale) / 2)}px) scale(${scale})`;
}
new ResizeObserver(fit).observe(viewport);
const totalKinds = {
  workload: 0,
  network: 0,
  compute: 0,
  storage: 0,
  other: 0,
};
for (const [, kind] of nodes) {
  const family = spatialCatalog.find((m) => m.kind === kind).family;
  let key = { Network: "network", Compute: "compute", Storage: "storage" }[
    family
  ];
  if (!key)
    key = ["Deployment", "DaemonSet", "StatefulSet"].includes(kind)
      ? "workload"
      : "other";
  totalKinds[key]++;
}
const counts = Object.values(totalKinds);
document
  .querySelectorAll(".type-item small")
  .forEach((el, i) => (el.textContent = counts[i]));
function setOverview(overview) {
  document.body.classList.toggle("overview", overview);
  document
    .querySelector("#overview-state")
    .setAttribute("aria-pressed", String(overview));
  document
    .querySelector("#selected-state")
    .setAttribute("aria-pressed", String(!overview));
}
document.querySelector("#overview-state").onclick = () => setOverview(true);
document.querySelector("#selected-state").onclick = () => setOverview(false);
document.querySelector("#close-inspector").onclick = () => setOverview(true);
document.querySelector(".resource.selected").style.cursor = "pointer";
document.querySelector(".resource.selected").onclick = () => setOverview(false);
document.querySelector("#annotations").onclick = (e) => {
  const on = document.body.classList.toggle("show-annotations");
  e.currentTarget.setAttribute("aria-pressed", String(on));
};
