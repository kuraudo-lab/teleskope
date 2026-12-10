/** Canvas colors aligned with the existing light workspace surfaces and type hues. */
export function spatialTheme(mode = "dark") {
  return mode === "light"
    ? {
        scope: "#edf3f5",
        boundary: "#cbdbe3",
        text: "#253944",
        muted: "#506d7c",
        warning: "#8e652c",
        port: "#ffffff",
        side: "#e2ebef",
        rim: "#9daeb8",
        face: "#f5f8fa",
        outline: "#8399a6",
      }
    : {
        scope: "#101b21",
        boundary: "#26383d",
        text: "#d6e3ef",
        muted: "#91a4b4",
        warning: "#ffa26e",
        port: "#13222c",
        side: "#10171d",
        rim: "#222c35",
        face: "#1a242d",
        outline: "#34424e",
      };
}
export function spatialAccent(color, mode = "dark") {
  if (mode !== "light") return color;
  // Retain each family hue, darkening pastel accents for white surfaces.
  return (
    "#" +
    [1, 3, 5]
      .map((i) =>
        Math.round(parseInt(color.slice(i, i + 2), 16) * 0.46)
          .toString(16)
          .padStart(2, "0"),
      )
      .join("")
  );
}
