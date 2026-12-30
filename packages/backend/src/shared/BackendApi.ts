import { inject, injectable } from "@needle-di/core";
import { OpenAPIHandler } from "@orpc/openapi/fetch";
import { implement, onError, ORPCError } from "@orpc/server";
import { backendApiContract } from "@the_application_name/common";
import type { MiddlewareHandler } from "hono";
import { serializeError } from "serialize-error";
import { TodosApi } from "@/features/todos/TodosApi";
import { Logger } from "@/lib/Logger";

@injectable()
export class BackendApi {
  constructor(private readonly todosApi = inject(TodosApi)) {}

  middleware(): MiddlewareHandler {
    const router = implement(backendApiContract).router({
      todos: this.todosApi.build(),
    });

    const handler = new OpenAPIHandler(router, {
      interceptors: [
        onError((error) => {
          if (!(error instanceof ORPCError) || error.code === "INTERNAL_SERVER_ERROR") {
            logger.error("Unexpected API error", { error: serializeError(error) });
          }
        }),
      ],
    });

    return async (c, next) => {
      const { matched, response } = await handler.handle(c.req.raw, { context: {} });
      if (matched) {
        return c.newResponse(response.body, response);
      }
      await next();
    };
  }
}

const logger = Logger.for(BackendApi);
