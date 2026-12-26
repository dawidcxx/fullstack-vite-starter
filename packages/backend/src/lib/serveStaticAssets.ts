import { createHash } from "node:crypto";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { readFile } from "node:fs/promises";
import { extname, isAbsolute, resolve } from "node:path";
import {
  CONFIG_PRELUDE_PLACEHOLDER,
  getSpaFallbackPage,
  invariant,
  pages,
  type RuntimeConfig,
  serializeConfigPrelude,
} from "@the_application_name/common";
import { createMiddleware } from "hono/factory";

const pageEntries = Object.entries(pages);
const indexPath = `/${pages["/"]}`;

type StaticFile = {
  diskPath: string;
  cached?: {
    content: Uint8Array;
    etag: string;
  };
};

export const serveStaticAssets = (
  absoluteStaticAssetsPath: string,
  runtimeConfig: RuntimeConfig,
) => {
  invariant(
    isAbsolute(absoluteStaticAssetsPath),
    "serveStaticAssets: absoluteStaticAssetsPath must be an absolute path",
  );

  const files = new Map<string, StaticFile>();
  if (existsSync(resolve(absoluteStaticAssetsPath, pages["/"]))) {
    indexFiles(absoluteStaticAssetsPath, files);
  }
  const hasFrontend = files.has(indexPath);
  if (hasFrontend) renderPages(files, runtimeConfig);

  return createMiddleware(async (ctx, next) => {
    const { method } = ctx.req;
    if (method !== "GET" && method !== "HEAD") return next();

    const path = ctx.req.path.replace(/\/+$/, "") || "/";
    if (path === "/api" || path.startsWith("/api/")) return next();

    if (!hasFrontend) {
      if (pageEntries.some(([route]) => route === path)) {
        return ctx.text("Missing frontend assets", 404);
      }
      return next();
    }

    if (path.endsWith(".map") && process.env["NODE_ENV"] === "production") {
      return ctx.text("Not Found", 404);
    }

    const fallbackPage = files.has(path) ? undefined : getSpaFallbackPage(path);
    const filePath = fallbackPage ? `/${fallbackPage}` : path;
    const file = files.get(filePath);
    if (!file) return ctx.text("Not Found", 404);

    try {
      file.cached ??= cacheContent(await readFile(file.diskPath));
    } catch {
      return ctx.text("Not Found", 404);
    }

    const { content, etag } = file.cached;
    const headers = {
      "Content-Type": mimeTypes[extname(filePath)] ?? "application/octet-stream",
      "Cache-Control": cacheControl(filePath),
      ETag: etag,
    };
    if (ctx.req.header("If-None-Match") === etag) {
      return new Response(null, { status: 304, headers });
    }
    return new Response(method === "HEAD" ? null : content, { headers });
  });
};

function indexFiles(directory: string, files: Map<string, StaticFile>, prefix = "") {
  for (const entry of readdirSync(directory, { withFileTypes: true })) {
    const path = `${prefix}/${entry.name}`;
    const diskPath = resolve(directory, entry.name);
    if (entry.isDirectory()) {
      indexFiles(diskPath, files, path);
    } else if (entry.isFile()) {
      files.set(path, { diskPath });
    }
  }
}

function renderPages(files: Map<string, StaticFile>, runtimeConfig: RuntimeConfig) {
  const prelude = serializeConfigPrelude(runtimeConfig);
  const encoder = new TextEncoder();
  for (const [, fileName] of pageEntries) {
    const path = `/${fileName}`;
    const file = files.get(path);
    if (!file) continue;

    try {
      const template = readFileSync(file.diskPath, "utf8");
      const html = template.replaceAll(CONFIG_PRELUDE_PLACEHOLDER, () => prelude);
      file.cached = cacheContent(encoder.encode(html));
    } catch {
      // An unreadable page must not fall through to serving its raw template.
      files.delete(path);
    }
  }
}

function cacheContent(content: Uint8Array) {
  return {
    content,
    etag: `"${createHash("sha1").update(content).digest("base64url")}"`,
  };
}

function cacheControl(path: string): string {
  if (path.endsWith(".html")) return "no-cache";
  if (path.startsWith("/assets/")) return "public, max-age=31536000, immutable";
  return "public, max-age=3600";
}

const mimeTypes: Record<string, string> = {
  ".html": "text/html",
  ".js": "application/javascript",
  ".mjs": "application/javascript",
  ".css": "text/css",
  ".json": "application/json",
  ".png": "image/png",
  ".svg": "image/svg+xml",
  ".ico": "image/x-icon",
  ".woff2": "font/woff2",
  ".woff": "font/woff",
  ".map": "application/json",
};