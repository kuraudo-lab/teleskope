import { describe, expect, it } from "vitest";
import { createSpatialMorph, spatialPose } from "./spatial-morph";

describe("spatial morph", () => {
  it("reverses from the current pose, settles exactly, and can skip a level", () => {
    const morph = createSpatialMorph();
    morph.sample("resources", 0);
    const opening = morph.sample("resources", 150);
    expect(opening.expansion).toBeGreaterThan(0);
    expect(opening.expansion).toBeLessThan(1);
    expect(morph.sample("namespaces", 150).expansion).toBe(opening.expansion);
    expect(morph.sample("namespaces", 200).expansion).toBeLessThan(
      opening.expansion,
    );
    expect(morph.sample("namespaces", 1000)).toEqual({
      expansion: 0,
      detail: 0,
      active: false,
    });
    morph.sample("details", 1000);
    expect(morph.sample("details", 1500)).toEqual({
      expansion: 1,
      detail: 1,
      active: false,
    });
    morph.sample("resources", 1500);
    const closingDetail = morph.sample("resources", 1650);
    expect(closingDetail.expansion).toBe(1);
    expect(closingDetail.detail).toBeGreaterThan(0);
    expect(closingDetail.detail).toBeLessThan(1);
    expect(morph.sample("resources", 2000)).toEqual({
      expansion: 1,
      detail: 0,
      active: false,
    });
  });

  it("settles an interrupted transition immediately when motion is disabled", () => {
    const morph = createSpatialMorph();
    morph.sample("details", 0);
    expect(morph.sample("details", 50).active).toBe(true);
    expect(morph.sample("details", 60, true)).toEqual({
      expansion: 1,
      detail: 1,
      active: false,
    });
    expect(morph.sample("namespaces", 70, true)).toEqual({
      expansion: 0,
      detail: 0,
      active: false,
    });
  });

  it("preserves graph coordinates while gathering into the namespace and emerging from an owner", () => {
    const node = { id: "pod", x: 400, y: 12, z: 300 };
    const space = { x: 100, z: 100 },
      owner = { x: 200, y: 26, z: 200 };
    expect(spatialPose(node, space, owner, 0, 0)).toMatchObject({
      id: "pod",
      x: 100,
      y: 0,
      z: 100,
      alpha: 0,
    });
    expect(spatialPose(node, space, owner, 1, 0)).toMatchObject({
      x: 200,
      y: 26,
      z: 200,
      alpha: 0,
    });
    expect(spatialPose(node, space, owner, 1, 0.5)).toMatchObject({
      x: 300,
      y: 19,
      z: 250,
      alpha: 0.25,
    });
    expect(spatialPose(node, space, owner, 1, 1)).toMatchObject({
      ...node,
      scale: 1,
      alpha: 1,
    });
    expect(node).toEqual({ id: "pod", x: 400, y: 12, z: 300 });
  });
});
