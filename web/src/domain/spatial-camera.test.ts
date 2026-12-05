import { describe, expect, it } from "vitest";
import { spatialGrid, spatialLevel } from "./spatial-camera";

describe("spatial camera", () => {
  it("reveals namespaces, primary resources, then full detail at defined zoom levels", () => {
    expect([0.005, 0.55, 0.649].map(spatialLevel)).toEqual([
      "namespaces",
      "namespaces",
      "namespaces",
    ]);
    expect([0.65, 1, 1.249].map(spatialLevel)).toEqual([
      "resources",
      "resources",
      "resources",
    ]);
    expect([1.25, 4].map(spatialLevel)).toEqual(["details", "details"]);
  });

  it("covers every viewport corner with bounded grid work after extreme pan, zoom and orbit", () => {
    for (const zoom of [0.005, 0.05, 0.65, 1.25, 4])
      for (const angle of [-4.3, -0.52, 0, 0.78, 7])
        for (const tilt of [0.2, 0.6, Math.PI / 2])
          for (const [w, h] of [
            [390, 776],
            [1600, 982],
            [3840, 2160],
          ]) {
            const camera = { zoom, angle, tilt, px: 85000, py: -43000 };
            const grid = spatialGrid(camera, w, h);
            const projected = [
              [grid.minX, grid.minZ],
              [grid.maxX, grid.minZ],
              [grid.maxX, grid.maxZ],
              [grid.minX, grid.maxZ],
            ].map(([x, z]) => ({
              x:
                w / 2 +
                camera.px +
                (x * Math.cos(angle) - z * Math.sin(angle)) * zoom,
              y:
                h * 0.49 +
                camera.py +
                (x * Math.sin(angle) + z * Math.cos(angle)) *
                  Math.sin(tilt) *
                  zoom,
            }));
            // All four corners must lie inside the projected ground rectangle.
            for (const [x, y] of [
              [0, 0],
              [w, 0],
              [w, h],
              [0, h],
            ]) {
              const cross = projected.map((a, i) => {
                const b = projected[(i + 1) % 4];
                return (b.x - a.x) * (y - a.y) - (b.y - a.y) * (x - a.x);
              });
              expect(
                cross.every((v) => v >= 0) || cross.every((v) => v <= 0),
              ).toBe(true);
            }
            expect(
              (grid.maxX - grid.minX + grid.maxZ - grid.minZ) / grid.step,
            ).toBeLessThan(400);
          }
  });
});
