import { resolve } from "node:path";
import tailwindcss from "@tailwindcss/vite";
import { pages } from "@the_application_name/common";
import react from "@vitejs/plugin-react";
import { fullViteGluePlugin, getHtmlInputsFromPages } from "fullstack-vite-glue/vite";
import { defineConfig, loadEnv, type Plugin } from "vite";

const projectRoot = resolve(import.meta.dirname, "../..");

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, projectRoot, "VITE_");

  return {
    appType: "mpa",
    envDir: projectRoot,
    plugins: [devApiLatency, fullViteGluePlugin(env, pages), react(), tailwindcss()],
    server: {
      proxy: {
        [apiPath.source]: `http://localhost:${process.env.PORT ?? "8080"}`,
      },
    },
    resolve: {
      alias: {
        "@": resolve(import.meta.dirname, "./src"),
      },
    },
    build: {
      rollupOptions: {
        input: getHtmlInputsFromPages(pages, import.meta.dirname),
      },
    },
  };
});

const apiPath = /^\/api(?:[/?]|$)/;
const apiDelayMs = 150;

const devApiLatency: Plugin = {
  name: "dev-api-latency",
  configureServer(server) {
    server.middlewares.use((req, _res, next) => {
      if (apiPath.test(req.url ?? "")) {
        setTimeout(next, apiDelayMs);
      } else {
        next();
      }
    });
  },
};
