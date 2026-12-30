# Fullstack Vite Template

Opinionated template on how to start a Vite + Bun backend project. Optimized for resource efficiency and security. 
No nextjs vendor lock-in needed

## How to use

Click **Use this template** on GitHub, then clone your new repo. Use latest bun or setup direnv with nix

```sh
bun run init.js
cp .env.example .env
bun run deps:up
bun install
bun run dev
```

`deps:up` starts Postgres with Docker Compose. Open <http://localhost:5173>. `PORT` in the root `.env` sets the backend port and the Vite API proxy target (default `8080`). Exported variables take precedence over `.env`.

## Project layout

- `packages/web` — Vite frontend with React and Tailwind CSS
- `packages/backend` — Bun/Hono API, Drizzle, and Postgres migrations
- `packages/common` — shared types, oRPC contracts, and Valibot schemas
