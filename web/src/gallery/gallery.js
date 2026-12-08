import { spatialCatalog } from "../domain/spatial-catalog.js";
import { createSpatialArt } from "../domain/spatial-art.js";
import { drawLightModel, familyNames } from "./light-models.js";
const $ = (selector) => document.querySelector(selector);
const cards = [],
  views = [];
let mode = "light",
  selectedFamily = "all";
const families = [...new Set(spatialCatalog.map((m) => m.family))];
function makeView(canvas, model, compact = false) {
  const ctx = canvas.getContext("2d");
  const camera = { angle: -Math.PI / 6, tilt: 0.8, zoom: 1.65 };
  let width = 180,
    height = 112,
    drag = null;
  const project = (x, y, z) => ({
    x:
      width / 2 +
      (x * Math.cos(camera.angle) - z * Math.sin(camera.angle)) * camera.zoom,
    y:
      height * 0.53 +
      ((x * Math.sin(camera.angle) + z * Math.cos(camera.angle)) *
        Math.sin(camera.tilt) -
        y * Math.cos(camera.tilt)) *
        camera.zoom,
    depth: x * Math.sin(camera.angle) + z * Math.cos(camera.angle),
  });
  const original = createSpatialArt(ctx, project, camera);
  function draw() {
    if (canvas.closest("[hidden]")) return;
    width = canvas.clientWidth;
    height = canvas.clientHeight;
    if (!width || !height) return;
    const dpr = Math.min(devicePixelRatio || 1, 2);
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    if (mode === "light") {
      camera.zoom = Math.min(compact ? 1.05 : 1.65, (width - 20) / 48);
      drawLightModel(ctx, project, camera, model);
    } else {
      camera.zoom = Math.min(
        compact ? 1.05 : 1.8,
        (width - 20) / (model.radius * 2 + 12),
        (height - 16) / (model.height * 0.8 + model.radius * 1.2),
      );
      ctx.save();
      ctx.translate(0, model.height * camera.zoom * 0.28);
      original.draw({ ...model, shape: model.kind, x: 0, y: 0, z: 0 });
      ctx.restore();
    }
  }
  canvas.tabIndex = 0;
  canvas.setAttribute("role", "img");
  canvas.setAttribute(
    "aria-label",
    `${model.kind} · ${familyNames[model.family]}，拖动或使用左右方向键旋转`,
  );
  canvas.onpointerdown = (e) => {
    drag = e.clientX;
    canvas.setPointerCapture(e.pointerId);
  };
  canvas.onpointermove = (e) => {
    if (drag === null) return;
    camera.angle += (e.clientX - drag) * 0.012;
    drag = e.clientX;
    draw();
  };
  canvas.onpointerup = canvas.onpointercancel = () => {
    drag = null;
  };
  canvas.onkeydown = (e) => {
    if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
    e.preventDefault();
    camera.angle += (e.key === "ArrowLeft" ? -1 : 1) * 0.15;
    draw();
  };
  const observer = new ResizeObserver(draw);
  observer.observe(canvas);
  const view = { camera, draw, observer };
  views.push(view);
  return view;
}
const familyButton = (family, label, count, color) => {
  const button = document.createElement("button");
  button.dataset.family = family;
  button.setAttribute("aria-pressed", String(family === "all"));
  if (color) {
    const dot = document.createElement("i");
    dot.style.setProperty("--family", color);
    button.append(dot);
  }
  button.append(document.createTextNode(label));
  const n = document.createElement("span");
  n.textContent = count;
  button.append(n);
  button.onclick = () => {
    selectedFamily = family;
    filter();
  };
  $("#families").append(button);
};
familyButton("all", "全部", spatialCatalog.length);
for (const family of families) {
  const models = spatialCatalog.filter((m) => m.family === family);
  familyButton(family, familyNames[family], models.length, models[0].color);
}
for (const [index, model] of spatialCatalog.entries()) {
  const card = document.createElement("article");
  card.className = "card";
  card.dataset.kind = model.kind;
  const number = document.createElement("span");
  number.className = "card-number";
  number.textContent = String(index + 1).padStart(2, "0");
  const dot = document.createElement("span");
  dot.className = "family-dot";
  dot.style.background = model.color;
  const canvas = document.createElement("canvas");
  const copy = document.createElement("div");
  copy.className = "copy";
  const title = document.createElement("h3");
  title.textContent = model.kind;
  if (model.kind.length > 23) title.className = "short-kind";
  const family = document.createElement("p");
  family.textContent = `${familyNames[model.family]} / ${model.family}`;
  copy.append(title, family);
  card.append(number, dot, canvas, copy);
  $("#grid").append(card);
  cards.push({ model, card, view: makeView(canvas, model) });
}
for (const [kind, name] of [
  ["Gateway", "public"],
  ["Service", "checkout-api"],
  ["Deployment", "checkout"],
  ["Pod", "checkout-7f"],
  ["Node", "worker-01"],
]) {
  const item = document.createElement("div");
  item.className = "scene-item";
  const canvas = document.createElement("canvas");
  const label = document.createElement("div");
  label.className = "scene-name";
  label.textContent = name;
  const type = document.createElement("div");
  type.className = "scene-kind";
  type.textContent = kind;
  item.append(canvas, label, type);
  $("#scene").append(item);
  makeView(
    canvas,
    spatialCatalog.find((m) => m.kind === kind),
    true,
  );
}
function drawAll() {
  views.forEach((v) => v.draw());
}
function filter() {
  const q = $("#search").value.trim().toLowerCase();
  let count = 0;
  for (const c of cards) {
    c.card.hidden =
      (selectedFamily !== "all" && c.model.family !== selectedFamily) ||
      !`${c.model.kind} ${c.model.name} ${c.model.description} ${familyNames[c.model.family]}`
        .toLowerCase()
        .includes(q);
    if (!c.card.hidden) {
      count++;
      c.view.draw();
    }
  }
  $("#count").textContent = `${count} / ${spatialCatalog.length}`;
  $("#empty").hidden = count !== 0;
  document
    .querySelectorAll("[data-family]")
    .forEach((b) =>
      b.setAttribute(
        "aria-pressed",
        String(b.dataset.family === selectedFamily),
      ),
    );
}
$("#search").oninput = filter;
$("#clear").onclick = () => {
  $("#search").value = "";
  selectedFamily = "all";
  filter();
  $("#search").focus();
};
document.querySelectorAll("[data-mode]").forEach(
  (button) =>
    (button.onclick = () => {
      mode = button.dataset.mode;
      document.body.dataset.mode = mode;
      document
        .querySelectorAll("button[data-mode]")
        .forEach((b) =>
          b.setAttribute("aria-pressed", String(b.dataset.mode === mode)),
        );
      drawAll();
    }),
);
function setTilt(top) {
  views.forEach((v) => (v.camera.tilt = top ? Math.PI / 2 : 0.8));
  $("#top").setAttribute("aria-pressed", String(top));
  $("#iso").setAttribute("aria-pressed", String(!top));
  drawAll();
}
$("#iso").onclick = () => setTilt(false);
$("#top").onclick = () => setTilt(true);
$("#orbit").oninput = (e) => {
  views.forEach(
    (v) => (v.camera.angle = (Number(e.target.value) * Math.PI) / 180),
  );
  drawAll();
};
$("#reset").onclick = () => {
  $("#orbit").value = -30;
  views.forEach((v) => (v.camera.angle = -Math.PI / 6));
  setTilt(false);
};
window.addEventListener(
  "pagehide",
  () => views.forEach((v) => v.observer.disconnect()),
  { once: true },
);
document.body.dataset.mode = mode;
filter();
