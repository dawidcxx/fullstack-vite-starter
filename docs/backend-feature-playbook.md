# Backend Feature Construction Playbook (Agent Guide)

This guide defines how to add a backend feature in this repository.
Treat domain names as placeholders (users, documents, items, comments, etc.). This guide is intentionally domain-agnostic.

## 1) Register A Feature In The Root API

[`backendApiContract`](../packages/common/src/api/backendApiContract.ts) composes the feature contracts. [`BackendApi`](../packages/backend/src/shared/BackendApi.ts) implements that root by composing the feature routers. `HttpServer` mounts the API sub-app under `/api` with Hono's `mount` middleware, which strips the mount prefix before dispatching to oRPC.

- Add the feature contract to `backendApiContract`, then inject `{Feature}Api` into `BackendApi` and add its router under the same key.
- Define paths relative to `/api` in the shared contract (for example `/users`, `/documents/{id}`). The composition key namespaces client calls; explicit OpenAPI paths determine the HTTP URLs.
- Don't add a feature-specific Hono mount, browser client, or spec generator.

## 2) Canonical Backend Feature Shape

Use this folder shape under `packages/backend/src/features/{domain}`:

- `{Domain}Api.ts`: binds the feature's oRPC contract to the service.
- `{Domain}Service.ts`: business logic and DB operations.
- `model/`: one or more Drizzle table files for the domain (`{entity}Table.ts` pattern). A single-table domain may keep one primary file such as `{domain}Table.ts`.
- `error/{domain}Errors.ts`: domain-specific errors.

Suggested folder shape example:

- `packages/backend/src/features/{domain}/{Domain}Api.ts`
- `packages/backend/src/features/{domain}/{Domain}Service.ts`
- `packages/backend/src/features/{domain}/model/{entity}Table.ts`
- `packages/backend/src/features/{domain}/error/{domain}Errors.ts`

## 3) Responsibility Split (Important)

API layer (`{Domain}Api`):

- Implement the contract with `implement(contract)`, bind procedures with `.handler(...)`, and assemble them with `.router(...)`.
- Let oRPC validate inputs and outputs against the shared Valibot schemas. Pass through service DTOs and assemble response envelopes as required by the contract.
- Return the feature router from `build()`. See [`TodosApi.ts`](../packages/backend/src/features/todos/TodosApi.ts). The root `BackendApi` owns the Hono adapter and `OpenAPIHandler`.

Service layer (`{Domain}Service`):

- No HTTP concerns.
- No raw request parsing.
- Run business logic and data persistence.
- Map results to shared DTOs before returning them to the API.
- Throw domain errors for exceptional state.

Error mapping:

- Declare expected API errors in the procedure's `.errors(...)` map and translate known service errors in the binding with the typed `errors` helpers (for example, `errors.NOT_FOUND(...)`).
- Don't rely on the Hono fallback error handler to translate service errors inside oRPC procedures.

## 4) Database + Migration Pattern

When a feature needs storage:

- Add one or more table mappings in `model/` for all domain entities/pivots that belong to that feature.
- Add SQL migration file in `packages/backend/src/shared/migrations/sql/`.
- Register migration in `packages/backend/src/shared/migrations/migrations.ts`.

Startup behavior:

- Runtime bootstrap calls migrator before server start (`packages/backend/src/main.ts`).
- If migrations fail, process exits.

## 5) DI Registration Pattern

Container wiring lives in `packages/backend/src/container.ts`.

Agent rule:

- Always check and update `packages/backend/src/container.ts` when adding or changing a backend feature so API classes, lifecycle hooks, and supporting dependencies stay registered.

For each new feature:

- Bind `{Feature}Api` in the container.
- Ensure any dependencies used by service/API classes are also bound.
- Keep shared infrastructure bindings in the shared section (config, DB, cache, migrator, server).

## 6) Lifecycle Hooks: OnInit And OnDeinit

Hook contracts:

- `packages/backend/src/shared/OnInit.ts`
- `packages/backend/src/shared/OnDeinit.ts`

Binding style:

- Multi-bind hook implementations via `provide: OnInit` or `provide: OnDeinit` with `multi: true` in container.

Execution points today:

- `OnDeinit` is executed in runtime shutdown flow (`packages/backend/src/main.ts`) on signals.
- `OnInit` exists as a contract and is executed in integration test bootstrap (`packages/backend/src/test/utils/integrationTestContext.ts`).

Practical guidance:

- Add `OnInit` when a feature needs explicit warm-up/bootstrapping.
- Add `OnDeinit` when a feature owns resources that must close cleanly.
- If runtime startup should execute `OnInit` globally, wire it explicitly in `main.ts` similarly to `OnDeinit` retrieval.

## 7) End Boundary: Expose Feature Through Shared API Contract

Use [`todosContract.ts`](../packages/common/src/api/todosContract.ts) as the reference.

For a new domain contract:

- Create `packages/common/src/api/{domain}Contract.ts`.
- Define platform-agnostic Valibot schemas for inputs and outputs. Reuse domain fields where they match the wire format; don't import backend or browser code.
- Build procedures with `oc` and declare the HTTP method, path, and any non-default success status with `.meta(openapi(...))`.
- To keep path params and request bodies separate, use `inputStructure: "detailed"` and wrap the input schema in `object({ params: ... })` or `object({ body: ... })` as appropriate.
- Declare an `.output(...)` schema for each procedure and export inferred types where callers need them.
- Re-export from `packages/common/src/api/index.ts`.

Contract shape example:

```ts
export const todosContract = {
  list: oc.meta(openapi({ method: "GET", path: "/todos" })).output(TodoListResponse),
};
```

### OpenAPI generation

[`generate-openapi.ts`](../packages/common/scripts/generate-openapi.ts) takes the root contract, so new features are included automatically. Generate the spec from `common` without starting the backend:

```sh
bun --cwd packages/common run --silent openapi > openapi.json
```

### Browser usage

Use the shared `backendApi` client from [`apis.ts`](../packages/web/src/lib/apis.ts), for example `backendApi.todos.list()`. The browser runs request and response validation only in development; the backend still validates both against the shared Valibot schemas in every environment.

## Quick Agent Checklist

- Feature registered under matching keys in `backendApiContract` and `BackendApi`.
- Feature API class bound in container.
- `packages/backend/src/container.ts` checked and updated for any feature wiring changes.
- API class implements the contract and returns a feature router.
- Service class owns domain logic, persistence, and DTO mapping.
- Expected service errors map to declared API errors.
- Migrations and one or more table mappings are added when persistence changes.
- Hook bindings are added when init/deinit behavior is needed.
- Shared `{domain}Contract.ts` is exported from the common API index and included in OpenAPI generation.
- Verify the generated spec and exercise the mounted HTTP routes.
