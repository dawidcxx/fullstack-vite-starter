# Fullstack Vite Template

Opinionated template on how to start a Vite + Bun backend project. Optimized for resource efficiency and security.

## Features

- Full-stack with full BE/FE separation
- Excellent security
- Sub-100MB production Docker image
- Small package count
- Workspaces without third-party tool bloat
- "Multi Page Single Page" Frontend architecture, save on server resources without compromising on page load time
- Synchronous runtime config for `VITE_*` variables, no frontend rebuild required

## How to use

### Init

- This is a template repository. Clone it using the "Use this Template" button on GitHub and pull it locally.
- Rename the repo with the included init script `bun run init.js`.
- Afterwards, you can delete the script `rm init.js`.
- Use Bun 1.5 or newer. `nix develop` provides the pinned version; [direnv](https://github.com/direnv/direnv) can load the shell automatically.

### Development

- Copy `.env.example` to `.env` at the repository root. `PORT` sets both the backend listener and Vite's API proxy target (default `8080`). Only `VITE_*` values are exposed to the browser.
- The dev scripts load `.env` before starting either server. For duplicate keys, exported variables win over `.env`, and those values win over Vite's mode-specific files.
- Run background services: `bun run deps:up` (requires Docker Compose)
- Install dependencies: `bun install`
- Run in development mode: `bun run dev`

### Deployment

- Production images are published from `main` at `ghcr.io/$username/$repo_name:latest`.
- By default the following env variables take effect:
  - `PORT` - the http port to bind to, defaults to `8080`
  - `DATABASE_URL` - a running postgres instance
  - `CORS_ORIGINS` (optional) - use if your app serves as a API for other webapps
  - `VITE_*` (optional) - public frontend config injected into the HTML prelude at runtime

## Key commands

Run these commands from the repository root:

| Command             | What it does                                                                           |
| ------------------- | -------------------------------------------------------------------------------------- |
| `bun install`       | Install workspace dependencies                                                         |
| `bun run deps:up`   | Start local services with Docker Compose                                               |
| `bun run deps:down` | Stop and remove local service containers, keeping database volumes                     |
| `bun run dev`       | Start the backend, frontend, and shared-package watcher                                |
| `bun run build`     | Build the shared package, frontend, and backend in order                               |
| `bun run start`     | Run the built app in production mode without loading `.env`; set `DATABASE_URL` in the environment |
| `bun run test`      | Run all workspace tests, including the frontend suite                                  |
| `bun run typecheck` | Type-check all workspaces                                                              |
| `bun lint`          | Run the built-in linter                                                                |
| `bun fmt`           | Format the repository and sort imports                                                 |
| `bun fmt --check`   | Check formatting and import order without editing files                                |

The formatter sorts imports in ascending order and keeps side-effect imports in place. CI checks the same import order with the formatter.

Generate the OpenAPI spec from the shared contract without running the backend:

```sh
bun --cwd packages/common run --silent openapi > openapi.json
```

## Project Structure

This template uses a monorepo setup with bun workspaces:

- `packages/backend/`: Bun + Hono.js API server with Drizzle ORM, migrations, and example todos feature
- `packages/common/`: Shared TypeScript utilities, DTOs, and Valibot schemas for API contracts
- `packages/web/`: Vite SPA with React, TailwindCSS, and SWR for data fetching

## Runtime config

Any `VITE_*` environment variable is available synchronously in the browser through `configService`:

```ts
import { configService } from "@/lib/config";

const apiUrl = configService.get("VITE_API_URL");
```

In development, `fullViteGluePlugin` injects the values into HTML while Vite serves it. In production, `registerFrontend` injects them into built HTML. Changing a `VITE_*` value only requires restarting the server, not rebuilding the frontend.

Never use a `VITE_` prefix for secrets: every `VITE_*` value is sent to the browser.
