/** World-space miniatures. Fixed type colors are accents, never health/traffic. */
export function createSpatialArt(ctx, project, camera) {
  const brush = createMiniatureBrush(ctx, project, camera);
  const layer = document.createElement("canvas");
  const layerContext = layer.getContext("2d");
  if (!layerContext) throw new Error("Canvas miniature layer is unavailable");
  const miniature = createMiniatureBrush(layerContext, project, camera);
  return {
    ring: brush.ring,
    glow: brush.glow,
    draw(n) {
      if (ctx.globalAlpha === 1) return brush.draw(n);
      // Fade the complete miniature once, not each overlapping surface.
      // Per-face opacity exposes hidden geometry and bright facet seams.
      const dpr = Math.min(devicePixelRatio || 1, 2);
      const size = Math.ceil(140 * camera.zoom * dpr);
      if (layer.width !== size) layer.width = layer.height = size;
      layerContext.setTransform(1, 0, 0, 1, 0, 0);
      layerContext.clearRect(0, 0, size, size);
      const p = project(n.x, n.y, n.z);
      const side = size / dpr;
      layerContext.setTransform(
        dpr,
        0,
        0,
        dpr,
        size / 2 - p.x * dpr,
        size / 2 - p.y * dpr,
      );
      miniature.draw(n);
      ctx.drawImage(layer, p.x - side / 2, p.y - side / 2, side, side);
    },
  };
}

function createMiniatureBrush(ctx, project, camera) {
  const tau = Math.PI * 2;
  const mix = (a, b, t) =>
    "#" +
    [0, 2, 4]
      .map((i) =>
        Math.round(
          parseInt(a.slice(i + 1, i + 3), 16) * (1 - t) +
            parseInt(b.slice(i + 1, i + 3), 16) * t,
        )
          .toString(16)
          .padStart(2, "0"),
      )
      .join("");
  function face(points, fill, stroke) {
    ctx.beginPath();
    points.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)));
    ctx.closePath();
    ctx.fillStyle = fill;
    ctx.fill();
    ctx.strokeStyle = stroke || fill;
    ctx.lineWidth = 0.45;
    ctx.stroke();
  }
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
  function solid(x, y, z, profile, accent, ceramic = false) {
    const segments = camera.zoom < 0.5 ? 16 : 48,
      faces = [];
    for (let j = 0; j < profile.length - 1; j++)
      for (let i = 0; i < segments; i++) {
        const a = (i / segments) * tau,
          b = ((i + 1) / segments) * tau,
          mid = (a + b) / 2;
        const [ya, ra] = profile[j],
          [yb, rb] = profile[j + 1];
        // Cull back surfaces of upright walls; retain upward bevels/domes.
        if (rb >= ra && Math.sin(mid + camera.angle) < 0) continue;
        const points = [
          [a, ya, ra],
          [b, ya, ra],
          [b, yb, rb],
          [a, yb, rb],
        ].map(([angle, dy, r]) =>
          project(x + Math.cos(angle) * r, y + dy, z + Math.sin(angle) * r),
        );
        const light = (Math.cos(mid + camera.angle + 2.35) + 1) / 2;
        const bevel = ra > rb ? 0.16 : 0;
        const spec =
          Math.pow(Math.max(0, Math.cos(mid + camera.angle + 2.0)), 18) * 0.25;
        const base = ceramic
          ? mix("#52616b", accent, 0.32)
          : mix("#17232d", accent, 0.12);
        const color = mix(
          base,
          ceramic ? "#eef6fa" : "#a7c1cf",
          Math.min(0.83, light * (ceramic ? 0.38 : 0.3) + bevel + spec),
        );
        faces.push({
          points,
          color,
          depth: points.reduce((sum, p) => sum + p.depth, 0) / 4,
        });
      }
    faces
      .sort((a, b) => a.depth - b.depth)
      .forEach((f) => face(f.points, f.color));
    const [height, radius] = profile.at(-1);
    if (radius) {
      const p = project(x, y + height, z),
        g = ctx.createLinearGradient(
          p.x - 20 * camera.zoom,
          p.y - 15 * camera.zoom,
          p.x + 20 * camera.zoom,
          p.y + 15 * camera.zoom,
        );
      g.addColorStop(0, ceramic ? "#d6e3eb" : mix("#708a9a", accent, 0.16));
      g.addColorStop(1, mix("#263541", accent, 0.1));
      face(circle(x, y + height, z, radius), g);
      ring(x, y + height, z, radius, mix("#687e8c", accent, 0.3), 0.65);
    }
  }
  function glow(x, y, z, r, color) {
    const p = project(x, y, z),
      rx = r * camera.zoom,
      ry = Math.max(1, rx * Math.sin(camera.tilt));
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.scale(1, ry / rx);
    const gradient = ctx.createRadialGradient(0, 0, 0, 0, 0, rx);
    gradient.addColorStop(0, color + "33");
    gradient.addColorStop(0.6, color + "15");
    gradient.addColorStop(1, color + "00");
    ctx.fillStyle = gradient;
    ctx.beginPath();
    ctx.arc(0, 0, rx, 0, tau);
    ctx.fill();
    ctx.restore();
  }
  function beam(a, b, c, width = 1) {
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
    ctx.strokeStyle = c;
    ctx.lineWidth = width;
    ctx.lineCap = "round";
    ctx.stroke();
  }
  function draw(n) {
    const { x, y, z, color: c, shape } = n;
    ctx.save();
    // Soft contact shadows anchor floating models without a visible stalk.
    glow(x, 1, z, shape === "Pod" ? 17 : 36, "#000000");
    glow(x, y - 3, z, shape === "Pod" ? 15 : 29, c);
    if (shape === "Deployment") {
      solid(
        x,
        y,
        z,
        [
          [0, 23],
          [2, 25],
          [5, 25],
          [7, 22],
        ],
        c,
      );
      ring(x, y + 3, z, 25, c + "88", 0.8);
      const units = [
        { x: x - 10, z: z + 6 },
        { x: x + 10, z: z + 6 },
        { x, z: z - 10 },
      ].sort((a, b) => project(a.x, y, a.z).depth - project(b.x, y, b.z).depth);
      units.forEach((p) => {
        solid(
          p.x,
          y + 7,
          p.z,
          [
            [0, 6],
            [2, 7],
            [24, 7],
            [27, 5.5],
          ],
          c,
        );
        ring(p.x, y + 31, p.z, 7, c, 1.1);
        solid(
          p.x,
          y + 34,
          p.z,
          [
            [0, 3.1],
            [0.5, 3.1],
          ],
          c,
          true,
        );
      });
    } else if (shape === "Service") {
      solid(
        x,
        y,
        z,
        [
          [0, 20],
          [2, 23],
          [7, 23],
          [10, 20],
        ],
        c,
      );
      ring(x, y + 8, z, 22, c + "a0", 1);
      // Recessed central lens and four radial ports imply a routing hub.
      solid(
        x,
        y + 10,
        z,
        [
          [0, 10],
          [2, 11],
          [4, 9],
        ],
        c,
        true,
      );
      ring(x, y + 14, z, 6, "#dceaff", 0.9);
      for (let i = 0; i < 4; i++) {
        const a = (i * tau) / 4 + Math.PI / 4;
        const p = project(x + Math.cos(a) * 13, y + 11, z + Math.sin(a) * 13),
          q = project(x + Math.cos(a) * 20, y + 11, z + Math.sin(a) * 20);
        beam(p, q, c, 1.5);
      }
    } else if (shape === "StatefulSet") {
      solid(
        x,
        y,
        z,
        [
          [0, 16],
          [2, 19],
          [4, 19],
        ],
        c,
      );
      for (let i = 0; i < 3; i++) {
        solid(
          x,
          y + 4 + i * 10,
          z,
          [
            [0, 17],
            [2, 19],
            [7, 19],
            [9, 17],
          ],
          c,
        );
        ring(x, y + 11 + i * 10, z, 19, c + "b0", 0.9);
      }
      ring(x, y + 33, z, 11, "#d7c8ed", 0.7);
      ring(x, y + 33, z, 5, "#d7c8ed88", 0.7);
    } else if (shape === "Pod") {
      solid(
        x,
        y,
        z,
        [
          [0, 3],
          [2, 6],
          [5, 8],
          [16, 8],
          [20, 6],
          [22, 2],
        ],
        c,
        true,
      );
      ring(x, y + 8, z, 8, c, 1.1);
      const p = project(x, y + 22, z);
      ctx.fillStyle = "#fff2c9";
      ctx.beginPath();
      ctx.arc(p.x, p.y, 1.4 * camera.zoom, 0, tau);
      ctx.fill();
    } else {
      solid(
        x,
        y,
        z,
        [
          [0, 16],
          [2, 19],
          [5, 19],
          [7, 16],
          [23, 16],
          [26, 13],
        ],
        c,
      );
      ring(x, y + 7, z, 16, c + "a0", 1);
      ring(x, y + 23, z, 16, c + "a0", 1);
      solid(
        x,
        y + 26,
        z,
        [
          [0, 7],
          [2, 7],
        ],
        c,
        true,
      );
    }
    ctx.restore();
  }
  return { draw, ring, glow };
}

/** Direction accents are illustrative, never measured packet traffic. */
export function drawNamespace(ctx, space, project, camera) {
  const radius =
    Math.max(
      24,
      Math.min(54, Math.min(space.width, space.depth) * camera.zoom * 0.22),
    ) / camera.zoom;
  const corners = (r, y) =>
    Array.from({ length: 6 }, (_, i) => {
      const angle = (i * Math.PI) / 3 + Math.PI / 6;
      return project(
        space.x + Math.cos(angle) * r,
        y,
        space.z + Math.sin(angle) * r,
      );
    });
  function polygon(points, fill, stroke) {
    ctx.beginPath();
    points.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)));
    ctx.closePath();
    ctx.fillStyle = fill;
    ctx.fill();
    ctx.strokeStyle = stroke;
    ctx.lineWidth = 0.8;
    ctx.stroke();
  }
  ctx.save();
  for (const [r, bottom, top] of [
    [radius, 0, radius * 0.18],
    [radius * 0.81, radius * 0.29, radius * 0.43],
  ]) {
    const a = corners(r, bottom),
      b = corners(r, top);
    const sides = a.map((p, i) => ({
      points: [p, a[(i + 1) % 6], b[(i + 1) % 6], b[i]],
      depth: (p.depth + a[(i + 1) % 6].depth) / 2,
    }));
    sides
      .sort((a, b) => a.depth - b.depth)
      .forEach((side) => polygon(side.points, "#1c303b", "#38515e"));
    const p = project(space.x, top, space.z);
    const gradient = ctx.createLinearGradient(p.x, p.y - 30, p.x, p.y + 30);
    gradient.addColorStop(0, "#496573");
    gradient.addColorStop(1, "#1c303c");
    polygon(b, gradient, space.color + "bb");
  }
  polygon(corners(radius * 0.48, radius * 0.44), "#162a35", space.color);
  polygon(
    corners(radius * 0.21, radius * 0.45),
    space.color + "30",
    space.color + "99",
  );
  ctx.restore();
  return {
    radius: radius * camera.zoom,
    center: project(space.x, radius * 0.2, space.z),
  };
}

export function edgeGeometry(a, b, project, zoom, edge) {
  const start = project(a.x, a.y + 12 * (a.scale ?? 1), a.z),
    end = project(b.x, b.y + 12 * (b.scale ?? 1), b.z),
    dx = end.x - start.x,
    dy = end.y - start.y,
    length = Math.hypot(dx, dy);
  if (length < 2) return null;
  const trimA = Math.min(
      length * 0.25,
      (a.shape === "Pod" ? 11 : 27) * zoom * (a.scale ?? 1),
    ),
    trimB = Math.min(
      length * 0.25,
      (b.shape === "Pod" ? 11 : 27) * zoom * (b.scale ?? 1),
    );
  return {
    x: start.x + (dx / length) * trimA,
    y: start.y + (dy / length) * trimA,
    dx: (dx / length) * (length - trimA - trimB),
    dy: (dy / length) * (length - trimA - trimB),
    directed: edge.directed !== false,
    kind: edge.kind,
    color:
      {
        ownership: "#8cdcc6",
        resolved: "#97b8ed",
        declared: "#9caac4",
        inferred: "#d8bd8a",
        observed: "#90ddd9",
      }[edge.kind] || "#acbdca",
  };
}
export function drawRelationship(ctx, p) {
  const { x, y, dx, dy, color } = p;
  ctx.save();
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(x + dx, y + dy);
  ctx.strokeStyle = color + "0d";
  ctx.lineWidth = 7;
  ctx.stroke();
  const g = ctx.createLinearGradient(x, y, x + dx, y + dy);
  g.addColorStop(0, color + "75");
  g.addColorStop(0.5, color + "d0");
  g.addColorStop(1, color + "75");
  ctx.strokeStyle = g;
  ctx.lineWidth = 1.05;
  if (p.kind === "inferred") ctx.setLineDash([3, 5]);
  ctx.stroke();
  ctx.setLineDash([]);
  for (const t of [0, 1]) {
    ctx.beginPath();
    ctx.arc(x + dx * t, y + dy * t, 2.3, 0, Math.PI * 2);
    ctx.fillStyle = "#13222c";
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
