import { resolve } from "node:path";
import tailwindcss from "@tailwindcss/vite";
import {
  CONFIG_PRELUDE_PLACEHOLDER,
  getSpaFallbackPage,
  pages,
  pickViteConfig,
  type RuntimeConfig,
  serializeConfigPrelude,
} from "@the_application_name/common";
import react from "@vitejs/plugin-react";
import { defineConfig, loadEnv, type Plugin } from "vite";

const rootDir = import.meta.dirname;

// https://vite.dev/config/
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, rootDir, "VITE_");

  return {
    appType: "mpa",
    plugins: [
      mpaSubrouteFallbackPlugin(),
      runtimeConfigPreludePlugin(pickViteConfig(env)),
      react(),
      tailwindcss(),
    ],
    server: {
      proxy: {
        "^/api(?:[/?]|$)": "http://localhost:8080",
      },
    },
    resolve: {
      alias: {
        "@": resolve(import.meta.dirname, "./src"),
      },
    },
    build: {
      rollupOptions: {
        input: Object.fromEntries(
          Object.entries(pages).map(([_, file]) => {
            const name = file.replace(".html", "");
            return [name, resolve(rootDir, file)];
          }),
        ),
      },
    },
  };
});

function mpaSubrouteFallbackPlugin(): Plugin {
  return {
    name: "mpa-subroute-fallback",
    configureServer(server) {
      // Let Vite handle assets, the API proxy, and existing HTML entries first.
      return () => {
        server.middlewares.use((req, _res, next) => {
          if (!req.url || (req.method !== "GET" && req.method !== "HEAD")) return next();
          const accept = req.headers.accept;
          if (accept && !accept.includes("text/html") && !accept.includes("*/*")) return next();

          const url = new URL(req.url, "http://localhost");
          if (url.pathname.endsWith(".html")) return next();

          const path = url.pathname.replace(/\/+$/, "") || "/";
          const page = getSpaFallbackPage(path);
          if (page) req.url = `/${page}${url.search}`;
          return next();
        });
      };
    },
  };
}

function runtimeConfigPreludePlugin(runtimeConfig: RuntimeConfig): Plugin {
  const prelude = serializeConfigPrelude(runtimeConfig);
  return {
    name: "runtime-config-prelude",
    apply: "serve",
    transformIndexHtml(html) {
      return html.replaceAll(CONFIG_PRELUDE_PLACEHOLDER, () => prelude);
    },
  };
}