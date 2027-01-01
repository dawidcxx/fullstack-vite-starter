import { afterAll } from "bun:test";
import { PGlite } from "@electric-sql/pglite";
import { PGLiteSocketServer } from "@electric-sql/pglite-socket";
import { pgcrypto } from "@electric-sql/pglite/contrib/pgcrypto";
import {
  emailFromString,
  generateId,
  theApplicationNameGraph,
  type UserDetails,
} from "@the_application_name/common";
import postgres from "postgres";
import { createClient } from "valiql/client";
import { createContainer } from "@/container";
import { sessionCookieName } from "@/features/auth/session/SessionMiddleware";
import { SessionStore } from "@/features/auth/session/SessionStore";
import { usersTable } from "@/features/auth/users/usersTable";
import { Config } from "@/shared/Config";
import { DB, DB_SQL, type DrizzleDb, type Sql } from "@/shared/Db";
import { HttpServer } from "@/shared/HttpServer";
import { Migrator } from "@/shared/migrations/Migrator";
import { OnDeinit } from "@/shared/OnDeinit";
import { OnInit } from "@/shared/OnInit";

let context: ReturnType<typeof startIntegrationTestContext> | undefined;

export async function getIntegrationTestContext() {
  const { clients } = await (context ??= startIntegrationTestContext());
  return { clients };
}

// Bun preloads this module so teardown runs after the suite, not after an individual test file.
afterAll(async () => {
  const started = await context?.catch(() => undefined);
  await started?.dispose();
});

async function startIntegrationTestContext() {
  const db = await PGlite.create({ extensions: { pgcrypto } });
  const dbServer = new PGLiteSocketServer({ db, port: 0 });
  const container = createContainer();
  let sql: Sql | undefined;

  async function dispose() {
    try {
      const hooks = container.get<OnDeinit>(OnDeinit, { multi: true });
      await Promise.all(hooks.map((hook) => hook.deinit()));
    } finally {
      await sql?.end();
      await dbServer.stop();
      await db.close();
    }
  }

  try {
    await dbServer.start();
    const connection = postgres(`postgres://${dbServer.getServerConn()}/postgres`, {
      max: 1,
      onnotice: () => {},
    });
    sql = connection;
    container.bind({ provide: DB_SQL, useValue: connection });
    container.bind({
      provide: Config,
      useValue: new Config({ httpHost: "127.0.0.1", httpPort: "0" }),
    });
    await container.get(Migrator).up();
    const hooks = container.get<OnInit>(OnInit, { multi: true, optional: true }) ?? [];
    await Promise.all(hooks.map((hook) => hook.init()));
    const port = await container.get(HttpServer).init();
    const baseUrl = `http://127.0.0.1:${port}/api`;
    const database = container.get<DrizzleDb>(DB);
    const sessions = container.get(SessionStore);

    async function createSignedInClient(
      displayName: string,
      roles: UserDetails["roles"] = ["ROLE_USER"],
    ) {
      const id = generateId();
      await database.insert(usersTable).values({
        id,
        issuer: "https://identity.example",
        subject: id,
        email: emailFromString(`${id}@example.com`),
        displayName,
        roles,
      });
      const sessionId = await sessions.createSession(id);
      return createClient(theApplicationNameGraph, {
        baseUrl,
        headers: { Cookie: `${sessionCookieName}=${sessionId}` },
      });
    }

    return {
      clients: {
        unauthenticated: createClient(theApplicationNameGraph, { baseUrl }),
        byRole: {
          admin: await createSignedInClient("Admin", ["ROLE_USER", "ROLE_ADMIN"]),
          user: await createSignedInClient("User"),
        },
      },
      dispose,
    };
  } catch (error) {
    await dispose();
    throw error;
  }
}