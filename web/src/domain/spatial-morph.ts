type Level = "namespaces" | "resources" | "details";

/** Reversible finite transitions. Retarget from the current rendered value,
 * never from a level endpoint, so rapid wheel reversals do not teleport nodes. */
export function createSpatialMorph() {
  const channel = () => ({ from: 0, to: 0, at: 0, duration: 420 });
  const resources = channel(),
    details = channel();
  function value(c: ReturnType<typeof channel>, now: number) {
    const t = Math.max(0, Math.min(1, (now - c.at) / c.duration));
    if (t === 1) return c.to;
    return c.from + (c.to - c.from) * t * t * (3 - 2 * t);
  }
  function advance(
    c: ReturnType<typeof channel>,
    target: number,
    now: number,
    immediate: boolean,
  ) {
    const current = value(c, now);
    if (immediate) {
      c.from = c.to = target;
    } else if (target !== c.to) {
      c.from = current;
      c.to = target;
      c.at = now;
      c.duration = Math.max(160, 420 * Math.abs(target - current));
    }
    return value(c, now);
  }
  return {
    sample(level: Level, now: number, immediate = false) {
      const expansion = advance(
        resources,
        level === "namespaces" ? 0 : 1,
        now,
        immediate,
      );
      const detail = advance(
        details,
        level === "details" ? 1 : 0,
        now,
        immediate,
      );
      return {
        expansion,
        detail,
        active: expansion !== resources.to || detail !== details.to,
      };
    },
  };
}

/** The original graph coordinates remain unchanged. Only the rendered pose
 * moves between the namespace/owner anchor and the permanent resource slot. */
export function spatialPose<T extends { x: number; y: number; z: number }>(
  node: T,
  space: { x: number; z: number },
  origin: { x: number; y: number; z: number },
  expansion: number,
  detail: number,
) {
  const t = expansion * detail;
  return {
    ...node,
    x:
      space.x + (origin.x + (node.x - origin.x) * detail - space.x) * expansion,
    z:
      space.z + (origin.z + (node.z - origin.z) * detail - space.z) * expansion,
    y: (origin.y + (node.y - origin.y) * detail) * expansion,
    alpha: t * t,
    scale: 0.25 + 0.75 * t,
  };
}
