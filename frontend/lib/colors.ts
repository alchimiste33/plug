export const Colors = {
  bg: "#09090B",
  surface: "#18181B",
  surface2: "#27272A",
  accent: "#10B981",
  accent2: "#059669",
  text: "#FAFAFA",
  textMuted: "#A1A1AA",
  textDim: "#71717A",
  border: "#27272A",
  star: "#F59E0B",
  error: "#EF4444",
};

export const darkMapStyle = [
  { elementType: "geometry", stylers: [{ color: "#141414" }] },
  { elementType: "labels.text.fill", stylers: [{ color: "#71717A" }] },
  { elementType: "labels.text.stroke", stylers: [{ color: "#09090B" }] },
  { featureType: "administrative", elementType: "geometry", stylers: [{ visibility: "off" }] },
  { featureType: "poi", stylers: [{ visibility: "off" }] },
  { featureType: "road", elementType: "geometry", stylers: [{ color: "#27272A" }] },
  { featureType: "road", elementType: "labels", stylers: [{ visibility: "off" }] },
  { featureType: "transit", stylers: [{ visibility: "off" }] },
  { featureType: "water", elementType: "geometry", stylers: [{ color: "#000000" }] },
];
