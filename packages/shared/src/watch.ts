const GROUPS = [
  ["haematocrit", "hematocrit", "hct"],
  ["blood pressure", "bp"],
  ["oestradiol", "estradiol", "e2"],
  ["prolactin"],
  ["lipids", "cholesterol", "ldl", "hdl", "triglycerides"],
  ["ast", "alt", "ast/alt"],
];

function norm(value: string): string {
  return value.toLowerCase().replace(/[^a-z0-9/ ]/g, " ").replace(/\s+/g, " ").trim();
}

/** Match a compound watch-list entry to a marker label by the whole name or a known alias. */
export function markerMatches(watch: string, label: string): boolean {
  const labelKey = norm(label);
  if (!labelKey) return false;
  const needles = watch.split(/[,;]/).map((item) => norm(item)).filter(Boolean);
  return needles.some((needle) => {
    if (needle === labelKey) return true;
    const group = GROUPS.find((items) => items.includes(needle));
    return Boolean(group?.includes(labelKey));
  });
}
