import { buildSpatialModel, matchesResource } from "./spatial-model";
import { spatialDetails } from "./spatial-details";
import { esc } from "./format.js";

/** Canvas and DOM ownership is confined to this mounted view. No global listeners. */
export function createSpatialRenderer(root, initial) {
  const $ = (s) => root.querySelector(s),
    canvas = $("#world"),
    ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas 2D is unavailable");
  let input = { ...initial },
    nodes = [],
    edges = [],
    spaces = [],
    byId = new Map(),
    neighbors = new Set();
  let camera = { angle: -0.52, tilt: 0.6, zoom: 1, px: 0, py: 0 },
    selected = null,
    history = [],
    onlyIssues = false,
    nsFilter = null,
    hit = [],
    w = 0,
    h = 0,
    drag = null,
    notice = "",
    browseAll = false,
    disposed = false;
  const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
  let anim = 0;
  function project(x, y, z) {
    const c = Math.cos(camera.angle),
      s = Math.sin(camera.angle),
      rx = x * c - z * s,
      rz = x * s + z * c;
    return {
      x: w / 2 + camera.px + rx * camera.zoom,
      y:
        h * 0.49 +
        camera.py +
        (rz * Math.sin(camera.tilt) - y * Math.cos(camera.tilt)) * camera.zoom,
      depth: rz,
    };
  }
  function poly(points, fill, stroke) {
    ctx.beginPath();
    points.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)));
    ctx.closePath();
    if (fill) {
      ctx.fillStyle = fill;
      ctx.fill();
    }
    if (stroke) {
      ctx.strokeStyle = stroke;
      ctx.lineWidth = 1;
      ctx.stroke();
    }
  }
  function line(a, b, color, width = 1) {
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.stroke();
  }
  function text(str, x, y, color, size = 12) {
    ctx.fillStyle = color;
    ctx.font = `${size}px -apple-system, BlinkMacSystemFont, sans-serif`;
    ctx.fillText(str, x, y);
  }
  function visible(n) {
    // Traversing an explicit edge can cross the overview filters. Keep the
    // selected object and its immediate context visible in that case.
    if (n.id === selected || neighbors.has(n.id)) return true;
    return (
      matchesResource(n, input.resource) &&
      (input.namespace === "all" || n.ns === input.namespace) &&
      (nsFilter === null || n.ns === nsFilter) &&
      (!onlyIssues || n.issue) &&
      (input.resource !== "all" || n.primary || camera.zoom > 1.25)
    );
  }
  // Resource silhouettes are built in world coordinates, so orbit and top view
  // preserve their volume. Shapes describe kinds, not replica or traffic counts.
  function tint(hex, factor) {
    const rgb = hex
      .match(/[a-f0-9]{2}/gi)
      .map((v) => Math.min(255, Math.round(parseInt(v, 16) * factor)));
    return "#" + rgb.map((v) => v.toString(16).padStart(2, "0")).join("");
  }
  function ring(x, y, z, r, color, width = 1) {
    const pts = Array.from({ length: 41 }, (_, i) => {
      const a = (i / 40) * Math.PI * 2;
      return project(x + Math.cos(a) * r, y, z + Math.sin(a) * r);
    });
    ctx.beginPath();
    pts.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)));
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.stroke();
  }
  function lathe(x, y, z, profile, color) {
    const segments = camera.zoom < 0.5 ? 8 : 24,
      faces = [];
    for (let j = 0; j < profile.length - 1; j++)
      for (let i = 0; i < segments; i++) {
        const a = (i / segments) * Math.PI * 2,
          b = ((i + 1) / segments) * Math.PI * 2;
        const [ya, ra] = profile[j],
          [yb, rb] = profile[j + 1];
        const vertices = [
          [a, ya, ra],
          [b, ya, ra],
          [b, yb, rb],
          [a, yb, rb],
        ].map(([angle, dy, r]) =>
          project(x + Math.cos(angle) * r, y + dy, z + Math.sin(angle) * r),
        );
        const light =
          0.48 + (0.43 * (Math.cos(a + camera.angle - 2.2) + 1)) / 2;
        faces.push({
          vertices,
          depth: vertices.reduce((sum, v) => sum + v.depth, 0) / 4,
          fill: tint(color, light),
        });
      }
    faces
      .sort((a, b) => a.depth - b.depth)
      .forEach((f) => poly(f.vertices, f.fill));
    const [top, r] = profile[profile.length - 1];
    if (r > 0) {
      poly(
        Array.from({ length: segments }, (_, i) => {
          const a = (i / segments) * Math.PI * 2;
          return project(x + Math.cos(a) * r, y + top, z + Math.sin(a) * r);
        }),
        tint(color, 1.08),
      );
      ring(x, y + top, z, r, color + "c0");
    }
  }
  function capsule(x, y, z, r, height, color) {
    lathe(
      x,
      y,
      z,
      [
        [0, 0],
        [1, r * 0.65],
        [3, r],
        [height - 3, r],
        [height - 1, r * 0.65],
        [height, 0],
      ],
      color,
    );
  }
  function drawResource(n) {
    const { x, y, z, shape: kind } = n,
      c = n.color;
    // Grounding halo retains a common selection anchor across silhouettes.
    ring(x, y - 2, z, kind === "Pod" ? 10 : 26, c + "35");
    if (kind === "StatefulSet") {
      // Persistent storage: three rounded disk layers with readable seams.
      for (let j = 0; j < 3; j++) {
        lathe(
          x,
          y + j * 10,
          z,
          [
            [0, 16],
            [2, 18],
            [7, 18],
            [9, 16],
          ],
          c,
        );
        ring(x, y + j * 10 + 8, z, 17, c + "b0");
      }
      ring(x, y + 29, z, 10, "#eee1ff", 1.2);
      const light = project(x - 7, y + 25, z + 16);
      ctx.fillStyle = "#e8dbff";
      ctx.beginPath();
      ctx.arc(light.x, light.y, 1.6 * camera.zoom, 0, Math.PI * 2);
      ctx.fill();
    } else if (kind === "Service") {
      // Network hub: radial ports make this distinct even directly overhead.
      const ports = Array.from({ length: 4 }, (_, i) => {
        const a = (i * Math.PI) / 2 + Math.PI / 4;
        return { x: x + Math.cos(a) * 25, z: z + Math.sin(a) * 25 };
      });
      ports.forEach((p) => {
        line(
          project(x, y + 7, z),
          project(p.x, y + 7, p.z),
          tint(c, 0.55),
          5 * camera.zoom,
        );
        line(
          project(x, y + 8, z),
          project(p.x, y + 8, p.z),
          c,
          1.2 * camera.zoom,
        );
      });
      [...ports.map((p) => ({ ...p, hub: false })), { x, z, hub: true }]
        .sort((a, b) => project(a.x, y, a.z).depth - project(b.x, y, b.z).depth)
        .forEach((p) => {
          if (p.hub) {
            lathe(
              x,
              y,
              z,
              [
                [0, 12],
                [3, 15],
                [15, 15],
                [19, 11],
              ],
              c,
            );
            ring(x, y + 20, z, 6, "#d7e4ff", 1.4);
          } else
            lathe(
              p.x,
              y + 3,
              p.z,
              [
                [0, 4],
                [2, 6],
                [7, 6],
                [9, 4],
              ],
              c,
            );
        });
    } else if (kind === "Deployment") {
      // Replica group: a small platform supporting three independent units.
      lathe(
        x,
        y,
        z,
        [
          [0, 20],
          [3, 22],
          [5, 20],
        ],
        tint(c, 0.65),
      );
      const units = [
        { x: x - 10, z: z + 6 },
        { x: x + 10, z: z + 6 },
        { x, z: z - 10 },
      ];
      units
        .sort((a, b) => project(a.x, y, a.z).depth - project(b.x, y, b.z).depth)
        .forEach((p) => {
          capsule(p.x, y + 5, p.z, 6.5, 25, c);
          ring(p.x, y + 23, p.z, 6.5, "#c5ffed", 1.3);
        });
    } else if (kind === "Pod") {
      // Pod: one enclosed runtime capsule, with a luminous equatorial seam.
      capsule(x, y, z, 7, 19, c);
      ring(x, y + 9, z, 7, "#fff1bc", 1.2);
    } else {
      lathe(
        x,
        y,
        z,
        [
          [0, 14],
          [5, 20],
          [15, 20],
          [25, 10],
        ],
        c,
      );
      ring(x, y + 26, z, 8, c);
    }
  }
  function draw() {
    if (disposed) return;
    neighbors = new Set(
      edges
        .filter((e) => e.a === selected || e.b === selected)
        .flatMap((e) => [e.a, e.b]),
    );
    ctx.clearRect(0, 0, w, h);
    hit = [];
    root.dataset.visibleEdges = "0";
    let visibleEdges = 0;
    for (let i = -1000; i <= 1000; i += 50) {
      line(project(i, 0, -1000), project(i, 0, 1000), "#18232e");
      line(project(-1000, 0, i), project(1000, 0, i), "#18232e");
    }
    spaces
      .slice()
      .sort((a, b) => project(a.x, 0, a.z).depth - project(b.x, 0, b.z).depth)
      .forEach((s) => {
        ctx.globalAlpha = nsFilter !== null && nsFilter !== s.name ? 0.2 : 1;
        const pts = [
          [-s.width / 2, -s.depth / 2],
          [s.width / 2, -s.depth / 2],
          [s.width / 2, s.depth / 2],
          [-s.width / 2, s.depth / 2],
        ].map(([x, z]) => project(s.x + x, 0, s.z + z));
        poly(pts, "#14222a", s.color + "65");
        poly(
          [
            pts[3],
            pts[2],
            { x: pts[2].x, y: pts[2].y + 12 },
            { x: pts[3].x, y: pts[3].y + 12 },
          ],
          "#0c171f",
          "#2a3b45",
        );
        const label = project(
          s.x - s.width / 2 + 12,
          0,
          s.z - s.depth / 2 - 24,
        );
        text(s.label.toUpperCase(), label.x, label.y, s.color, 12);
        text(s.desc, label.x, label.y + 17, "#8496a5", 11);
        ctx.globalAlpha = 1;
      });
    const connected = new Set([selected]);
    edges
      .filter((e) => e.a === selected || e.b === selected)
      .forEach((e) => {
        connected.add(e.a);
        connected.add(e.b);
        const a = byId.get(e.a),
          b = byId.get(e.b);
        if (visible(a) && visible(b)) {
          visibleEdges++;
          line(
            project(a.x, a.y + 15, a.z),
            project(b.x, b.y + 15, b.z),
            "#b7f3df",
            2,
          );
        }
      });
    nodes
      .filter(visible)
      .filter((n) => {
        const p = project(n.x, n.y, n.z),
          margin = 90 * camera.zoom + 40;
        return (
          p.x > -margin && p.x < w + margin && p.y > -margin && p.y < h + margin
        );
      })
      .sort(
        (a, b) => project(a.x, a.y, a.z).depth - project(b.x, b.y, b.z).depth,
      )
      .forEach((n) => {
        ctx.globalAlpha = selected !== null && !connected.has(n.id) ? 0.3 : 1;
        const height = n.shape === "Pod" ? 18 : 32;
        const p = project(n.x, n.y, n.z),
          c = n.color;
        line(project(n.x, 0, n.z), p, "#3c5360");
        drawResource(n);
        if (n.id === selected) {
          ctx.beginPath();
          ctx.ellipse(
            p.x,
            p.y + 6,
            29 * camera.zoom,
            12 * camera.zoom,
            0,
            0,
            Math.PI * 2,
          );
          ctx.strokeStyle = "#d2fff0";
          ctx.lineWidth = 2;
          ctx.stroke();
        }
        if (n.issue) {
          ctx.beginPath();
          ctx.arc(
            p.x + 18 * camera.zoom,
            p.y - height * camera.zoom,
            4,
            0,
            Math.PI * 2,
          );
          ctx.fillStyle = "#ffa26e";
          ctx.fill();
        }
        if (
          (n.shape !== "Pod" && camera.zoom > 0.6) ||
          camera.zoom > 1.8 ||
          selected === n.id
        ) {
          ctx.textAlign = "center";
          text(
            n.name,
            p.x,
            p.y + 23 * camera.zoom,
            "#d6e3ef",
            n.shape === "Pod" ? 11 : 12,
          );
          ctx.textAlign = "left";
        }
        hit.push({
          id: n.id,
          x: p.x,
          y: p.y - (height * camera.zoom) / 2,
          r: Math.max(
            17,
            (n.kind === "Service" ? 32 : n.shape === "Pod" ? 13 : 26) *
              camera.zoom,
          ),
        });
        ctx.globalAlpha = 1;
      });
    root.dataset.visibleNodes = String(hit.length);
    root.dataset.visibleEdges = String(visibleEdges);
    root.dataset.selected = selected || "";
    $("#zoom").textContent = Math.round(camera.zoom * 100) + "%";
    $("#level").textContent =
      (camera.zoom > 1.25
        ? "RESOURCE VIEW · Pods expanded"
        : "CLUSTER VIEW · Primary resources") +
      " · " +
      (selected === null
        ? "Select a resource to reveal relationships"
        : "One-hop relationships");
    $("#direction").style.transformOrigin = "75px 32px";
    $("#direction").style.transform =
      `rotate(${(camera.angle * 180) / Math.PI}deg)`;
  }
  function move(target) {
    cancelAnimationFrame(anim);
    const start = { ...camera },
      t0 = performance.now();
    function frame(t) {
      let k = reduced ? 1 : Math.min(1, (t - t0) / 350);
      k = 1 - Math.pow(1 - k, 3);
      Object.keys(target).forEach(
        (key) => (camera[key] = start[key] + (target[key] - start[key]) * k),
      );
      draw();
      if (k < 1) anim = requestAnimationFrame(frame);
    }
    anim = requestAnimationFrame(frame);
  }
  function fit() {
    nsFilter = null;
    updateNS();
    camera.px = 0;
    camera.py = 0;
    const relevant = spaces.filter(
      (s) => input.namespace === "all" || s.name === input.namespace,
    );
    const corners = relevant.flatMap((s) =>
      [
        [-s.width / 2, -s.depth / 2],
        [s.width / 2, -s.depth / 2],
        [s.width / 2, s.depth / 2],
        [-s.width / 2, s.depth / 2],
      ].map(([dx, dz]) => {
        const c = Math.cos(camera.angle),
          sn = Math.sin(camera.angle);
        return {
          x: (s.x + dx) * c - (s.z + dz) * sn,
          y: ((s.x + dx) * sn + (s.z + dz) * c) * Math.sin(camera.tilt),
        };
      }),
    );
    const minX = Math.min(0, ...corners.map((p) => p.x)),
      maxX = Math.max(0, ...corners.map((p) => p.x)),
      minY = Math.min(0, ...corners.map((p) => p.y)),
      maxY = Math.max(0, ...corners.map((p) => p.y));
    const width = w < 760 ? w - 50 : w - 610,
      zoom = Math.max(
        0.05,
        Math.min(
          0.92,
          width / (maxX - minX + 80),
          (h - 200) / (maxY - minY + 100),
        ),
      );
    move({
      zoom,
      px: (-(minX + maxX) / 2) * zoom,
      py: (-(minY + maxY) / 2) * zoom,
    });
    $("#crumb").textContent =
      "/ " + (input.namespace === "all" ? "All namespaces" : input.namespace);
  }
  function focus(n) {
    nsFilter = null;
    updateNS();
    const zoom = Math.min(2.25, Math.max(1.55, camera.zoom));
    const c = Math.cos(camera.angle),
      s = Math.sin(camera.angle);
    move({
      zoom,
      px: -(n.x * c - n.z * s) * zoom,
      py:
        -(
          (n.x * s + n.z * c) * Math.sin(camera.tilt) -
          n.y * Math.cos(camera.tilt)
        ) * zoom,
    });
  }
  let detailView = "overview";
  function select(id, remember = true) {
    notice = "";
    $("#spatial-message").textContent = "";
    detailView = "overview";
    $(".left").classList.remove("open");
    $("#mobile-nav").setAttribute("aria-expanded", "false");
    if (remember && selected !== null && selected !== id)
      history.push(selected);
    if (!byId.has(id)) return;
    selected = id;
    $("#back").disabled = !history.length;
    renderInspector();
    draw();
  }
  function renderInspector() {
    $("#inspector").classList.toggle("selected", selected !== null);
    const n = byId.get(selected);
    if (!n) {
      $("#inspector").innerHTML =
        `<div class="eyebrow">A new perspective</div><div class="intro-glyph">◇</div><h2>Explore your<br>infrastructure.</h2><p>Move from the big picture to a single pod. Follow relationships without losing your place.</p><div class="section"><div class="stat"><span>Namespaces</span><b>${spaces.filter((s) => s.name).length}</b></div><div class="stat"><span>Resources</span><b>${nodes.length}</b></div><div class="stat"><span>Relationships</span><b>${edges.length}</b></div></div><p class="small">Select a resource on the map, or search by name, kind or namespace.</p><p class="small">${esc(sourceCaption())}</p>`;
      return;
    }
    $("#crumb").textContent = "/ " + (n.ns || "Cluster scope") + " / " + n.name;
    $("#inspector").innerHTML =
      `<div class="inspector-head"><button class="close" aria-label="Clear selection">×</button><div class="eyebrow" style="color:${n.color}">${esc(n.kind)} · Resource details</div><h2>${esc(n.name)}</h2><p class="identity">${esc(input.graph?.clusterId || "Cluster")} / ${esc(n.ns || "Cluster scope")}</p><div class="inspector-actions"><span class="status ${n.issue ? "warn" : ""}">${esc(n.health)} · ${(n.graphNode.findingRefs || []).length} findings</span><button id="spatial-focus" class="primary">Focus resource</button></div></div><nav class="detail-nav" aria-label="Resource detail sections">${["overview", "config", "events", "relations"].map((v) => `<button data-detail="${v}" aria-pressed="${v === detailView}" class="${v === detailView ? "active" : ""}">${{ overview: "Overview", config: "Config", events: "Events", relations: "Relations" }[v]}</button>`).join("")}</nav><div class="inspector-body" id="detail-body"></div><div class="inspector-foot">${esc(sourceCaption())}</div>`;
    $("#spatial-focus").onclick = () => focus(n);
    $(".close").onclick = () => clearSelection();
    root.querySelectorAll("[data-detail]").forEach(
      (b) =>
        (b.onclick = () => {
          detailView = b.dataset.detail;
          root.querySelectorAll("[data-detail]").forEach((t) => {
            t.classList.toggle("active", t === b);
            t.setAttribute("aria-pressed", t === b);
          });
          renderDetails(n);
        }),
    );
    renderDetails(n);
  }
  function sourceCaption() {
    return `${input.snapshot.source?.mode || "Snapshot"} · ${input.snapshot.collectedAt || input.graph?.generatedAt || "Timestamp unavailable"}`;
  }
  function renderDetails(n) {
    $("#detail-body").innerHTML = spatialDetails(
      n,
      detailView,
      input,
      nodes,
      edges,
    );
    $("#detail-body").scrollTop = 0;
    $("#detail-body")
      .querySelectorAll("[data-node]")
      .forEach(
        (b) =>
          (b.onclick = () => {
            select(b.dataset.node);
            focus(byId.get(selected));
          }),
      );
  }
  function clearSelection() {
    selected = null;
    $("#crumb").textContent =
      "/ " + (input.namespace === "all" ? "All namespaces" : input.namespace);
    renderInspector();
    draw();
    canvas.focus();
  }
  function updateNS() {
    root.querySelectorAll("[data-ns]").forEach((b) => {
      b.classList.toggle("active", b.dataset.ns === nsFilter);
      b.setAttribute("aria-pressed", b.dataset.ns === nsFilter);
    });
  }
  function renderNavigation() {
    $("#namespaces").innerHTML = '<div class="eyebrow">Namespaces</div>';
    spaces
      .filter((s) => input.namespace === "all" || s.name === input.namespace)
      .forEach((s) => {
        const b = document.createElement("button");
        b.className = "ns";
        b.dataset.ns = s.name;
        b.setAttribute("aria-pressed", s.name === nsFilter);
        b.innerHTML = `<i class="swatch" style="background:${s.color}"></i>${esc(s.label)}<span>${nodes.filter((n) => n.ns === s.name).length}</span>`;
        b.onclick = () => {
          if (nsFilter === s.name) {
            fit();
            return;
          }
          selected = null;
          renderInspector();
          focus({ x: s.x, y: 0, z: s.z });
          nsFilter = s.name;
          updateNS();
          $("#crumb").textContent = "/ " + s.label;
          draw();
        };
        $("#namespaces").append(b);
      });
    $("#count").textContent = nodes.length;
    $("#source-caption").textContent = sourceCaption();
    $("#breadcrumb").textContent =
      input.snapshot.eks?.cluster?.name ||
      input.snapshot.kubernetes?.context ||
      "Cluster";
    renderSearch();
  }
  function renderSearch() {
    const q = $("#search").value.trim().toLowerCase();
    const matches = nodes.filter(
      (n) =>
        matchesResource(n, input.resource) &&
        (input.namespace === "all" || n.ns === input.namespace) &&
        (!q || (n.name + " " + n.kind + " " + n.ns).toLowerCase().includes(q)),
    );
    $("#browse-resources").textContent = browseAll
      ? "Hide resource list"
      : `Browse all ${matches.length} resources`;
    $("#browse-resources").setAttribute(
      "aria-expanded",
      String(browseAll || !!q),
    );
    $("#results").innerHTML =
      !q && !browseAll
        ? ""
        : matches.length
          ? matches
              .map(
                (n) =>
                  `<button data-result="${esc(n.id)}">${esc(n.name)}<span class="small"> · ${esc(n.kind)}</span></button>`,
              )
              .join("")
          : '<div class="empty">No resources found</div>';
    $("#results")
      .querySelectorAll("[data-result]")
      .forEach(
        (b) =>
          (b.onclick = () => {
            onlyIssues = false;
            $("#issues").classList.remove("active");
            $("#issues").setAttribute("aria-pressed", "false");
            select(b.dataset.result);
            focus(byId.get(selected));
          }),
      );
  }
  $("#search").oninput = renderSearch;
  $("#browse-resources").onclick = () => {
    browseAll = !browseAll;
    renderSearch();
  };
  $("#mobile-nav").onclick = () => {
    $(".left").classList.toggle("open");
    $("#mobile-nav").setAttribute(
      "aria-expanded",
      $(".left").classList.contains("open"),
    );
  };
  $("#issues").onclick = () => {
    onlyIssues = !onlyIssues;
    $("#issues").classList.toggle("active", onlyIssues);
    $("#issues").setAttribute("aria-pressed", onlyIssues);
    draw();
  };
  function zoomBy(f) {
    move({ zoom: Math.max(0.05, Math.min(4, camera.zoom * f)) });
  }
  $("#plus").onclick = () => zoomBy(1.3);
  $("#minus").onclick = () => zoomBy(1 / 1.3);
  $("#home").onclick = $("#breadcrumb").onclick = () => {
    selected = null;
    onlyIssues = false;
    $("#issues").classList.remove("active");
    $("#issues").setAttribute("aria-pressed", "false");
    renderInspector();
    fit();
  };
  $("#rotate").onclick = () => move({ angle: camera.angle + Math.PI / 4 });
  $("#back").onclick = () => {
    if (history.length) {
      select(history.pop(), false);
      focus(byId.get(selected));
    }
  };
  function mode(top) {
    move({ tilt: top ? Math.PI / 2 : 0.6, angle: top ? 0 : -0.52 });
    $("#top").classList.toggle("active", top);
    $("#spatial").classList.toggle("active", !top);
    $("#top").setAttribute("aria-pressed", top);
    $("#spatial").setAttribute("aria-pressed", !top);
  }
  $("#top").onclick = () => mode(true);
  $("#spatial").onclick = () => mode(false);
  function pick(e) {
    const rect = canvas.getBoundingClientRect(),
      x = e.clientX - rect.left,
      y = e.clientY - rect.top;
    return hit
      .slice()
      .reverse()
      .find((p) => Math.hypot(p.x - x, p.y - y) < p.r);
  }
  canvas.onpointerdown = (e) => {
    cancelAnimationFrame(anim);
    drag = {
      x: e.clientX,
      y: e.clientY,
      lastX: e.clientX,
      lastY: e.clientY,
      moved: false,
    };
    canvas.setPointerCapture(e.pointerId);
  };
  canvas.onpointermove = (e) => {
    if (!drag) return;
    const dx = e.clientX - drag.lastX,
      dy = e.clientY - drag.lastY;
    drag.moved ||= Math.hypot(e.clientX - drag.x, e.clientY - drag.y) > 4;
    if (e.shiftKey) {
      camera.angle += dx * 0.006;
      camera.tilt = Math.max(0.2, Math.min(1.57, camera.tilt + dy * 0.004));
    } else {
      camera.px += dx;
      camera.py += dy;
    }
    drag.lastX = e.clientX;
    drag.lastY = e.clientY;
    draw();
  };
  canvas.onpointerup = (e) => {
    if (drag && !drag.moved) {
      const p = pick(e);
      if (p) select(p.id);
    }
    drag = null;
  };
  canvas.onpointercancel = () => (drag = null);
  canvas.ondblclick = (e) => {
    const p = pick(e);
    if (p) {
      select(p.id);
      focus(byId.get(p.id));
    }
  };
  canvas.addEventListener(
    "wheel",
    (e) => {
      e.preventDefault();
      cancelAnimationFrame(anim);
      const rect = canvas.getBoundingClientRect(),
        mx = e.clientX - rect.left - w / 2,
        my = e.clientY - rect.top - h * 0.49,
        old = camera.zoom;
      camera.zoom = Math.max(
        0.05,
        Math.min(4, old * Math.exp(-e.deltaY * 0.0015)),
      );
      const f = camera.zoom / old;
      camera.px = mx - (mx - camera.px) * f;
      camera.py = my - (my - camera.py) * f;
      draw();
    },
    { passive: false },
  );
  root.onkeydown = (e) => {
    if (e.target !== canvas) return;
    const k = e.key.toLowerCase();
    if (
      [
        "arrowleft",
        "arrowright",
        "arrowup",
        "arrowdown",
        "+",
        "=",
        "-",
        "q",
        "e",
        "0",
        "escape",
      ].includes(k)
    ) {
      e.preventDefault();
      cancelAnimationFrame(anim);
      if (k === "arrowleft") camera.px += 40;
      if (k === "arrowright") camera.px -= 40;
      if (k === "arrowup") camera.py += 40;
      if (k === "arrowdown") camera.py -= 40;
      if (k === "q") camera.angle -= 0.12;
      if (k === "e") camera.angle += 0.12;
      if (k === "+" || k === "=") zoomBy(1.2);
      if (k === "-") zoomBy(1 / 1.2);
      if (k === "0") fit();
      if (k === "escape") {
        clearSelection();
      }
      draw();
    }
  };
  function resize() {
    w = canvas.clientWidth;
    h = canvas.clientHeight;
    const dpr = Math.min(devicePixelRatio || 1, 2);
    canvas.width = w * dpr;
    canvas.height = h * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    draw();
  }
  function update(next) {
    const scroll = $("#detail-body")?.scrollTop || 0;
    const listScroll = $("#results").scrollTop;
    const active = root.contains(document.activeElement)
      ? document.activeElement
      : null;
    const focusKey = active?.dataset?.node
      ? ["node", active.dataset.node]
      : active?.dataset?.result
        ? ["result", active.dataset.result]
        : active?.dataset?.detail
          ? ["detail", active.dataset.detail]
          : null;
    const hadNodes = nodes.length > 0;
    const oldNamespace = input.namespace,
      oldResource = input.resource;
    input = { ...next };
    ({ nodes, edges, spaces, byId } = buildSpatialModel(input));
    history = history.filter((id) => byId.has(id));
    $("#back").disabled = !history.length;
    if (selected && !byId.has(selected)) {
      notice = "The selected resource is no longer in this graph revision.";
      selected = null;
    }
    if (nsFilter !== null && !spaces.some((s) => s.name === nsFilter))
      nsFilter = null;
    if (oldNamespace !== input.namespace || oldResource !== input.resource) {
      selected = null;
      nsFilter = null;
      notice = "";
    }
    $("#spatial-message").textContent =
      notice ||
      (!nodes.length
        ? "No topology resources available. The classic view remains available."
        : "");
    renderNavigation();
    renderInspector();
    if ($("#detail-body")) $("#detail-body").scrollTop = scroll;
    $("#results").scrollTop = listScroll;
    if (focusKey)
      Array.from(root.querySelectorAll("[data-" + focusKey[0] + "]"))
        .find((el) => el.dataset[focusKey[0]] === focusKey[1])
        ?.focus({ preventScroll: true });
    draw();
    if (
      (!hadNodes && nodes.length) ||
      oldNamespace !== input.namespace ||
      oldResource !== input.resource
    )
      fit();
  }
  update(input);
  resize();
  fit();
  const observer = new ResizeObserver(resize);
  observer.observe(canvas);
  return {
    update,
    dispose() {
      disposed = true;
      cancelAnimationFrame(anim);
      observer.disconnect();
      root.onkeydown = null;
    },
  };
}
