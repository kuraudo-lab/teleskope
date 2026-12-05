/** Original miniature recipes. Geometry is symbolic, not a capacity/status counter. */
export function resourceForm(kind) {
  const parts = [];
  const box = (x, y, z, w, h, d, material = "body") =>
    parts.push({ type: "box", x, y, z, w, h, d, material });
  const cylinder = (x, y, z, r, h, material = "body", segments = 24) =>
    parts.push({ type: "cylinder", x, y, z, r, h, material, segments });
  const line = (points, material = "accent", width = 1.2) =>
    parts.push({ type: "line", points, material, width });
  const label = (text, x, y, z, size = 7) =>
    parts.push({ type: "label", text, x, y, z, size });
  const ring = (x, y, z, r, material = "accent", vertical = false) =>
    line(
      Array.from({ length: 33 }, (_, i) => {
        const a = (i * Math.PI) / 16;
        return vertical
          ? [x + Math.cos(a) * r, y + Math.sin(a) * r, z]
          : [x + Math.cos(a) * r, y, z + Math.sin(a) * r];
      }),
      material,
    );
  function rack(x = 0, y = 0, z = 0, s = 1) {
    box(x, y, z, 25 * s, 43 * s, 19 * s, "dark");
    box(x, y + 1 * s, z + 10 * s, 21 * s, 40 * s, 1.3 * s, "body");
    box(x - 13 * s, y, z, 2 * s, 44 * s, 22 * s, "metal");
    box(x + 13 * s, y, z, 2 * s, 44 * s, 22 * s, "metal");
    for (let i = 0; i < 5; i++) {
      box(x, y + (5 + i * 7) * s, z + 11 * s, 18 * s, 5 * s, 1 * s, "dark");
      line(
        [
          [x - 6 * s, y + (7 + i * 7) * s, z + 11.8 * s],
          [x + 2 * s, y + (7 + i * 7) * s, z + 11.8 * s],
        ],
        "metal",
        0.7,
      );
      box(
        x + 6 * s,
        y + (6 + i * 7) * s,
        z + 11.8 * s,
        1.5 * s,
        1.5 * s,
        0.5 * s,
        "accent",
      );
    }
    for (let i = 0; i < 5; i++)
      line(
        [
          [x - 13.2 * s, y + 10 * s + i * 4 * s, z - 5 * s],
          [x - 13.2 * s, y + 10 * s + i * 4 * s, z + 5 * s],
        ],
        "dark",
        0.8,
      );
    box(x, y + 44 * s, z, 26 * s, 1 * s, 20 * s, "metal");
  }
  function capsule(x = 0, y = 0, z = 0, s = 1) {
    cylinder(x, y, z, 8 * s, 21 * s, "ceramic");
    cylinder(x, y + 21 * s, z, 6 * s, 3 * s, "metal");
    ring(x, y + 7 * s, z, 8.2 * s);
    box(x, y + 11 * s, z + 7.5 * s, 7 * s, 6 * s, 1.5 * s, "glass");
    line(
      [
        [x - 2 * s, y + 14 * s, z + 8.4 * s],
        [x + 2 * s, y + 14 * s, z + 8.4 * s],
      ],
      "accent",
      1,
    );
  }
  function disk(x = 0, y = 0, z = 0, r = 18, h = 22) {
    cylinder(x, y, z, r, h, "metal");
    for (let i = 1; i < 4; i++) ring(x, y + (h * i) / 4, z, r + 0.1, "dark");
    cylinder(x, y + h, z, r - 2, 1, "body");
    ring(x, y + h + 1.2, z, r * 0.5, "accent");
  }
  function plate(x = 0, y = 0, z = 0, w = 30, h = 28) {
    box(x, y, z, w, h, 4, "ceramic");
    for (let i = 0; i < 3; i++)
      line(
        [
          [x - w * 0.32, y + 7 + i * 6, z + 2.3],
          [x + w * 0.22, y + 7 + i * 6, z + 2.3],
        ],
        "body",
        1.2,
      );
  }
  function shield(x = 0, y = 0, z = 0, s = 1) {
    const outline = [
      [-12, 28],
      [0, 33],
      [12, 28],
      [10, 12],
      [0, 2],
      [-10, 12],
    ];
    parts.push({
      type: "extrusion",
      points: outline.map(([a, b]) => [x + a * s, y + b * s]),
      z,
      depth: 4 * s,
      material: "metal",
    });
    line(
      [
        [x, y + 26 * s, z + 2.4 * s],
        [x, y + 12 * s, z + 2.4 * s],
      ],
      "accent",
      2,
    );
  }
  function lock(x = 0, y = 0, z = 0, s = 1) {
    box(x, y, z, 23 * s, 20 * s, 12 * s, "body");
    const curve = Array.from({ length: 17 }, (_, i) => {
      const a = (i * Math.PI) / 16;
      return [x + Math.cos(a) * 8 * s, y + 22 * s + Math.sin(a) * 9 * s, z];
    });
    line(
      [
        [x - 8 * s, y + 17 * s, z],
        ...curve.slice().reverse(),
        [x + 8 * s, y + 17 * s, z],
      ],
      "metal",
      3 * s,
    );
    cylinder(x, y + 21 * s, z, 2 * s, 1, "accent");
    line(
      [
        [x, y + 8 * s, z + 6.4 * s],
        [x, y + 13 * s, z + 6.4 * s],
      ],
      "accent",
      2,
    );
  }
  function chip(x = 0, y = 0, z = 0, s = 1) {
    box(x, y, z, 15 * s, 3 * s, 15 * s, "dark");
    box(x, y + 3 * s, z, 10 * s, 1 * s, 10 * s, "accent");
    for (let i = -1; i <= 1; i++)
      for (const sign of [-1, 1]) {
        line(
          [
            [x + sign * 8 * s, y + 1 * s, z + i * 4 * s],
            [x + sign * 12 * s, y + 1 * s, z + i * 4 * s],
          ],
          "metal",
          1.2,
        );
        line(
          [
            [x + i * 4 * s, y + 1 * s, z + sign * 8 * s],
            [x + i * 4 * s, y + 1 * s, z + sign * 12 * s],
          ],
          "metal",
          1.2,
        );
      }
  }
  function clock(x, y, z, r = 10) {
    ring(x, y, z, r, "ceramic", true);
    line(
      [
        [x, y + r * 0.6, z],
        [x, y, z],
        [x + r * 0.45, y - r * 0.2, z],
      ],
      "accent",
      1.5,
    );
  }
  function gate(double = false) {
    box(0, 0, 0, double ? 57 : 45, 3, 20, "dark");
    for (const x of double ? [-24, 0, 24] : [-18, 18])
      box(x, 3, 0, 6, double ? 32 : 28, 10, "metal");
    box(0, double ? 35 : 31, 0, double ? 55 : 43, 5, 12, "body");
    if (double) for (const x of [-14, 14]) box(x, 36, 7, 9, 2, 1, "accent");
    line(
      [
        [0, 4, -20],
        [0, 4, 17],
        [-4, 4, 12],
        [0, 4, 17],
        [4, 4, 12],
      ],
      "accent",
      2,
    );
  }
  function connector(x = 0, z = 0, reverse = false) {
    box(x, 0, z, 14, 11, 12, "metal");
    for (const dx of [-4, 0, 4])
      box(x + dx, 3, z + (reverse ? -8 : 8), 1.5, 4, 6, "accent");
  }
  function policyBase() {
    box(0, 0, 0, 44, 4, 28, "dark");
    shield(0, 2, 3, 0.85);
  }
  switch (kind) {
    case "Node":
      rack();
      break;
    case "EC2Instance":
      box(0, 0, 0, 45, 13, 28, "metal");
      box(0, 3, 15, 39, 7, 1, "dark");
      chip(0, 13, 0, 0.7);
      for (let x = -15; x <= 9; x += 6) box(x, 5, 16, 3, 2, 1, "accent");
      break;
    case "Nodegroup":
      box(0, 0, 0, 61, 4, 32, "metal");
      for (const x of [-20, 0, 20]) rack(x, 4, 0, 0.76);
      line(
        [
          [-28, 3, 19],
          [28, 3, 19],
        ],
        "accent",
        2,
      );
      break;
    case "Cluster":
      cylinder(0, 0, 0, 33, 3, "dark", 6);
      for (const [x, z] of [
        [-19, 7],
        [19, 7],
        [0, -19],
      ])
        rack(x, 3, z, 0.58);
      cylinder(0, 4, 4, 8, 7, "accent", 6);
      for (const [x, z] of [
        [-19, 7],
        [19, 7],
        [0, -19],
      ])
        line(
          [
            [0, 6, 4],
            [x, 6, z],
          ],
          "accent",
        );
      break;
    case "Namespace":
      cylinder(0, 0, 0, 29, 3, "metal", 6);
      for (let i = 0; i < 6; i++) {
        const a = (i * Math.PI) / 3,
          b = ((i + 1) * Math.PI) / 3;
        line(
          [
            [Math.cos(a) * 26, 15, Math.sin(a) * 26],
            [Math.cos(b) * 26, 15, Math.sin(b) * 26],
          ],
          "accent",
          2,
        );
        box(Math.cos(a) * 26, 3, Math.sin(a) * 26, 2, 12, 2, "body");
      }
      break;
    case "Deployment":
      box(0, 0, 0, 47, 4, 30, "metal");
      for (const x of [-15, 0, 15]) capsule(x, 4, 0, 0.85);
      line(
        [
          [-21, 5, 19],
          [20, 5, 19],
          [15, 5, 15],
          [20, 5, 19],
          [15, 5, 23],
        ],
        "accent",
        2,
      );
      break;
    case "ReplicaSet":
      cylinder(0, 0, 0, 27, 3, "body");
      ring(0, 4, 0, 25);
      for (const [x, z] of [
        [-12, 7],
        [12, 7],
        [0, -12],
      ])
        capsule(x, 3, z, 0.8);
      break;
    case "ReplicationController":
      box(0, 0, 0, 46, 3, 32, "dark");
      capsule(-12, 3, 0, 0.85);
      capsule(12, 3, 0, 0.85);
      chip(0, 3, 19, 0.5);
      break;
    case "DaemonSet":
      for (const x of [-14, 14])
        for (const z of [-13, 13]) {
          box(x, 0, z, 21, 5, 19, "metal");
          capsule(x, 5, z, 0.62);
        }
      line(
        [
          [-14, 2, -13],
          [14, 2, -13],
          [14, 2, 13],
          [-14, 2, 13],
          [-14, 2, -13],
        ],
        "accent",
      );
      break;
    case "StatefulSet":
      for (const x of [-20, 0, 20]) {
        box(x, 0, 0, 17, 3, 38, "metal");
        capsule(x, 3, -7, 0.85);
        disk(x, 3, 13, 7, 7);
        line(
          [
            [x, 4, 0],
            [x, 4, 8],
          ],
          "accent",
        );
      }
      break;
    case "Job":
    case "CronJob":
      box(0, 0, 0, 34, 3, 25, "metal");
      box(0, 3, 0, 31, 24, 15, "body");
      box(0, 9, 8, 23, 13, 1, "glass");
      line(
        [
          [-5, 12, 9],
          [3, 16, 9],
          [-5, 20, 9],
          [-5, 12, 9],
        ],
        "accent",
        1.5,
      );
      if (kind === "CronJob") clock(12, 33, 10, 10);
      else box(0, 28, 0, 20, 2, 8, "accent");
      break;
    case "Workload":
      box(0, 0, 0, 34, 3, 28, "dark");
      capsule(-4, 3, 0);
      chip(14, 3, 0, 0.45);
      break;
    case "Pod":
      capsule(0, 0, 0, 1.08);
      break;
    case "Container":
      box(0, 0, 0, 30, 22, 23, "metal");
      for (let x = -11; x <= 11; x += 4)
        line(
          [
            [x, 2, 12],
            [x, 20, 12],
          ],
          "dark",
        );
      box(0, 23, 0, 24, 1, 16, "accent");
      break;
    case "ContainerImage":
      for (let i = 0; i < 4; i++)
        box(i - 2, i * 5, 0, 34, 3, 25, i === 3 ? "accent" : "metal");
      label("IMG", 0, 21, 0);
      break;
    case "Service":
      box(0, 0, 0, 51, 12, 29, "metal");
      box(0, 3, 15, 46, 6, 1, "dark");
      for (let x = -19; x <= 19; x += 7) box(x, 4, 16, 4, 3, 1, "accent");
      line(
        [
          [-13, 13, 0],
          [13, 13, 0],
          [9, 13, -3],
          [13, 13, 0],
          [9, 13, 3],
        ],
        "body",
        1.5,
      );
      break;
    case "Ingress":
      gate();
      break;
    case "Gateway":
      gate(true);
      break;
    case "IngressClass":
    case "GatewayClass":
      box(0, 0, 0, 44, 3, 24, "dark");
      for (const x of kind === "GatewayClass" ? [-18, 0, 18] : [-16, 16])
        box(x, 3, 0, 3, 26, 3, "ceramic");
      box(0, 28, 0, 40, 3, 3, "ceramic");
      for (const z of [-8, 8])
        line(
          [
            [-23, 3, z],
            [23, 3, z],
          ],
          "accent",
        );
      if (kind === "GatewayClass") chip(0, 3, 12, 0.5);
      else label("IN", 0, 19, 1);
      break;
    case "GatewayRoute":
    case "HTTPRoute":
    case "GRPCRoute":
    case "TCPRoute":
    case "UDPRoute":
    case "TLSRoute": {
      cylinder(0, 0, 0, 10, 6, "body");
      const ends =
        kind === "TCPRoute"
          ? [
              [-24, 0],
              [24, 0],
            ]
          : kind === "GRPCRoute"
            ? [
                [-23, -12],
                [-23, 12],
                [23, -12],
                [23, 12],
              ]
            : [
                [0, 25],
                [-23, -15],
                [23, -15],
              ];
      for (const [x, z] of ends) {
        if (kind === "UDPRoute") {
          for (const t of [0.2, 0.5, 0.8])
            box(x * t, 3, z * t, 4, 3, 4, "accent");
        } else
          line(
            [
              [0, 5, 0],
              [x, 5, z],
            ],
            "metal",
            4,
          );
        cylinder(x, 0, z, 4, 8, "accent");
      }
      if (kind === "TLSRoute") lock(0, 7, 0, 0.6);
      else {
        box(0, 8, 0, 26, 13, 4, "dark");
        label(
          kind.replace("Route", "").replace("Gateway", "RTE"),
          0,
          15,
          3,
          6.5,
        );
      }
      break;
    }
    case "EndpointSlice":
      for (const x of [-17, 0, 17]) {
        box(x, 0, 0, 14, 8, 27, "metal");
        cylinder(x, 8, 0, 5, 5, "dark");
        ring(x, 13, 0, 3.5);
      }
      line(
        [
          [-24, 3, 16],
          [24, 3, 16],
        ],
        "accent",
      );
      break;
    case "Endpoints":
      for (const [x, z] of [
        [-18, -8],
        [18, -8],
        [0, 18],
      ]) {
        line(
          [
            [0, 3, 0],
            [x, 3, z],
          ],
          "metal",
          3,
        );
        cylinder(x, 0, z, 7, 12, "body");
        ring(x, 12.3, z, 5);
      }
      break;
    case "PersistentVolume":
      disk(0, 0, 0, 21, 28);
      break;
    case "PersistentVolumeClaim":
      disk(9, 0, -2, 14, 17);
      plate(-10, 2, 11, 21, 29);
      label("PVC", -10, 22, 14, 6);
      break;
    case "StorageClass":
      box(0, 0, 0, 55, 4, 35, "body");
      disk(-17, 4, 0, 8, 12);
      disk(0, 4, 0, 8, 17);
      disk(17, 4, 0, 8, 22);
      break;
    case "CSIDriver":
      connector(-20);
      connector(20, 0, true);
      box(0, 0, 0, 20, 18, 19, "dark");
      chip(0, 18, 0, 0.6);
      break;
    case "CSINode":
      rack(-5, 0, -3, 0.7);
      connector(12, 14);
      line(
        [
          [0, 8, 8],
          [12, 8, 14],
        ],
        "accent",
        2,
      );
      break;
    case "VolumeAttachment":
      disk(-16, 0, 0, 11, 19);
      box(17, 0, 0, 18, 23, 21, "body");
      line(
        [
          [-5, 12, 0],
          [8, 12, 0],
        ],
        "metal",
        5,
      );
      ring(0, 12, 0, 7, "accent", true);
      break;
    case "ConfigMap":
      plate(-8, 0, -3, 24, 29);
      plate(7, 0, 5, 24, 33);
      box(0, 0, 0, 42, 3, 19, "body");
      break;
    case "Secret":
      lock(0, 0, 0, 1.15);
      break;
    case "RuntimeClass":
      box(0, 0, 0, 44, 4, 35, "metal");
      for (const x of [-20, 20]) box(x, 4, 0, 3, 14, 31, "body");
      chip(0, 5, 0);
      label("RUN", 0, 19, 0);
      break;
    case "ServiceAccount":
      plate(0, 0, 0, 29, 34);
      ring(0, 24, 2.6, 5, "accent", true);
      line(
        [
          [-7, 12, 2.6],
          [-7, 15, 2.6],
          [7, 15, 2.6],
          [7, 12, 2.6],
        ],
        "accent",
        1.5,
      );
      box(0, 35, 0, 9, 2, 4, "metal");
      break;
    case "Role":
      shield();
      break;
    case "ClusterRole":
      shield();
      ring(0, 2, 0, 26);
      break;
    case "RoleBinding":
    case "ClusterRoleBinding":
      plate(-19, 0, 0, 13, 20);
      shield(19, 0, 0, 0.65);
      ring(-4, 10, 4, 7, "metal", true);
      ring(5, 10, 4, 7, "accent", true);
      if (kind === "ClusterRoleBinding") cylinder(0, -2, 0, 32, 2, "body", 6);
      break;
    case "ReferenceGrant":
      cylinder(-20, 0, 0, 10, 3, "body", 6);
      cylinder(20, 0, 0, 10, 3, "body", 6);
      box(0, 7, 0, 38, 3, 10, "metal");
      shield(0, 9, 0, 0.5);
      break;
    case "NetworkPolicy":
      for (let row = 0; row < 4; row++)
        for (let col = 0; col < 4; col++)
          box(
            (col - 1.5) * 12 + (row % 2 ? 3 : 0),
            row * 7,
            0,
            10,
            5,
            7,
            "body",
          );
      shield(0, 0, 8, 0.8);
      break;
    case "PodDisruptionBudget":
      capsule(0, 0, 0, 0.9);
      for (const x of [-20, 20]) box(x, 0, 0, 3, 29, 14, "metal");
      box(0, 29, 0, 43, 3, 14, "metal");
      break;
    case "HorizontalPodAutoscaler":
      capsule(0, 0, 0, 0.8);
      line(
        [
          [-30, 4, 0],
          [30, 4, 0],
        ],
        "metal",
        3,
      );
      for (const s of [-1, 1])
        line(
          [
            [s * 23, 4, -5],
            [s * 30, 4, 0],
            [s * 23, 4, 5],
          ],
          "accent",
          2,
        );
      break;
    case "ResourceQuota":
      cylinder(-5, 0, 0, 16, 29, "body");
      for (let i = 0; i < 4; i++)
        line(
          [
            [-11, 5 + i * 6, 16],
            [-2, 5 + i * 6, 16],
          ],
          "accent",
        );
      box(18, 0, 0, 4, 33, 5, "metal");
      break;
    case "LimitRange":
      box(-13, 0, 0, 5, 35, 10, "metal");
      for (const y of [3, 28]) box(0, y, 0, 30, 4, 10, "accent");
      for (let y = 8; y < 28; y += 4)
        line(
          [
            [-10, y, 6],
            [-6, y, 6],
          ],
          "body",
        );
      break;
    case "BackendTLSPolicy":
      connector(-17);
      connector(17);
      lock(0, 2, 0, 0.75);
      break;
    case "BackendTrafficPolicy":
    case "XBackendTrafficPolicy":
      line(
        [
          [-28, 8, 0],
          [28, 8, 0],
        ],
        "metal",
        5,
      );
      for (const x of kind === "XBackendTrafficPolicy" ? [-11, 11] : [0]) {
        cylinder(x, 0, 0, 8, 16, "body");
        ring(x, 24, 0, 8, "accent", true);
        line(
          [
            [x, 16, 0],
            [x, 24, 0],
          ],
          "metal",
          2,
        );
      }
      break;
    case "GatewayPolicy":
      gate();
      shield(17, 4, 9, 0.7);
      break;
    case "CustomResourceDefinition":
      plate(0, 0, 0, 36, 31);
      for (const x of [-9, 9]) box(x, 32, 0, 5, 3, 5, "accent");
      label("TYPE", 0, 24, 3, 6);
      break;
    case "CustomResource":
      cylinder(0, 0, 0, 22, 3, "metal", 6);
      box(0, 3, 0, 24, 22, 23, "body");
      cylinder(0, 25, 0, 6, 5, "accent", 6);
      break;
    case "APIService":
      connector(-18);
      connector(18, 0, true);
      plate(0, 4, 0, 19, 19);
      label("API", 0, 16, 3, 6);
      break;
    case "MutatingWebhookConfiguration":
    case "ValidatingWebhookConfiguration":
      line(
        [
          [-22, 0, 0],
          [-22, 27, 0],
          [-7, 27, 0],
          [-7, 19, 0],
        ],
        "metal",
        4,
      );
      if (kind === "MutatingWebhookConfiguration") {
        line(
          [
            [8, 4, 5],
            [20, 30, 5],
          ],
          "accent",
          5,
        );
        line(
          [
            [8, 4, 5],
            [5, 0, 5],
          ],
          "ceramic",
          2,
        );
      } else {
        box(14, 4, 0, 23, 26, 4, "body");
        for (let i = 0; i < 3; i++)
          line(
            [
              [5, 10 + i * 6, 3],
              [23, 10 + i * 6, 3],
            ],
            "accent",
          );
      }
      break;
    case "Addon":
      box(0, 5, 0, 30, 22, 25, "body");
      chip(0, 27, 0, 0.6);
      for (const x of [-9, 0, 9]) box(x, 0, 0, 3, 5, 3, "metal");
      break;
    case "EKSInsight":
      plate(-6, 0, 0, 27, 26);
      ring(10, 25, 7, 10, "accent", true);
      line(
        [
          [16, 18, 7],
          [25, 5, 7],
        ],
        "metal",
        4,
      );
      break;
    case "EKSInsightResource":
      box(-7, 0, 0, 24, 18, 21, "body");
      ring(9, 25, 8, 9, "accent", true);
      line(
        [
          [15, 18, 8],
          [23, 3, 8],
        ],
        "metal",
        3,
      );
      line(
        [
          [4, 25, 8],
          [14, 25, 8],
        ],
        "ceramic",
      );
      line(
        [
          [9, 20, 8],
          [9, 30, 8],
        ],
        "ceramic",
      );
      break;
    case "Internet":
      cylinder(0, 0, 0, 15, 3, "metal");
      ring(0, 23, 0, 17, "ceramic", true);
      ring(0, 23, 0, 17, "accent");
      for (const s of [-1, 1])
        line(
          Array.from({ length: 33 }, (_, i) => {
            const a = (i * Math.PI) / 16;
            return [
              Math.cos(a) * 8,
              23 + Math.sin(a) * 17,
              Math.cos(a) * 14 * s,
            ];
          }),
          "metal",
        );
      for (const y of [-8, 8])
        ring(0, 23 + y, 0, Math.sqrt(17 * 17 - y * y), "metal");
      break;
    case "ExternalEndpoint":
      cylinder(0, 0, 0, 17, 5, "body");
      box(0, 5, 0, 5, 25, 5, "metal");
      ring(0, 30, 1, 8, "accent", true);
      line(
        [
          [-14, 33, 0],
          [-11, 38, 0],
          [11, 38, 0],
          [14, 33, 0],
        ],
        "metal",
      );
      break;
    case "Unresolved":
      connector(-14);
      connector(14, 0, true);
      label("?", 0, 23, 0, 13);
      line(
        [
          [-4, 5, 0],
          [4, 5, 0],
        ],
        "dark",
        2,
      );
      break;
    case "Resource":
      cylinder(0, 0, 0, 18, 23, "body", 5);
      label("?", 0, 27, 0, 13);
      break;
    default:
      throw new Error(`Missing spatial recipe: ${kind}`);
  }
  return parts;
}
