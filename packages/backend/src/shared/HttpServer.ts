import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { serve } from "@hono/node-server";
import { inject, injectable } from "@needle-di/core";
import { HttpStatusCodes, invariant, pages } from "@the_application_name/common";
import { registerFrontend } from "fullstack-vite-glue/hono";
import { pickByPrefix } from "fullstack-vite-glue/lib";
import { Hono } from "hono";
import { bodyLimit } from "hono/body-limit";
import { cors } from "hono/cors";
import { mount } from "hono/mount";
import { secureHeaders } from "hono/secure-headers";
import { honoJsErrorHandler } from "@/lib/honoJsApiErrorHandler";
import { Logger } from "@/lib/Logger";
import { requestObservability } from "@/lib/requestObservability";
import { BackendApi } from "./BackendApi";
import { Config } from "./Config";
import type { OnDeinit } from "./OnDeinit";
import type { OnInit } from "./OnInit";

@injectable()
export class HttpServer implements OnDeinit, OnInit {
  private serverRef: ReturnType<typeof serve> | null = null;

  constructor(
    private readonly config = inject(Config),
    private readonly backendApi = inject(BackendApi),
  ) {}

  async init() {
    invariant(this.serverRef === null, "Must not call .init() twice");
    const app = this.buildRoutes();

    this.serverRef = serve({
      fetch: app.fetch,
      port: parseInt(this.config.httpPort),
      hostname: this.config.httpHost,
    });

    logger.info(`Server running at http://${this.config.httpHost}:${this.config.httpPort}`, {
      port: this.config.httpPort,
    });
  }

  async deinit() {
    logger.info("Closing HTTP service");
    if (this.serverRef) {
      await new Promise<void>((res) => this.serverRef!.close(() => res()));
      this.serverRef = null;
    }
  }

  private buildRoutes() {
    const app = new Hono();
    const api = new Hono();

    applySecurityMiddlewares(app, this.config);

    const frontendDistPath = resolve(dirname(fileURLToPath(import.meta.url)), "public");

    if (process.env.NODE_ENV === "production") {
      registerFrontend(app, {
        dist: frontendDistPath,
        pages,
        config: pickByPrefix(process.env, "VITE_"),
      });
    }

    const fallBackErrorHandlerLogger = Logger.for("api.onError");
    api.onError(honoJsErrorHandler(fallBackErrorHandlerLogger));
    api.use("*", this.backendApi.middleware());
    app.all("/api/*", requestObservability(), mount(api.fetch));

    logger.info("Registered API routes", {
      routes: app.routes.map((it) => [it.method, it.path]),
    });

    return app;
  }
}

const logger = Logger.for(HttpServer);

function applySecurityMiddlewares(app: Hono, config: Config) {
  app.use("*", secureHeaders());

  if (config.corsOrigins.length > 0) {
    app.use(
      "*",
      cors({
        origin: config.corsOrigins,
        credentials: true,
        allowMethods: ["GET", "HEAD", "POST", "PATCH", "PUT", "DELETE", "OPTIONS"],
        allowHeaders: ["Content-Type", "Authorization", "X-Request-Id"],
        maxAge: 600,
      }),
    );
  }

  app.use(
    "*",
    bodyLimit({
      maxSize: config.maxRequestBodyBytes,
      onError: (c) =>
        c.json(
          {
            code: "PayloadTooLarge",
            message: "Request body exceeds the configured limit",
          },
          HttpStatusCodes.PAYLOAD_TOO_LARGE,
        ),
    }),
  );
}
