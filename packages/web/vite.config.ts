import { resolve } from "node:path";
import tailwindcss from "@tailwindcss/vite";
import { pages } from "@the_application_name/common";
import react from "@vitejs/plugin-react";
import { fullViteGluePlugin, getHtmlInputsFromPages } from "fullstack-vite-glue/vite";
import { defineConfig, loadEnv } from "vite";

const projectRoot = resolve(import.meta.dirname, "../..");

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, projectRoot, "VITE_");

  return {
    appType: "mpa",
    plugins: [fullViteGluePlugin(env, pages), react(), tailwindcss()],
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
        input: getHtmlInputsFromPages(pages, import.meta.dirname),
      },
    },
  };
});