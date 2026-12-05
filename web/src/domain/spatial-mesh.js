import { resourceForm } from "./spatial-forms.js";

const meshes = new Map();
function meshFor(kind) {
  if (meshes.has(kind)) return meshes.get(kind);
  const faces = [],
    marks = [];
  function face(points, material) {
    const [a, b, c] = points;
    const u = b.map((v, i) => v - a[i]),
      v = c.map((n, i) => n - a[i]);
    const normal = [
      u[1] * v[2] - u[2] * v[1],
      u[2] * v[0] - u[0] * v[2],
      u[0] * v[1] - u[1] * v[0],
    ];
    const size = Math.hypot(...normal) || 1;
    faces.push({ points, material, normal: normal.map((n) => n / size) });
  }
  function wall(lower, upper, material) {
    for (let i = 0; i < lower.length; i++) {
      const next = (i + 1) % lower.length;
      face([lower[i], upper[i], upper[next], lower[next]], material);
    }
  }
  for (const p of resourceForm(kind)) {
    if (p.type === "box" || p.type === "cylinder") {
      const outline =
        p.type === "box"
          ? (() => {
              const a = p.w / 2,
                b = p.d / 2,
                k = Math.min(1.2, a * 0.2, b * 0.2);
              return [
                [-a + k, -b],
                [a - k, -b],
                [a, -b + k],
                [a, b - k],
                [a - k, b],
                [-a + k, b],
                [-a, b - k],
                [-a, -b + k],
              ];
            })()
          : Array.from({ length: p.segments }, (_, i) => [
              Math.cos((i * Math.PI * 2) / p.segments) * p.r,
              Math.sin((i * Math.PI * 2) / p.segments) * p.r,
            ]);
      const bevel = Math.min(0.8, p.h * 0.18),
        shrink = p.type === "box" ? 0.96 : 0.92;
      const base = outline.map(([x, z]) => [p.x + x, p.y, p.z + z]);
      const rim = outline.map(([x, z]) => [
        p.x + x,
        p.y + p.h - bevel,
        p.z + z,
      ]);
      const top = outline.map(([x, z]) => [
        p.x + x * shrink,
        p.y + p.h,
        p.z + z * shrink,
      ]);
      wall(base, rim, p.material);
      wall(rim, top, p.material);
      face(top.slice().reverse(), p.material);
    } else if (p.type === "extrusion") {
      const front = p.points.map(([x, y]) => [x, y, p.z + p.depth / 2]);
      const back = p.points.map(([x, y]) => [x, y, p.z - p.depth / 2]);
      face(front.slice().reverse(), p.material);
      face(back, p.material);
      for (let i = 0; i < front.length; i++) {
        const j = (i + 1) % front.length;
        face([front[i], back[i], back[j], front[j]], p.material);
      }
    } else marks.push(p);
  }
  const mesh = { faces, marks };
  meshes.set(kind, mesh);
  return mesh;
}
function tint(hex, amount) {
  return (
    "#" +
    [1, 3, 5]
      .map((i) =>
        Math.round(
          Math.max(
            0,
            Math.min(255, parseInt(hex.slice(i, i + 2), 16) * amount),
          ),
        )
          .toString(16)
          .padStart(2, "0"),
      )
      .join("")
  );
}

/** Draw opaque surfaces with camera-facing normals and per-face depth sorting.
 * All geometry rotates in world coordinates; no raster assets or WebGL needed. */
export function drawResourceMesh(ctx, project, camera, n) {
  const mesh = meshFor(n.shape);
  const colors = {
    dark: "#1c2a34",
    body: "#4a626f",
    metal: "#879fae",
    ceramic: "#c2d3dc",
    glass: "#17343e",
    accent: n.color,
  };
  const sin = Math.sin(camera.angle),
    cos = Math.cos(camera.angle),
    st = Math.sin(camera.tilt),
    ct = Math.cos(camera.tilt);
  const view = [sin * ct, st, cos * ct];
  const depth = (p) => (p[0] * sin + p[2] * cos) * ct + p[1] * st;
  const at = (p) => project(n.x + p[0], n.y + p[1], n.z + p[2]);
  const items = [];
  for (const f of mesh.faces) {
    if (f.normal.reduce((sum, v, i) => sum + v * view[i], 0) < 0.001) continue;
    const light =
      0.62 +
      0.38 *
        Math.max(
          0,
          -f.normal[0] * 0.4 + f.normal[1] * 0.8 + f.normal[2] * 0.45,
        );
    items.push({
      type: "face",
      depth: f.points.reduce((s, p) => s + depth(p), 0) / f.points.length,
      points: f.points,
      color: tint(colors[f.material], light),
    });
  }
  for (const mark of mesh.marks) {
    const points = mark.points || [[mark.x, mark.y, mark.z]];
    items.push({
      ...mark,
      depth: points.reduce((s, p) => s + depth(p), 0) / points.length + 0.15,
      points,
    });
  }
  items.sort((a, b) => a.depth - b.depth);
  ctx.save();
  ctx.lineJoin = "round";
  ctx.lineCap = "round";
  for (const item of items) {
    const points = item.points.map(at);
    if (item.type === "label") {
      ctx.fillStyle = n.color;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.font = `600 ${Math.max(5, item.size * camera.zoom)}px ui-monospace, monospace`;
      ctx.fillText(item.text, points[0].x, points[0].y);
      continue;
    }
    ctx.beginPath();
    points.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)));
    if (item.type === "face") {
      ctx.closePath();
      ctx.fillStyle = item.color;
      ctx.fill();
      ctx.strokeStyle = item.color;
      ctx.lineWidth = 0.45;
      ctx.stroke();
    } else {
      ctx.strokeStyle = colors[item.material];
      ctx.lineWidth = Math.max(0.65, item.width * camera.zoom);
      ctx.stroke();
    }
  }
  ctx.restore();
}
