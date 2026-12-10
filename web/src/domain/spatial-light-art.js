import { spatialTheme, spatialAccent } from "./spatial-theme.js";
/** Shared compact semantic models for the explorer and model gallery. */
export const familyNames = {
  Compute: "计算",
  Workloads: "工作负载",
  Network: "网络",
  Storage: "存储",
  Configuration: "配置",
  Identity: "身份",
  Policy: "策略",
  Extensions: "扩展",
  External: "外部资源",
};
const marks = {
  Node: "node",
  EC2Instance: "chip",
  Nodegroup: "group",
  Cluster: "cluster",
  Namespace: "scope",
  Deployment: "rollout",
  ReplicaSet: "copy",
  ReplicationController: "RC",
  DaemonSet: "daemon",
  StatefulSet: "ordered",
  Job: "play",
  CronJob: "clock",
  Workload: "workload",
  Pod: "pod",
  Container: "container",
  ContainerImage: "image",
  Service: "branch",
  Ingress: "in",
  Gateway: "gate",
  IngressClass: "IC",
  GatewayClass: "GC",
  GatewayRoute: "route",
  HTTPRoute: "HTTP",
  GRPCRoute: "RPC",
  TCPRoute: "TCP",
  UDPRoute: "UDP",
  TLSRoute: "TLS",
  EndpointSlice: "slice",
  Endpoints: "points",
  PersistentVolume: "volume",
  PersistentVolumeClaim: "claim",
  StorageClass: "SC",
  CSIDriver: "CSI",
  CSINode: "CN",
  VolumeAttachment: "link",
  ConfigMap: "config",
  Secret: "lock",
  RuntimeClass: "RT",
  ServiceAccount: "user",
  Role: "key",
  ClusterRole: "CR",
  RoleBinding: "link",
  ClusterRoleBinding: "CB",
  ReferenceGrant: "grant",
  NetworkPolicy: "filter",
  PodDisruptionBudget: "PDB",
  HorizontalPodAutoscaler: "scale",
  ResourceQuota: "quota",
  LimitRange: "limit",
  BackendTLSPolicy: "BT",
  BackendTrafficPolicy: "BP",
  XBackendTrafficPolicy: "XP",
  GatewayPolicy: "GP",
  CustomResourceDefinition: "CRD",
  CustomResource: "CR",
  APIService: "API",
  MutatingWebhookConfiguration: "mutate",
  ValidatingWebhookConfiguration: "validate",
  Addon: "plus",
  EKSInsight: "lens",
  EKSInsightResource: "IR",
  Internet: "globe",
  ExternalEndpoint: "out",
  Unresolved: "?",
  Resource: "·",
};
const rect = (w, d, k = 3) => [
  [-w / 2 + k, -d / 2],
  [w / 2 - k, -d / 2],
  [w / 2, -d / 2 + k],
  [w / 2, d / 2 - k],
  [w / 2 - k, d / 2],
  [-w / 2 + k, d / 2],
  [-w / 2, d / 2 - k],
  [-w / 2, -d / 2 + k],
];
const polygon = (n, r, phase = Math.PI / 6) =>
  Array.from({ length: n }, (_, i) => [
    Math.cos((i * 2 * Math.PI) / n + phase) * r,
    Math.sin((i * 2 * Math.PI) / n + phase) * r,
  ]);
const blend = (a, b, t) =>
  "#" +
  [1, 3, 5]
    .map((i) =>
      Math.round(
        parseInt(a.slice(i, i + 2), 16) * (1 - t) +
          parseInt(b.slice(i, i + 2), 16) * t,
      )
        .toString(16)
        .padStart(2, "0"),
    )
    .join("");
export function drawLightModel(ctx, project, camera, model, mode = "dark") {
  const palette = spatialTheme(mode);
  const color = spatialAccent(model.color, mode);
  const family = model.family;
  const kind = model.kind;
  const shape =
    family === "Storage"
      ? polygon(32, 17, 0)
      : family === "Workloads"
        ? kind === "Pod"
          ? polygon(6, 18)
          : rect(34, 27, 5)
        : family === "Network"
          ? rect(33, 27, 7)
          : family === "Identity"
            ? [
                [0, -19],
                [17, -10],
                [14, 10],
                [0, 19],
                [-14, 10],
                [-17, -10],
              ]
            : family === "Policy"
              ? polygon(8, 18, Math.PI / 8)
              : family === "Extensions"
                ? rect(32, 29, 2)
                : family === "External"
                  ? polygon(32, 17, 0)
                  : kind === "Namespace" || kind === "Cluster"
                    ? polygon(6, 20)
                    : rect(33, 28, 3);
  const layered = [
    "ReplicaSet",
    "Nodegroup",
    "ContainerImage",
    "StatefulSet",
    "ClusterRole",
    "ClusterRoleBinding",
    "StorageClass",
  ].includes(kind);
  let y = layered ? 7 : 4;
  function path(points, fill, stroke, width = 0.7) {
    ctx.beginPath();
    points.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)));
    ctx.closePath();
    if (fill) {
      ctx.fillStyle = fill;
      ctx.fill();
    }
    if (stroke) {
      ctx.strokeStyle = stroke;
      ctx.lineWidth = width;
      ctx.stroke();
    }
  }
  function slab(outline, bottom, height, tone = 1) {
    const a = outline.map(([x, z]) => project(x, bottom, z)),
      b = outline.map(([x, z]) => project(x, bottom + height, z));
    const sides = a.map((p, i) => ({
      points: [p, a[(i + 1) % a.length], b[(i + 1) % a.length], b[i]],
      depth: (p.depth + a[(i + 1) % a.length].depth) / 2,
    }));
    sides
      .sort((a, b) => a.depth - b.depth)
      .forEach((s) =>
        path(
          s.points,
          blend(palette.side, color, 0.1 * tone),
          blend(palette.rim, color, 0.14),
          0.5,
        ),
      );
    path(
      b,
      blend(palette.face, color, 0.15 * tone),
      blend(palette.outline, color, 0.42),
      0.8,
    );
  }
  // Very low extrusion; no ornamental pedestal, lights, or implied replica counts.
  if (layered) slab(shape, 0, 2, 0.6);
  slab(shape, layered ? 4 : 0, layered ? 3 : 4);
  if (kind === "Namespace") {
    path(
      shape.map(([x, z]) => project(x * 0.72, y + 0.1, z * 0.72)),
      palette.side,
      blend(palette.outline, color, 0.6),
      0.85,
    );
    return;
  }
  const p = (x, z) => project(x, y + 0.3, z);
  function line(points, width = 1.3, tint = color) {
    ctx.beginPath();
    points
      .map(([x, z]) => p(x, z))
      .forEach((v, i) => (i ? ctx.lineTo(v.x, v.y) : ctx.moveTo(v.x, v.y)));
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.strokeStyle = tint;
    ctx.lineWidth = width;
    ctx.stroke();
  }
  const ring = (x, z, r) =>
    line(
      Array.from({ length: 33 }, (_, i) => [
        x + Math.cos((i * Math.PI) / 16) * r,
        z + Math.sin((i * Math.PI) / 16) * r,
      ]),
      1.15,
    );
  const square = (x, z, w, h) =>
    line([
      [x - w / 2, z - h / 2],
      [x + w / 2, z - h / 2],
      [x + w / 2, z + h / 2],
      [x - w / 2, z + h / 2],
      [x - w / 2, z - h / 2],
    ]);
  const mark = marks[kind] || "?";
  ctx.save();
  switch (mark) {
    case "node":
      line([
        [-9, -5],
        [9, -5],
      ]);
      line([
        [-9, 4],
        [9, 4],
      ]);
      break;
    case "chip":
      square(0, 0, 13, 13);
      for (const x of [-5, 5]) {
        line([
          [x, -10],
          [x, -7],
        ]);
        line([
          [x, 7],
          [x, 10],
        ]);
      }
      break;
    case "group":
      square(-4, -3, 13, 13);
      line([
        [4, -2],
        [10, -2],
        [10, 9],
        [-1, 9],
        [-1, 5],
      ]);
      break;
    case "cluster":
      ring(0, 0, 4);
      for (const a of [0, 2.094, 4.189]) {
        const x = Math.cos(a) * 11,
          z = Math.sin(a) * 11;
        line([
          [Math.cos(a) * 4, Math.sin(a) * 4],
          [x, z],
        ]);
        ring(x, z, 2);
      }
      break;
    case "rollout": {
      // Offset instance cards plus a static update badge: a type symbol,
      // not a replica count or an indication that a rollout is running.
      line([
        [-12, -3],
        [-12, -11],
        [0, -11],
        [0, -8],
      ]);
      square(-3, -1, 12, 12);
      const endAngle = Math.PI * 1.1;
      const update = Array.from({ length: 25 }, (_, i) => {
        const angle = -Math.PI / 2 + ((endAngle + Math.PI / 2) * i) / 24;
        return [8 + Math.cos(angle) * 4.2, 7 + Math.sin(angle) * 4.2];
      });
      line(update, 1.2);
      const [x, z] = update.at(-1);
      const tx = -Math.sin(endAngle),
        tz = Math.cos(endAngle);
      line(
        [
          [x - tx * 2.4 - tz * 1.7, z - tz * 2.4 + tx * 1.7],
          [x, z],
          [x - tx * 2.4 + tz * 1.7, z - tz * 2.4 - tx * 1.7],
        ],
        1.2,
      );
      break;
    }
    case "copy":
      square(-3, -3, 12, 12);
      line([
        [4, -1],
        [9, -1],
        [9, 9],
        [-1, 9],
        [-1, 4],
      ]);
      break;
    case "daemon":
      ring(0, 0, 4);
      line([
        [-11, 0],
        [-5, 0],
      ]);
      line([
        [5, 0],
        [11, 0],
      ]);
      line([
        [0, -11],
        [0, -5],
      ]);
      line([
        [0, 5],
        [0, 11],
      ]);
      break;
    case "ordered":
      line([
        [-9, -6],
        [9, -6],
      ]);
      line([
        [-9, 0],
        [5, 0],
      ]);
      line([
        [-9, 6],
        [1, 6],
      ]);
      break;
    case "play":
      line([
        [-4, -8],
        [8, 0],
        [-4, 8],
        [-4, -8],
      ]);
      break;
    case "clock":
      ring(0, 0, 9);
      line([
        [0, -6],
        [0, 0],
        [5, 2],
      ]);
      break;
    case "workload":
      square(0, 0, 15, 12);
      break;
    case "pod":
      line(polygon(6, 8).concat([polygon(6, 8)[0]]));
      break;
    case "container":
      square(0, 0, 15, 12);
      line([
        [-3, -6],
        [-3, 6],
      ]);
      break;
    case "image":
      line([
        [-8, -5],
        [8, -5],
        [8, 6],
        [-8, 6],
        [-8, -5],
      ]);
      line([
        [-6, 4],
        [0, -2],
        [6, 4],
      ]);
      break;
    case "branch":
      line([
        [-10, 0],
        [0, 0],
        [0, -7],
        [9, -7],
      ]);
      line([
        [0, 0],
        [0, 7],
        [9, 7],
      ]);
      break;
    case "in":
      line([
        [-11, 0],
        [4, 0],
        [0, -4],
      ]);
      line([
        [4, 0],
        [0, 4],
      ]);
      line([
        [5, -9],
        [10, -9],
        [10, 9],
        [5, 9],
      ]);
      break;
    case "gate":
      line([
        [-9, 7],
        [-9, -8],
        [9, -8],
        [9, 7],
      ]);
      line([
        [0, 10],
        [0, -2],
        [-4, 2],
      ]);
      line([
        [0, -2],
        [4, 2],
      ]);
      break;
    case "route":
      line([
        [-9, 8],
        [0, 0],
        [0, -8],
      ]);
      line([
        [0, 0],
        [9, 8],
      ]);
      break;
    case "slice":
      square(-5, 0, 5, 13);
      square(5, 0, 5, 13);
      break;
    case "points":
      line([
        [-9, 0],
        [9, 0],
      ]);
      for (const x of [-9, 0, 9]) ring(x, 0, 2);
      break;
    case "volume":
      ring(0, 0, 9);
      ring(0, 0, 3);
      break;
    case "claim":
      line([
        [-7, -8],
        [5, -8],
        [9, -4],
        [9, 8],
        [-7, 8],
        [-7, -8],
      ]);
      line([
        [-3, 1],
        [0, 4],
        [5, -2],
      ]);
      break;
    case "link":
      ring(-5, -3, 5);
      ring(5, 3, 5);
      break;
    case "config":
      line([
        [-9, -5],
        [9, -5],
      ]);
      ring(-3, -5, 2);
      line([
        [-9, 5],
        [9, 5],
      ]);
      ring(4, 5, 2);
      break;
    case "lock":
      square(0, 4, 15, 10);
      line([
        [-5, -1],
        [-5, -7],
        [0, -10],
        [5, -7],
        [5, -1],
      ]);
      break;
    case "user":
      ring(0, -4, 4);
      line([
        [-8, 8],
        [-5, 3],
        [5, 3],
        [8, 8],
      ]);
      break;
    case "key":
      ring(-5, 0, 5);
      line([
        [0, 0],
        [10, 0],
        [10, 4],
      ]);
      break;
    case "grant":
      line([
        [-8, 0],
        [-2, 6],
        [9, -6],
      ]);
      break;
    case "filter":
      line([
        [-10, -7],
        [10, -7],
        [2, 1],
        [2, 8],
        [-2, 10],
        [-2, 1],
        [-10, -7],
      ]);
      break;
    case "scale":
      line([
        [-4, 0],
        [-11, 0],
        [-7, -4],
      ]);
      line([
        [-11, 0],
        [-7, 4],
      ]);
      line([
        [4, 0],
        [11, 0],
        [7, -4],
      ]);
      line([
        [11, 0],
        [7, 4],
      ]);
      break;
    case "quota":
      line([
        [-8, 8],
        [-8, -8],
      ]);
      line([
        [0, 8],
        [0, -2],
      ]);
      line([
        [8, 8],
        [8, -5],
      ]);
      break;
    case "limit":
      line([
        [-8, -9],
        [-8, 9],
      ]);
      line([
        [8, -9],
        [8, 9],
      ]);
      line([
        [-8, 0],
        [8, 0],
      ]);
      break;
    case "mutate":
      line([
        [-7, 8],
        [-7, 3],
        [6, -10],
        [11, -5],
        [-2, 8],
        [-7, 8],
      ]);
      break;
    case "validate":
      line([
        [-8, 0],
        [-2, 6],
        [9, -6],
      ]);
      line([
        [-9, -8],
        [-9, 9],
        [9, 9],
      ]);
      break;
    case "plus":
      line([
        [-8, 0],
        [8, 0],
      ]);
      line([
        [0, -8],
        [0, 8],
      ]);
      break;
    case "lens":
      ring(-2, -2, 6);
      line([
        [3, 3],
        [10, 10],
      ]);
      break;
    case "globe":
      ring(0, 0, 10);
      line([
        [-10, 0],
        [10, 0],
      ]);
      line([
        [0, -10],
        [-4, -4],
        [-4, 4],
        [0, 10],
        [4, 4],
        [4, -4],
        [0, -10],
      ]);
      break;
    case "out":
      line([
        [-7, 7],
        [8, -8],
        [1, -8],
      ]);
      line([
        [8, -8],
        [8, -1],
      ]);
      break;
    default: {
      const center = p(0, 0);
      ctx.fillStyle = color;
      ctx.font = `500 ${Math.max(8, 6.5 * camera.zoom)}px ui-monospace,monospace`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(mark, center.x, center.y);
      break;
    }
  }
  ctx.restore();
}
