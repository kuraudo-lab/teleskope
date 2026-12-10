import { spatialTheme, spatialAccent } from "./spatial-theme.js";
import { buildSpatialModel, matchesResource } from "./spatial-model";
import { spatialDetails } from "./spatial-details";
import { spatialLevel, MIN_SPATIAL_ZOOM } from "./spatial-camera";
import { createSpatialMorph, spatialPose } from "./spatial-morph";
import {
  createSpatialArt,
  edgeGeometry,
  drawRelationship,
  drawDirectionCue,
} from "./spatial-art.js";
import { drawLightModel } from "./spatial-light-art.js";
import { spatialFamilies } from "./spatial-catalog.js";
import { esc } from "./format.js";

/** Canvas and DOM ownership is confined to this mounted view. No global listeners. */
export function createSpatialRenderer(root, initial) {
  const $ = (s) => root.querySelector(s),
    canvas = $("#world"),
    ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas 2D is unavailable");
  let theme =
    document.documentElement.dataset.theme === "light" ? "light" : "dark";
  let palette = spatialTheme(theme);
  const accent = (color) => spatialAccent(color, theme);
  let input = { ...initial },
    nodes = [],
    edges = [],
    spaces = [],
    byId = new Map(),
    spaceByName = new Map(),
    owners = new Map(),
    neighbors = new Set();
  let camera = { angle: 0, tilt: Math.PI / 2, zoom: 0.55, px: 0, py: 0 },
    selected = null,
    history = [],
    onlyIssues = false,
    nsFilter = null,
    familyFilter = null,
    showRelations = true,
    topView = new URL(location.href).searchParams.get("view") !== "spatial",
    spatialOrbit = { angle: -0.52, tilt: 0.6 },
    hit = [],
    namespaceHit = [],
    level = "namespaces",
    w = 0,
    h = 0,
    drag = null,
    notice = "",
    browseAll = false,
    disposed = false,
    restoredView = false;

  if (!topView) Object.assign(camera, spatialOrbit);
  let anim = 0;
  const morph = createSpatialMorph();
  let morphFrame = 0;
  let morphState = { expansion: 0, detail: 0, active: false };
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
    if (morphState.expansion === 0) return false;
    // Traversing an explicit edge can cross the overview filters. Keep the
    // selected object and its immediate context visible in that case.
    if (n.id === selected || neighbors.has(n.id)) return true;
    return (
      matchesResource(n, input.resource) &&
      (input.namespace === "all" || n.ns === input.namespace) &&
      (nsFilter === null || n.ns === nsFilter) &&
      (!familyFilter || n.family === familyFilter) &&
      (!onlyIssues || n.issue)
    );
  }
  const art = createSpatialArt(ctx, project, camera);
  const effects = $("#spatial-effects"),
    fx = effects.getContext("2d");
  if (!fx) throw new Error("Canvas effects are unavailable");
  let paths = [],
    motionEnabled = true,
    motionFrame = 0,
    lastMotionTime = 0,
    inView = true,
    motionTicks = 0;
  const motionQuery = matchMedia("(prefers-reduced-motion: reduce)");
  function paintMotion(time) {
    fx.clearRect(0, 0, w, h);
    paths.forEach((p) => drawDirectionCue(fx, p, time));
  }
  function syncMotion() {
    cancelAnimationFrame(motionFrame);
    motionFrame = 0;
    const state = disposed
      ? "disposed"
      : motionQuery.matches
        ? "reduced"
        : !motionEnabled
          ? "paused"
          : document.hidden || !inView
            ? "hidden"
            : morphState.active
              ? "transitioning"
              : !paths.length
                ? "idle"
                : "running";
    root.dataset.motionState = state;
    $("#motion").setAttribute(
      "aria-pressed",
      String(motionEnabled && !motionQuery.matches),
    );
    $("#motion").disabled = motionQuery.matches;
    $("#motion").textContent =
      motionQuery.matches || !motionEnabled ? "Motion off" : "Motion";
    fx.clearRect(0, 0, w, h);
    if (state !== "running") return;
    function tick(time) {
      if (disposed) return;
      if (time - lastMotionTime >= 1000 / 30) {
        paintMotion(time);
        lastMotionTime = time;
        root.dataset.motionFrame = String(++motionTicks);
      }
      motionFrame = requestAnimationFrame(tick);
    }
    motionFrame = requestAnimationFrame(tick);
  }
  function draw() {
    const renderStart = performance.now();
    if (disposed) return;
    cancelAnimationFrame(morphFrame);
    morphFrame = 0;
    neighbors = new Set(
      edges
        .filter((e) => e.a === selected || e.b === selected)
        .flatMap((e) => [e.a, e.b]),
    );
    ctx.clearRect(0, 0, w, h);
    hit = [];
    namespaceHit = [];
    level = spatialLevel(camera.zoom);
    morphState = morph.sample(
      level,
      performance.now(),
      motionQuery.matches || !motionEnabled || document.hidden || !inView,
    );
    root.dataset.morphState = morphState.active ? "running" : "settled";
    root.dataset.morphExpansion = morphState.expansion.toFixed(4);
    root.dataset.morphDetail = morphState.detail.toFixed(4);
    const posed = nodes
      .filter(visible)
      .map((n) => {
        const space = spaceByName.get(n.ns) || n;
        const origin = owners.get(n.id) || { x: space.x, y: 0, z: space.z };
        const detail =
          topView ||
          n.primary ||
          n.id === selected ||
          neighbors.has(n.id) ||
          input.resource !== "all"
            ? 1
            : morphState.detail;
        return spatialPose(n, space, origin, morphState.expansion, detail);
      })
      .filter((n) => n.alpha > 0.002);
    const posedById = new Map(posed.map((n) => [n.id, n]));
    root.dataset.visibleEdges = "0";
    let visibleEdges = 0;
    paths = [];
    spaces
      .slice()
      .sort((a, b) => project(a.x, 0, a.z).depth - project(b.x, 0, b.z).depth)
      .forEach((s) => {
        if (input.namespace !== "all" && input.namespace !== s.name) return;
        if (level === "namespaces" && onlyIssues && !s.issues) return;
        ctx.globalAlpha = nsFilter !== null && nsFilter !== s.name ? 0.2 : 1;
        const pts = [
          [-s.width / 2, -s.depth / 2],
          [s.width / 2, -s.depth / 2],
          [s.width / 2, s.depth / 2],
          [-s.width / 2, s.depth / 2],
        ].map(([x, z]) => project(s.x + x, 0, s.z + z));
        poly(pts, palette.scope, palette.boundary);
        const scopeAlpha = ctx.globalAlpha;
        if (morphState.expansion < 1) {
          ctx.globalAlpha = scopeAlpha * (1 - morphState.expansion);
          const center = project(s.x, 0, s.z);
          const scale = 1 - morphState.expansion * 0.3;
          ctx.save();
          ctx.translate(center.x, center.y);
          ctx.scale(scale, scale);
          ctx.translate(-center.x, -center.y);
          drawLightModel(
            ctx,
            (x, y, z) => project(s.x + x, y, s.z + z),
            camera,
            { kind: "Namespace", family: "Compute", color: s.color },
            theme,
          );
          const glyph = { radius: 20 * camera.zoom, center };
          ctx.restore();
          const p = project(s.x, 0, s.z);
          ctx.textAlign = "center";
          text(
            s.label,
            p.x,
            p.y + glyph.radius * Math.sin(camera.tilt) + 22,
            accent(s.color),
            13,
          );
          text(
            onlyIssues
              ? `${s.issues} with issues · ${s.count} resources`
              : s.desc,
            p.x,
            p.y + glyph.radius * Math.sin(camera.tilt) + 39,
            palette.muted,
            11,
          );
          ctx.textAlign = "left";
          if (
            morphState.expansion < 0.5 &&
            p.x > -80 &&
            p.x < w + 80 &&
            p.y > -80 &&
            p.y < h + 80
          )
            namespaceHit.push({
              name: s.name,
              x: glyph.center.x,
              y: glyph.center.y,
              r: glyph.radius + 12,
            });
        }
        if (morphState.expansion > 0) {
          ctx.globalAlpha = scopeAlpha * morphState.expansion;
          const label = project(
            s.x - s.width / 2 + 12,
            0,
            s.z - s.depth / 2 + 20,
          );
          text(s.label, label.x, label.y, accent(s.color), 12);
          text(s.desc, label.x, label.y + 17, palette.muted, 11);
        }
        ctx.globalAlpha = 1;
      });
    const connected = new Set([selected]);
    edges
      .filter(
        (e) =>
          showRelations &&
          ((topView &&
            !selected &&
            nodes.length <= 200 &&
            byId.get(e.a)?.ns === byId.get(e.b)?.ns &&
            ["ownership", "resolved"].includes(e.kind)) ||
            e.a === selected ||
            e.b === selected),
      )
      .forEach((e) => {
        connected.add(e.a);
        connected.add(e.b);
        const a = posedById.get(e.a),
          b = posedById.get(e.b);
        if (a && b) {
          visibleEdges++;
          const path = edgeGeometry(a, b, project, camera.zoom, e, theme);
          if (path) {
            ctx.globalAlpha = Math.min(a.alpha, b.alpha);
            drawRelationship(ctx, path);
            ctx.globalAlpha = 1;
            paths.push(path);
          }
        }
      });
    posed
      .filter((n) => {
        // Cull against permanent slots as well as the animated pose. A large
        // namespace must not pull every offscreen miniature into one frame.
        const target = byId.get(n.id);
        const p = project(target.x, target.y, target.z),
          current = project(n.x, n.y, n.z),
          margin = 90 * camera.zoom + 40;
        return (
          p.x > -margin &&
          p.x < w + margin &&
          p.y > -margin &&
          p.y < h + margin &&
          current.x > -margin &&
          current.x < w + margin &&
          current.y > -margin &&
          current.y < h + margin
        );
      })
      .sort(
        (a, b) => project(a.x, a.y, a.z).depth - project(b.x, b.y, b.z).depth,
      )
      .forEach((n) => {
        ctx.globalAlpha =
          n.alpha * (selected !== null && !connected.has(n.id) ? 0.5 : 1);
        const height = n.height;
        const p = project(n.x, n.y, n.z),
          c = accent(n.color);
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.scale(n.scale, n.scale);
        ctx.translate(-p.x, -p.y);
        drawLightModel(
          ctx,
          (x, y, z) => project(n.x + x, n.y + y, n.z + z),
          camera,
          { ...n, kind: n.shape },
          theme,
        );
        if (n.id === selected) {
          art.ring(n.x, n.y - 2, n.z, n.radius + 4, c + "b0", 1);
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
          ctx.fillStyle = palette.warning;
          ctx.fill();
        }
        ctx.restore();
        ctx.globalAlpha *= Math.max(0, (n.alpha - 0.45) / 0.55);
        if (
          topView ||
          (n.shape !== "Pod" && camera.zoom > 0.6) ||
          camera.zoom > 1.8 ||
          selected === n.id
        ) {
          ctx.textAlign = "center";
          ctx.font = "11px -apple-system, BlinkMacSystemFont, sans-serif";
          let label = n.name;
          const maxLabelWidth = Math.min(120, 104 * camera.zoom);
          if (ctx.measureText(label).width > maxLabelWidth) {
            while (
              label.length &&
              ctx.measureText(label + "…").width > maxLabelWidth
            )
              label = label.slice(0, -1);
            label += "…";
          }
          text(label, p.x, p.y + 17 * camera.zoom + 12, palette.text, 11);
          if (camera.zoom >= 1)
            text(n.kind, p.x, p.y + 17 * camera.zoom + 25, palette.muted, 9);
          ctx.textAlign = "left";
        }
        if (n.alpha >= 0.35)
          hit.push({
            id: n.id,
            x: p.x,
            y:
              p.y -
              (height * Math.cos(camera.tilt) * camera.zoom * n.scale) / 2,
            r: Math.max(17, n.radius * camera.zoom * n.scale),
          });
        ctx.globalAlpha = 1;
      });
    root.dataset.visibleNodes = String(hit.length);
    root.dataset.zoomLevel = level;
    root.dataset.visibleNamespaces = String(namespaceHit.length);
    root.dataset.visiblePods = String(
      hit.filter((p) => byId.get(p.id)?.shape === "Pod").length,
    );
    root.dataset.visibleEdges = String(visibleEdges);
    root.dataset.selected = selected || "";
    root.dataset.selectedModel = byId.get(selected)?.shape || "";
    $("#zoom").textContent =
      (camera.zoom < 0.1
        ? (camera.zoom * 100).toFixed(1)
        : Math.round(camera.zoom * 100)) + "%";
    $("#level").textContent =
      {
        namespaces: "NAMESPACE VIEW · Select a namespace to expand",
        resources: topView
          ? "TOP VIEW · All resource types · Scroll to zoom"
          : "WORKLOAD VIEW · Zoom closer for Pods and supporting resources",
        details: "RESOURCE VIEW · Pods and supporting resources",
      }[level] +
      " · " +
      (level === "namespaces"
        ? selected
          ? "Selection retained in inspector"
          : "Zoom in to explore"
        : selected === null
          ? "Select a resource to reveal relationships"
          : "One-hop relationships · direction cues, not traffic");
    $("#top").classList.toggle("active", topView);
    $("#spatial").classList.toggle("active", !topView);
    $("#top").setAttribute("aria-pressed", topView);
    $("#spatial").setAttribute("aria-pressed", !topView);
    root.dataset.theme = theme;
    root.dataset.viewMode = topView ? "top" : "spatial";
    root.dataset.camera = JSON.stringify(camera);
    root.dataset.renderMs = String(performance.now() - renderStart);
    const selectedNode = byId.get(selected);
    root.dataset.selectedPosition = selectedNode
      ? JSON.stringify({ x: selectedNode.x, z: selectedNode.z })
      : "";
    const activeNode = byId.get(selected);
    $("#selection-path").hidden = !activeNode;
    $("#selection-path").innerHTML = activeNode
      ? `<span>SELECTED RESOURCE</span><strong>${esc(activeNode.name)}</strong><span>${neighbors.size ? neighbors.size - 1 : 0} direct relationships · declared / resolved</span>`
      : "";
    syncMotion();
    if (morphState.active && !anim) morphFrame = requestAnimationFrame(draw);
  }
  function move(target) {
    cancelAnimationFrame(anim);
    anim = 0;
    const start = { ...camera },
      t0 = performance.now();
    function frame(t) {
      if (disposed) return;
      anim = 0;
      let k =
        motionQuery.matches || !motionEnabled ? 1 : Math.min(1, (t - t0) / 240);
      k = 1 - Math.pow(1 - k, 3);
      Object.keys(target).forEach(
        (key) => (camera[key] = start[key] + (target[key] - start[key]) * k),
      );
      if (k < 1) anim = requestAnimationFrame(frame);
      draw();
    }
    anim = requestAnimationFrame(frame);
  }
  function fit() {
    nsFilter = null;
    updateNS();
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
    const width = Math.max(100, w - 64),
      zoom = Math.max(
        MIN_SPATIAL_ZOOM,
        Math.min(
          1.15,
          width / (maxX - minX + 80),
          (h - 80) / (maxY - minY + 100),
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
  function expandNamespace(name) {
    const space = spaces.find((s) => s.name === name);
    if (!space) return;
    selected = null;
    nsFilter = name;
    renderInspector();
    updateNS();
    $(".left").classList.remove("open");
    $("#mobile-nav").setAttribute("aria-expanded", "false");
    const group = nodes.filter(
      (n) => n.ns === name && n.primary && (!onlyIssues || n.issue),
    );
    const c = Math.cos(camera.angle),
      s = Math.sin(camera.angle);
    const points = (group.length ? group : [space]).map((n) => ({
      x: n.x * c - n.z * s,
      y: (n.x * s + n.z * c) * Math.sin(camera.tilt),
    }));
    const minX = Math.min(...points.map((p) => p.x)),
      maxX = Math.max(...points.map((p) => p.x));
    const minY = Math.min(...points.map((p) => p.y)),
      maxY = Math.max(...points.map((p) => p.y));
    const zoom = Math.max(
      0.7,
      Math.min(
        1.05,
        Math.max(100, w - 80) / (maxX - minX + 130),
        (h - 100) / (maxY - minY + 130),
      ),
    );
    move({
      zoom,
      px: (-(minX + maxX) / 2) * zoom,
      py: (-(minY + maxY) / 2) * zoom,
    });
    $("#crumb").textContent = "/ " + space.label;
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
      $("#inspector").innerHTML = "";
      return;
    }
    $("#crumb").textContent = "/ " + (n.ns || "Cluster scope") + " / " + n.name;
    $("#inspector").innerHTML =
      `<div class="inspector-head"><button class="close" aria-label="Clear selection">×</button><div class="eyebrow" style="color:${accent(n.color)}">${esc(n.kind)}</div><h2>${esc(n.name)}</h2><p class="identity">${esc(n.ns || "Cluster scope")} / ${esc(n.graphNode.apiVersion || "API version unavailable")}</p><div class="inspector-actions"><span class="status ${n.issue ? "warn" : n.health === "Unknown" ? "unknown" : ""}">${esc(n.health)}</span><button id="spatial-focus" class="primary">Focus</button></div></div><nav class="detail-nav" aria-label="Resource detail sections">${["overview", "config", "events", "relations"].map((v) => `<button data-detail="${v}" aria-pressed="${v === detailView}" class="${v === detailView ? "active" : ""}">${{ overview: "Overview", config: "Config", events: "Events", relations: "Relations" }[v]}</button>`).join("")}</nav><div class="inspector-body" id="detail-body"></div><div class="inspector-foot">${esc(sourceCaption())}</div>`;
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
    $("#all-namespaces")?.setAttribute("aria-pressed", nsFilter === null);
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
        b.innerHTML = `<i class="swatch" style="background:${accent(s.color)}"></i>${esc(s.label)}<span>${nodes.filter((n) => n.ns === s.name).length}</span>`;
        b.onclick = () => {
          if (nsFilter === s.name) {
            fit();
            return;
          }
          expandNamespace(s.name);
        };
        $("#namespaces").append(b);
      });
    const all = document.createElement("button");
    all.className = "ns";
    all.id = "all-namespaces";
    all.innerHTML = `All namespaces<span>${nodes.length}</span>`;
    all.onclick = fit;
    $("#namespaces").insertBefore(all, $("#namespaces").children[1]);
    $("#families").innerHTML = spatialFamilies
      .map((f) => {
        const count = nodes.filter((n) => n.family === f.name).length;
        return count
          ? `<button class="ns" data-family="${esc(f.name)}" aria-pressed="${familyFilter === f.name}"><i class="swatch" style="background:${accent(f.color)}"></i>${esc(f.name)}<span>${count}</span></button>`
          : "";
      })
      .join("");
    root.querySelectorAll("[data-family]").forEach(
      (b) =>
        (b.onclick = () => {
          familyFilter =
            familyFilter === b.dataset.family ? null : b.dataset.family;
          renderNavigation();
          draw();
        }),
    );
    $("#map-summary").textContent =
      `${nodes.length} resources · ${edges.length} relationships`;
    $("#count").textContent = nodes.length;
    $("#source-caption").textContent = sourceCaption();
    $("#breadcrumb").textContent =
      input.snapshot.eks?.cluster?.name ||
      input.snapshot.kubernetes?.context ||
      "Cluster";
    updateNS();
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
  $("#relations").onclick = () => {
    showRelations = !showRelations;
    $("#relations").setAttribute("aria-pressed", showRelations);
    draw();
  };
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
    move({ zoom: Math.max(MIN_SPATIAL_ZOOM, Math.min(4, camera.zoom * f)) });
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
  $("#rotate").onclick = () => {
    if (topView) mode(false);
    else move({ angle: camera.angle + Math.PI / 4 });
  };
  $("#back").onclick = () => {
    if (history.length) {
      select(history.pop(), false);
      focus(byId.get(selected));
    }
  };
  function mode(top) {
    if (top === topView) return;
    // Keep the world point under the viewport center fixed through projection changes.
    const rx = -camera.px / camera.zoom;
    const rz = -camera.py / (camera.zoom * Math.sin(camera.tilt));
    const x = rx * Math.cos(camera.angle) + rz * Math.sin(camera.angle);
    const z = -rx * Math.sin(camera.angle) + rz * Math.cos(camera.angle);
    if (top) spatialOrbit = { angle: camera.angle, tilt: camera.tilt };
    const target = top ? { angle: 0, tilt: Math.PI / 2 } : spatialOrbit;
    topView = top;
    const url = new URL(location.href);
    url.searchParams.set("view", top ? "top" : "spatial");
    window.history.replaceState(null, "", url);
    move({
      ...target,
      px:
        -(x * Math.cos(target.angle) - z * Math.sin(target.angle)) *
        camera.zoom,
      py:
        -(x * Math.sin(target.angle) + z * Math.cos(target.angle)) *
        Math.sin(target.tilt) *
        camera.zoom,
    });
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
    return (level === "namespaces" ? namespaceHit : hit)
      .slice()
      .reverse()
      .find((p) => Math.hypot(p.x - x, p.y - y) < p.r);
  }
  canvas.onpointerdown = (e) => {
    cancelAnimationFrame(anim);
    anim = 0;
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
    if (!drag) {
      const hovered = pick(e);
      const node = byId.get(hovered?.id);
      canvas.title = node
        ? `${node.name} · ${node.kind} · ${node.ns || "Cluster scope"}`
        : hovered?.name || "";
      return;
    }
    const dx = e.clientX - drag.lastX,
      dy = e.clientY - drag.lastY;
    drag.moved ||= Math.hypot(e.clientX - drag.x, e.clientY - drag.y) > 4;
    if (e.shiftKey && !topView) {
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
      if (p) {
        if (p.name !== undefined) expandNamespace(p.name);
        else select(p.id);
      }
    }
    drag = null;
  };
  canvas.onpointercancel = () => (drag = null);
  canvas.ondblclick = (e) => {
    const p = pick(e);
    if (p) {
      if (p.name !== undefined) expandNamespace(p.name);
      else {
        select(p.id);
        focus(byId.get(p.id));
      }
    }
  };
  canvas.addEventListener(
    "wheel",
    (e) => {
      e.preventDefault();
      cancelAnimationFrame(anim);
      anim = 0;
      const rect = canvas.getBoundingClientRect(),
        mx = e.clientX - rect.left - w / 2,
        my = e.clientY - rect.top - h * 0.49,
        old = camera.zoom;
      camera.zoom = Math.max(
        MIN_SPATIAL_ZOOM,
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
      anim = 0;
      if (k === "arrowleft") camera.px += 40;
      if (k === "arrowright") camera.px -= 40;
      if (k === "arrowup") camera.py += 40;
      if (k === "arrowdown") camera.py -= 40;
      if (k === "q" && !topView) camera.angle -= 0.12;
      if (k === "e" && !topView) camera.angle += 0.12;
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
    effects.width = canvas.width;
    effects.height = canvas.height;
    fx.setTransform(dpr, 0, 0, dpr, 0, 0);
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
    spaceByName = new Map(spaces.map((s) => [s.name, s]));
    owners = new Map();
    for (const edge of edges) {
      const parent = byId.get(edge.a),
        child = byId.get(edge.b);
      if (
        edge.kind === "ownership" &&
        edge.directed !== false &&
        parent.ns === child.ns &&
        !owners.has(child.id)
      )
        owners.set(child.id, parent);
    }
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
        ? "No topology resources available. Browse collected resources in Inventory."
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
    restoreSavedView();
  }
  resize();
  update(input);
  const lifecycle = new AbortController();
  function stateKey() {
    return `teleskope.workspace:${input.graph?.clusterId || input.snapshot.kubernetes?.context || "cluster"}`;
  }
  function saveView() {
    try {
      sessionStorage.setItem(
        stateKey(),
        JSON.stringify({
          camera,
          selected,
          nsFilter,
          familyFilter,
          topView,
          spatialOrbit,
          detailView,
          onlyIssues,
          showRelations,
        }),
      );
    } catch {
      /* Storage can be unavailable. */
    }
  }
  function restoreSavedView() {
    if (restoredView || !Array.isArray(input.graph?.nodes)) return;
    restoredView = true;
    try {
      const saved = JSON.parse(sessionStorage.getItem(stateKey()) || "null");
      if (
        saved &&
        ["angle", "tilt", "zoom", "px", "py"].every((k) =>
          Number.isFinite(saved.camera?.[k]),
        ) &&
        saved.camera.zoom >= MIN_SPATIAL_ZOOM &&
        saved.camera.zoom <= 4 &&
        saved.camera.tilt >= 0.2 &&
        saved.camera.tilt <= Math.PI / 2
      ) {
        cancelAnimationFrame(anim);
        anim = 0;
        Object.assign(camera, saved.camera);
        selected = byId.has(saved.selected) ? saved.selected : null;
        nsFilter = spaces.some((s) => s.name === saved.nsFilter)
          ? saved.nsFilter
          : null;
        familyFilter = saved.familyFilter;
        topView = !!saved.topView;
        if (
          Number.isFinite(saved.spatialOrbit?.angle) &&
          Number.isFinite(saved.spatialOrbit?.tilt)
        )
          spatialOrbit = saved.spatialOrbit;
        detailView = ["overview", "config", "events", "relations"].includes(
          saved.detailView,
        )
          ? saved.detailView
          : "overview";
        onlyIssues = !!saved.onlyIssues;
        showRelations = saved.showRelations !== false;
        $("#top").setAttribute("aria-pressed", topView);
        $("#spatial").setAttribute("aria-pressed", !topView);
        $("#top").classList.toggle("active", topView);
        $("#spatial").classList.toggle("active", !topView);
        $("#issues").setAttribute("aria-pressed", onlyIssues);
        $("#relations").setAttribute("aria-pressed", showRelations);
        renderNavigation();
        renderInspector();
        draw();
      }
    } catch {
      /* Ignore stale state. */
    }
  }
  window.addEventListener("pagehide", saveView, { signal: lifecycle.signal });
  document.addEventListener("teleskope:render-explore", draw, {
    signal: lifecycle.signal,
  });
  document.addEventListener(
    "keydown",
    (e) => {
      if (
        e.key === "/" &&
        !e.ctrlKey &&
        !e.metaKey &&
        !["INPUT", "TEXTAREA"].includes(document.activeElement?.tagName)
      ) {
        e.preventDefault();
        $(".left").classList.add("open");
        $("#mobile-nav").setAttribute("aria-expanded", "true");
        $("#search").focus();
      }
    },
    { signal: lifecycle.signal },
  );
  document.addEventListener("visibilitychange", draw, {
    signal: lifecycle.signal,
  });
  motionQuery.addEventListener("change", draw, {
    signal: lifecycle.signal,
  });
  const themeObserver = new MutationObserver(() => {
    const next =
      document.documentElement.dataset.theme === "light" ? "light" : "dark";
    if (next === theme || disposed) return;
    theme = next;
    palette = spatialTheme(theme);
    // Repaint in place: keep camera, selection, inspector tab/scroll and motion state.
    const heading = $(".inspector-head .eyebrow");
    if (heading && byId.has(selected))
      heading.style.color = accent(byId.get(selected).color);
    renderNavigation();
    draw();
  });
  themeObserver.observe(document.documentElement, {
    attributes: true,
    attributeFilter: ["data-theme"],
  });
  const intersection = new IntersectionObserver((entries) => {
    inView = entries[0]?.isIntersecting ?? false;
    draw();
  });
  intersection.observe(root);
  $("#motion").onclick = () => {
    motionEnabled = !motionEnabled;
    draw();
  };
  const observer = new ResizeObserver(resize);
  observer.observe(canvas);
  return {
    focusResource(resource) {
      const n = nodes.find((n) =>
        resource.uid
          ? n.detail.uid === resource.uid || n.graphNode.uid === resource.uid
          : n.name === resource.name &&
            n.ns === (resource.namespace || "") &&
            n.kind.toLowerCase() === String(resource.kind || "").toLowerCase(),
      );
      if (!n) return false;
      onlyIssues = false;
      familyFilter = null;
      $("#issues").setAttribute("aria-pressed", "false");
      $("#search").value = "";
      select(n.id);
      focus(n);
      renderNavigation();
      return true;
    },
    update,
    dispose() {
      saveView();
      disposed = true;
      cancelAnimationFrame(anim);
      anim = 0;
      cancelAnimationFrame(motionFrame);
      cancelAnimationFrame(morphFrame);
      lifecycle.abort();
      intersection.disconnect();
      observer.disconnect();
      themeObserver.disconnect();
      root.onkeydown = null;
    },
  };
}
