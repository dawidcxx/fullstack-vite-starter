import { serializeError } from "serialize-error";
import { Logger } from "@/lib/Logger";
import type { EventBus, EventHandler, EventMessage, EventName } from "./EventBus";

type Subscription<Name extends EventName> = {
  handler: EventHandler<Name>;
  // Chain deliveries in order and let unsubscribe wait for queued work.
  pending: Promise<void>;
};

/** Delivers to active subscribers in this process only, without replay or retries. */
export class InMemoryEventBus implements EventBus {
  private readonly subscriptions: {
    [Name in EventName]?: Map<string, Subscription<Name>>;
  } = {};

  async publish<Name extends EventName>(name: Name, message: EventMessage<Name>): Promise<void> {
    const groups = this.subscriptions[name];
    if (!groups) return;

    for (const [consumerGroup, subscription] of groups) {
      const copy = structuredClone(message);
      subscription.pending = subscription.pending
        .then(() => subscription.handler(copy))
        .catch((error: unknown) => {
          logger.error("Event handler failed", {
            name,
            consumerGroup,
            error: serializeError(error),
          });
        });
    }
  }

  async subscribe<Name extends EventName>(
    name: Name,
    consumerGroup: string,
    handler: EventHandler<Name>,
  ): Promise<() => Promise<void>> {
    const groups: Map<string, Subscription<Name>> = (this.subscriptions[name] ??= new Map());
    if (groups.has(consumerGroup)) {
      throw new Error(`Consumer group "${consumerGroup}" already subscribes to "${name}"`);
    }

    const subscription: Subscription<Name> = { handler, pending: Promise.resolve() };
    groups.set(consumerGroup, subscription);

    return async () => {
      if (groups.get(consumerGroup) === subscription) groups.delete(consumerGroup);
      await subscription.pending;
    };
  }
}

const logger = Logger.for(InMemoryEventBus);