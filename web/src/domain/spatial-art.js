import { spatialTheme, spatialAccent } from "./spatial-theme.js";
export function createSpatialArt(ctx, project, camera) {
  const tau = Math.PI * 2;
  function circle(x, y, z, r) {
    return Array.from({ length: 49 }, (_, i) =>
      project(
        x + Math.cos((i / 48) * tau) * r,
        y,
        z + Math.sin((i / 48) * tau) * r,
      ),
    );
  }
  function ring(x, y, z, r, color, width = 1) {
    const points = circle(x, y, z, r);
    ctx.beginPath();
    points.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)));
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.stroke();
  }
  return { ring };
}

export function edgeGeometry(a, b, project, zoom, edge, mode = "dark") {
  const start = project(
      a.x,
      a.y + (a.height || 30) * 0.4 * (a.scale ?? 1),
      a.z,
    ),
    end = project(b.x, b.y + (b.height || 30) * 0.4 * (b.scale ?? 1), b.z),
    dx = end.x - start.x,
    dy = end.y - start.y,
    length = Math.hypot(dx, dy);
  if (length < 2) return null;
  const trimA = Math.min(
      length * 0.25,
      (a.radius || 27) * zoom * (a.scale ?? 1),
    ),
    trimB = Math.min(length * 0.25, (b.radius || 27) * zoom * (b.scale ?? 1));
  return {
    x: start.x + (dx / length) * trimA,
    y: start.y + (dy / length) * trimA,
    dx: (dx / length) * (length - trimA - trimB),
    dy: (dy / length) * (length - trimA - trimB),
    directed: edge.directed !== false,
    kind: edge.kind,
    port: spatialTheme(mode).port,
    color: spatialAccent(
      {
        ownership: "#8cdcc6",
        resolved: "#97b8ed",
        declared: "#9caac4",
        inferred: "#d8bd8a",
        observed: "#90ddd9",
      }[edge.kind] || "#acbdca",
      mode,
    ),
  };
}
export function drawRelationship(ctx, p) {
  const { x, y, dx, dy, color } = p;
  ctx.save();
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(x + dx, y + dy);
  const g = ctx.createLinearGradient(x, y, x + dx, y + dy);
  g.addColorStop(0, color + "75");
  g.addColorStop(0.5, color + "d0");
  g.addColorStop(1, color + "75");
  ctx.strokeStyle = g;
  ctx.lineWidth = 1.05;
  if (p.kind === "inferred" || p.kind === "declared") ctx.setLineDash([3, 5]);
  ctx.stroke();
  ctx.setLineDash([]);
  for (const t of [0, 1]) {
    ctx.beginPath();
    ctx.arc(x + dx * t, y + dy * t, 2.3, 0, Math.PI * 2);
    ctx.fillStyle = p.port;
    ctx.fill();
    ctx.strokeStyle = color;
    ctx.lineWidth = 0.8;
    ctx.stroke();
  }
  if (p.directed) {
    const angle = Math.atan2(dy, dx),
      cx = x + dx * 0.68,
      cy = y + dy * 0.68;
    ctx.beginPath();
    ctx.moveTo(
      cx - 5 * Math.cos(angle - 0.55),
      cy - 5 * Math.sin(angle - 0.55),
    );
    ctx.lineTo(cx, cy);
    ctx.lineTo(
      cx - 5 * Math.cos(angle + 0.55),
      cy - 5 * Math.sin(angle + 0.55),
    );
    ctx.strokeStyle = color;
    ctx.lineWidth = 1.1;
    ctx.stroke();
  }
  ctx.restore();
}
export function drawDirectionCue(ctx, p, time) {
  ctx.save();
  ctx.lineCap = "round";
  if (p.directed) {
    const t = (time / 3200) % 1,
      tail = Math.max(0, t - 0.09),
      alpha = Math.sin(t * Math.PI);
    const g = ctx.createLinearGradient(
      p.x + p.dx * tail,
      p.y + p.dy * tail,
      p.x + p.dx * t,
      p.y + p.dy * t,
    );
    g.addColorStop(0, p.color + "00");
    g.addColorStop(1, p.color);
    ctx.globalAlpha = alpha * 0.85;
    ctx.strokeStyle = g;
    ctx.lineWidth = 2;
    ctx.shadowColor = p.color;
    ctx.shadowBlur = 5;
    ctx.beginPath();
    ctx.moveTo(p.x + p.dx * tail, p.y + p.dy * tail);
    ctx.lineTo(p.x + p.dx * t, p.y + p.dy * t);
    ctx.stroke();
  } else {
    ctx.globalAlpha = 0.12 + 0.08 * Math.sin(time / 1100);
    ctx.strokeStyle = p.color;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(p.x, p.y);
    ctx.lineTo(p.x + p.dx, p.y + p.dy);
    ctx.stroke();
  }
  ctx.restore();
}
