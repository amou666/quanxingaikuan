const EXTRACTABLE_2X2_FEATURES = new Set([
  'recolor',
  'reshape',
  'add_element',
  'change_material',
  'fusion',
  'series',
]);

export function canExtractSingleFromFeature(feature?: string | null) {
  return EXTRACTABLE_2X2_FEATURES.has(String(feature || ''));
}
