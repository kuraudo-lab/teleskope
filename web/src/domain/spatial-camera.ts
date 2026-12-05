export interface SpatialCamera {
  angle: number;
  tilt: number;
  zoom: number;
  px: number;
  py: number;
}

export const MIN_SPATIAL_ZOOM = 0.005;
export const NAMESPACE_ZOOM = 0.65;
export const DETAIL_ZOOM = 1.25;
export function spatialLevel(zoom: number) {
  return zoom < NAMESPACE_ZOOM
    ? "namespaces"
    : zoom < DETAIL_ZOOM
      ? "resources"
      : "details";
}

/** Invert the orthographic ground projection at every viewport corner.
 * Grid extent follows the camera, independently of graph size or pan distance.
 * Power-of-two spacing bounds draw work and prevents a dense moiré at far zoom.
 */
export function spatialGrid(
  camera: SpatialCamera,
  width: number,
  height: number,
) {
  const c = Math.cos(camera.angle),
    s = Math.sin(camera.angle);
  const tilt = Math.sin(camera.tilt);
  const step =
    50 * 2 ** Math.round(Math.log2(48 / (50 * camera.zoom * Math.sqrt(tilt))));
  const corners = [
    [0, 0],
    [width, 0],
    [width, height],
    [0, height],
  ].map(([x, y]) => {
    const rx = (x - width / 2 - camera.px) / camera.zoom;
    const rz = (y - height * 0.49 - camera.py) / (camera.zoom * tilt);
    return { x: rx * c + rz * s, z: -rx * s + rz * c };
  });
  return {
    step,
    minX: Math.floor(Math.min(...corners.map((p) => p.x)) / step) * step - step,
    maxX: Math.ceil(Math.max(...corners.map((p) => p.x)) / step) * step + step,
    minZ: Math.floor(Math.min(...corners.map((p) => p.z)) / step) * step - step,
    maxZ: Math.ceil(Math.max(...corners.map((p) => p.z)) / step) * step + step,
  };
}
