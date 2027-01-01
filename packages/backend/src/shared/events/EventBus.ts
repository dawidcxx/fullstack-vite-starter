import type { ApplicationEvents } from "./ApplicationEvents";

export interface EventBus {
  publish<Name extends EventName>(name: Name, message: EventMessage<Name>): Promise<void>;
  subscribe<Name extends EventName>(
    name: Name,
    consumerGroup: string,
    handler: EventHandler<Name>,
  ): Promise<() => Promise<void>>;
}

export const EventBus = Symbol("EventBus");

export type EventName = keyof ApplicationEvents;

export type EventMessage<Name extends EventName> = {
  key: string;
  payload: ApplicationEvents[Name];
};

export type EventHandler<Name extends EventName> = (
  message: EventMessage<Name>,
) => void | Promise<void>;