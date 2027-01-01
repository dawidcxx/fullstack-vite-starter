import { Container } from "@needle-di/core";
import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import { authProviders } from "./features/auth/authProviders";
import { BackendGraph } from "./features/graph/BackendGraph";
import { todosProviders } from "./features/todos/todosProviders";
import { Cache } from "./shared/Cache";
import { Config } from "./shared/Config";
import { DB, DB_SQL, type Sql } from "./shared/Db";
import { EventBus } from "./shared/events/EventBus";
import { InMemoryEventBus } from "./shared/events/InMemoryEventBus";
import { HttpServer } from "./shared/HttpServer";
import { InMemoryCache } from "./shared/InMemoryCache";
import { Migrator } from "./shared/migrations/Migrator";
import { OnDeinit } from "./shared/OnDeinit";

export function createContainer(): Container {
  const container = new Container();

  // Shared
  container.bind(Config);
  container.bind(Migrator);
  container.bind({
    provide: Cache,
    useFactory(container): Cache {
      return new InMemoryCache(container.get(Config).ttlCacheSize);
    },
  });
  container.bind({
    provide: EventBus,
    useFactory(): EventBus {
      return new InMemoryEventBus();
    },
  });
  container.bind({
    provide: DB_SQL,
    useFactory() {
      return postgres(process.env.DATABASE_URL!, { onnotice: () => {} });
    },
  });
  container.bind({
    provide: DB,
    useFactory(container) {
      return drizzle(container.get(DB_SQL) as Sql);
    },
  });
  container.bind(HttpServer);

  container.bindAll(authProviders, todosProviders);
  container.bind(BackendGraph);

  // De-initables
  container.bind({
    multi: true,
    provide: OnDeinit,
    useExisting: HttpServer,
  });

  return container;
}