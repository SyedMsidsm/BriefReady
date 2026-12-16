// The picture shown when the link is shared.
import { ImageResponse } from "next/og";

export const alt = "BriefReady: know what your client actually asked for";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

const LABELS = [
  ["Confirmed", "#1d6b44", "#e5f1e9"],
  ["Unclear", "#8a5300", "#faefd8"],
  ["Missing", "#a12d27", "#fae6e3"],
];

export default function Preview() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "center",
          padding: 80,
          background: "#fafaf7",
          color: "#1c1b19",
        }}
      >
        <div style={{ fontSize: 40, fontWeight: 700 }}>BriefReady</div>
        <div style={{ fontSize: 68, fontWeight: 700, marginTop: 24, lineHeight: 1.15 }}>
          Know what your client actually asked for.
        </div>
        <div style={{ display: "flex", gap: 24, marginTop: 56 }}>
          {LABELS.map(([name, color, background]) => (
            <div key={name} style={{ fontSize: 36, color, background, padding: "10px 24px", borderRadius: 8 }}>
              {name}
            </div>
          ))}
        </div>
      </div>
    ),
    size,
  );
}
