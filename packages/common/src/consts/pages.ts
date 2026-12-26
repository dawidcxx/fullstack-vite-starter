export const pages = {
  "/": "index.html",
  "/design": "design.html",
} as const;

const pageEntries = Object.entries(pages);

export function getSpaFallbackPage(path: string): string | undefined {
  // Missing scripts, styles, and source maps should never receive SPA HTML.
  if (/\.(js|mjs|css|map)$/.test(path)) return;

  const page = pageEntries.find(
    ([route]) => path === route || (route !== "/" && path.startsWith(`${route}/`)),
  );
  return page?.[1] ?? pages["/"];
}