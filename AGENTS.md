# AGENTS.md

## Dev server

Expect Vite at `http://localhost:5173`. It proxies `/api` to the backend on `PORT` (default `8080`).

If the servers are down, ask the user to run `bun run dev` from the repo root. It starts the backend, Vite, and the `packages/common` watcher.

## Adding a feature

For a new feature, start with the [domain modeling playbook](docs/domain-modeling-playbook.md), then follow the [backend feature playbook](docs/backend-feature-playbook.md).

## Frontend routing

Add new SPA routes in [`packages/common/src/consts/pages.ts`](packages/common/src/consts/pages.ts). The same map drives Vite's dev routing and build inputs, and the backend's production routing. Map the base route and any subroutes, as `/design` and `/design/*` do for `design.html`.

## Frontend runtime config

Read `VITE_*` values synchronously with `configService.get("VITE_…")` in [`packages/web/src/lib/config.ts`](packages/web/src/lib/config.ts). Dev and production both inject these values into the HTML at serve time. Keep secrets out of `VITE_*`.
