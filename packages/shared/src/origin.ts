/** Where the phone app should send API calls. An explicit env wins. Otherwise stay on the page's own origin. */
export function resolveApiOrigin(explicit: string | undefined, pageOrigin: string | null): string {
  const configured = explicit?.trim();
  if (configured) return configured.replace(/\/$/, "");
  return pageOrigin ?? "";
}
