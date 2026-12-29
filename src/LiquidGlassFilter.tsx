const EDGE_STEPS = 8;
const HORIZONTAL_ZONE = 0.42;
const VERTICAL_ZONE = 0.5;
const VERTICAL_AMPLITUDE = 0.5;

function channelHex(channel: "r" | "g", value: number) {
  const hex = Math.round(value).toString(16).padStart(2, "0");
  return channel === "r" ? `#${hex}0000` : `#00${hex}00`;
}

function edgeStops(zone: number, amplitude: number, channel: "r" | "g") {
  const rim = Array.from({ length: EDGE_STEPS + 1 }, (_, index) => {
    const falloff = (1 - index / EDGE_STEPS) ** 2;
    return {
      offset: (index / EDGE_STEPS) * zone,
      push: 128 + 127 * amplitude * falloff,
      pull: 128 - 127 * amplitude * falloff,
    };
  });
  const start = rim.map(
    ({ offset, push }) =>
      `<stop offset="${offset.toFixed(3)}" stop-color="${channelHex(channel, push)}"/>`,
  );
  const end = [...rim]
    .reverse()
    .map(
      ({ offset, pull }) =>
        `<stop offset="${(1 - offset).toFixed(3)}" stop-color="${channelHex(channel, pull)}"/>`,
    );
  return [...start, ...end].join("");
}

const GLASS_MAP = `data:image/svg+xml,${encodeURIComponent(
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" preserveAspectRatio="none"><defs><linearGradient id="x" x1="0" x2="1" y1="0" y2="0">${edgeStops(HORIZONTAL_ZONE, 1, "r")}</linearGradient><linearGradient id="y" x1="0" x2="0" y1="0" y2="1">${edgeStops(VERTICAL_ZONE, VERTICAL_AMPLITUDE, "g")}</linearGradient></defs><rect width="100" height="100" fill="#000"/><rect width="100" height="100" fill="url(#x)"/><rect width="100" height="100" fill="url(#y)" style="mix-blend-mode:screen"/></svg>`,
)}`;

export const LIQUID_GLASS_FILTER_ID = "pn-liquid-glass";

export default function LiquidGlassFilter() {
  return (
    <svg
      className="liquid-glass-defs"
      width="0"
      height="0"
      aria-hidden="true"
      focusable="false"
    >
      <filter
        id={LIQUID_GLASS_FILTER_ID}
        x="0"
        y="0"
        width="1"
        height="1"
        filterUnits="objectBoundingBox"
        primitiveUnits="objectBoundingBox"
        colorInterpolationFilters="sRGB"
      >
        <feImage
          href={GLASS_MAP}
          x="0"
          y="0"
          width="1"
          height="1"
          preserveAspectRatio="none"
          result="map"
        />
        <feDisplacementMap
          in="SourceGraphic"
          in2="map"
          scale="0.06"
          xChannelSelector="R"
          yChannelSelector="G"
        />
      </filter>
    </svg>
  );
}
