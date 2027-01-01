# Backend Feature Construction Playbook (Agent Guide)

This guide defines how to add a backend feature in this repository.
Treat domain names as placeholders (users, documents, items, comments, etc.). This guide is intentionally domain-agnostic.

## 1) Register A Feature In The Root API

[`graph.ts`](../packages/common/src/graph.ts) defines the shared Valiql graph. [`BackendGraph`](../packages/backend/src/features/graph/BackendGraph.ts) implements it, and `HttpServer` mounts the Valiql middleware under `/api`.

- Add nodes, root queries, and mutations to the shared graph as needed, then bind their resolvers in `BackendGraph`.
- Don't add a feature-specific Hono mount or browser client.

## 2) Canonical Backend Feature Shape

Use this folder shape under `packages/backend/src/features/{domain}`:

- `{Domain}Service.ts`: business logic and DB operations.
- `model/`: one or more Drizzle table files for the domain (`{entity}Table.ts` pattern). A single-table domain may keep one primary file such as `{domain}Table.ts`.
- `error/{domain}Errors.ts`: domain-specific errors.

Suggested folder shape example:

- `packages/backend/src/features/{domain}/{Domain}Service.ts`
- `packages/backend/src/features/{domain}/model/{entity}Table.ts`
- `packages/backend/src/features/{domain}/error/{domain}Errors.ts`

## 3) Responsibility Split (Important)

API layer (`BackendGraph`):

- Bind query, edge, and mutation resolvers to the feature service.
- Let Valiql validate inputs and outputs against the shared Valibot schemas.

Service layer (`{Domain}Service`):

- No HTTP concerns.
- No raw request parsing.
- Run business logic and data persistence.
- Return shared domain types or DTOs from service methods. Never return database rows or Drizzle entity types to callers.
- Define explicit row-to-domain or row-to-DTO mapping functions at the bottom of the service file.
- Throw domain errors for exceptional state.

Error mapping:

- Throw Valiql errors, such as `NotFoundError`, for expected API failures.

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

- Bind the feature service in the container and inject it into `BackendGraph` as needed.
- Ensure any dependencies used by services are also bound.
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

## 7) End Boundary: Expose Feature Through The Shared Graph

- Define platform-agnostic Valibot schemas for inputs and outputs under `packages/common/src/domain/`. Don't import backend or browser code.
- Reference those schemas from the nodes and mutations in [`graph.ts`](../packages/common/src/graph.ts).

### Browser usage

Use the shared Valiql `backendApi` client from [`apis.ts`](../packages/web/src/lib/apis.ts) for queries and mutations.

## Quick Agent Checklist

- Feature registered under matching keys in the shared graph and `BackendGraph`.
- Feature service bound in the container.
- `packages/backend/src/container.ts` checked and updated for any feature wiring changes.
- `BackendGraph` binds the resolvers to the service.
- Service class owns domain logic, persistence, and DTO mapping.
- Expected failures use Valiql errors.
- Migrations and one or more table mappings are added when persistence changes.
- Hook bindings are added when init/deinit behavior is needed.
- Exercise the mounted HTTP routes through the Valiql client.