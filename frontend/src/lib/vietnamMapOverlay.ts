import type * as maplibregl from "maplibre-gl";

const LOCALIZABLE_SOURCE_LAYERS = new Set([
  "water_name",
  "place",
  "waterway",
  "aerodrome_label",
  "transportation_name",
  "poi",
  "mountain_peak",
]);

const SUPPRESSED_UPSTREAM_SUBSTRINGS: readonly string[] = [
  "south china sea",
  "east vietnam sea",
  "west philippine sea",
  "nanhai",
  "nan hai",
  "biển đông",
  "gulf of tonkin",
  "beibu gulf",
  "vịnh bắc bộ",
  "paracel",
  "xisha",
  "sansha",
  "yongxing",
  "woody island",
  "hoàng sa",
  "spratly",
  "nansha",
  "kalayaan",
  "trường sa",
  "zhongsha",
  "dongsha",
  "pratas",
  "scarborough",
  "macclesfield",
  "hainan",
];

// CJK Radicals & Unified Ideographs start at U+2E80; Latin & Vietnamese diacritics end at U+1EFF.
const CJK_UNICODE_FLOOR = "\u2E80";

function isNonEmptyLatinProperty(prop: string): unknown[] {
  return [
    "all",
    ["has", prop],
    ["!=", ["to-string", ["get", prop]], ""],
    ["<", ["to-string", ["get", prop]], CJK_UNICODE_FLOOR],
  ];
}

function buildVietnameseTextFieldExpression(): maplibregl.ExpressionSpecification {
  const combinedLower: unknown[] = [
    "downcase",
    [
      "concat",
      ["to-string", ["coalesce", ["get", "name_en"], ""]],
      "|",
      ["to-string", ["coalesce", ["get", "name:latin"], ""]],
      "|",
      ["to-string", ["coalesce", ["get", "name_int"], ""]],
      "|",
      ["to-string", ["coalesce", ["get", "name"], ""]],
    ],
  ];

  const suppressedChecks: unknown[] = ["any"];
  for (const sub of SUPPRESSED_UPSTREAM_SUBSTRINGS) {
    suppressedChecks.push(["in", sub, combinedLower]);
  }

  const fallbackVietnameseAndLatinOnly: unknown[] = [
    "case",
    isNonEmptyLatinProperty("name:vi"),
    ["to-string", ["get", "name:vi"]],
    isNonEmptyLatinProperty("name:latin"),
    ["to-string", ["get", "name:latin"]],
    isNonEmptyLatinProperty("name_en"),
    ["to-string", ["get", "name_en"]],
    isNonEmptyLatinProperty("name_int"),
    ["to-string", ["get", "name_int"]],
    ["all", ["!", ["has", "name:nonlatin"]], isNonEmptyLatinProperty("name")],
    ["to-string", ["get", "name"]],
    "",
  ];

  return [
    "case",
    suppressedChecks,
    "",
    fallbackVietnameseAndLatinOnly,
  ] as unknown as maplibregl.ExpressionSpecification;
}

/**
 * Localizes OpenFreeMap base symbol layers to Vietnamese/Latin only (0 CJK characters,
 * suppressing disputed labels).
 */
export function applyVietnamMapOverlay(map: maplibregl.Map): void {
  const style = map.getStyle();
  if (!style?.layers) return;

  const localizedTextField = buildVietnameseTextFieldExpression();

  for (const layer of style.layers) {
    if (layer.type !== "symbol") continue;
    if (layer.id.startsWith("fbus-")) continue;

    const sourceLayer = "source-layer" in layer ? layer["source-layer"] : undefined;
    if (!sourceLayer || !LOCALIZABLE_SOURCE_LAYERS.has(sourceLayer)) continue;

    const currentTextField = map.getLayoutProperty(layer.id, "text-field");
    if (!currentTextField) continue;

    const serialized = JSON.stringify(currentTextField);
    if (serialized.includes('"ref"') && !serialized.includes('"name')) continue;

    try {
      map.setLayoutProperty(layer.id, "text-field", localizedTextField);
    } catch {
      // Ignore immutable layers
    }
  }
}
