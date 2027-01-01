import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { serve } from "@hono/node-server";
import { inject, injectable } from "@needle-di/core";
import { HttpStatusCodes, invariant, pages } from "@the_application_name/common";
import { registerFrontend } from "fullstack-vite-glue/hono";
import { pickByPrefix } from "fullstack-vite-glue/lib";
import { type Context, Hono } from "hono";
import { bodyLimit } from "hono/body-limit";
import { cors } from "hono/cors";
import { mount } from "hono/mount";
import { secureHeaders } from "hono/secure-headers";
import { serializeError } from "serialize-error";
import { valiqlMiddleware } from "valiql/hono";
import { OidcApi } from "@/features/auth/provider/oidc/OidcApi";
import { type SessionEnv, SessionMiddleware } from "@/features/auth/session/SessionMiddleware";
import { BackendGraph } from "@/features/graph/BackendGraph";
import { honoJsErrorHandler } from "@/lib/honoJsApiErrorHandler";
import { Logger } from "@/lib/Logger";
import { requestObservability } from "@/lib/requestObservability";
import { Config } from "./Config";
import type { OnDeinit } from "./OnDeinit";

@injectable()
export class HttpServer implements OnDeinit {
  private serverRef: ReturnType<typeof serve> | null = null;

  constructor(
    private readonly config = inject(Config),
    private readonly backendGraph = inject(BackendGraph),
    private readonly oidcApi = inject(OidcApi),
    private readonly sessionMiddleware = inject(SessionMiddleware),
  ) {}

  async init() {
    invariant(this.serverRef === null, "Must not call .init() twice");
    const app = this.buildRoutes();

    const port = await new Promise<number>((resolve, reject) => {
      const server = serve(
        {
          fetch: app.fetch,
          port: parseInt(this.config.httpPort),
          hostname: this.config.httpHost,
        },
        (address) => {
          server.off("error", reject);
          resolve(address.port);
        },
      );
      this.serverRef = server;
      server.once("error", reject);
    }).catch((error) => {
      this.serverRef = null;
      throw error;
    });

    logger.info(`Server running at http://${this.config.httpHost}:${port}`, { port });
    return port;
  }

  async deinit() {
    const server = this.serverRef;
    if (!server) return;

    logger.info("Closing HTTP service");
    await new Promise<void>((resolve) => server.close(() => resolve()));
    this.serverRef = null;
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
    api.route("/auth/oidc", this.oidcApi.build());
    api.use(
      "*",
      this.sessionMiddleware.resolveSession,
      valiqlMiddleware(this.backendGraph.getGraph(), {
        basePath: "/",
        getContext: (c: Context<SessionEnv>) => c.get("sessionUser"),
        mapError: (error) => {
          logger.error("Unexpected API error", { error: serializeError(error) });
          return undefined;
        },
      }),
    );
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
