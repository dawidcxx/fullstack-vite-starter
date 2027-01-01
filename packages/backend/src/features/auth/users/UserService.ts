import { inject, injectable } from "@needle-di/core";
import {
  assertNotNull,
  emailFromString,
  generateId,
  type UserDetails,
} from "@the_application_name/common";
import { sql } from "drizzle-orm";
import { DB, type DrizzleDb } from "@/shared/Db";
import { EventBus } from "@/shared/events/EventBus";
import { type DbUser, usersTable } from "./usersTable";

@injectable()
export class UserService {
  constructor(
    private readonly db: DrizzleDb = inject(DB),
    private readonly events: EventBus = inject(EventBus),
  ) {}

  async upsertUser({
    issuer,
    subject,
    email,
    displayName,
  }: {
    issuer: string;
    subject: string;
    email: string;
    displayName: string;
  }): Promise<UserDetails> {
    const newUserId = generateId();
    const userEmail = emailFromString(email);
    const [row] = await this.db
      .insert(usersTable)
      .values({ id: newUserId, issuer, subject, email: userEmail, displayName })
      .onConflictDoUpdate({
        target: [usersTable.issuer, usersTable.subject],
        set: { email: userEmail, displayName, updatedAt: sql`now()` },
      })
      .returning();

    assertNotNull(row);
    const user = mapUserDetails(row);
    // On conflict, the existing user's ID is returned instead.
    const isFirstSignIn = user.id === newUserId;
    await this.events.publish("userSignIn", {
      key: user.id,
      payload: { user, identity: { issuer, subject }, isFirstSignIn },
    });
    return user;
  }
}

export function mapUserDetails(row: DbUser): UserDetails {
  return {
    id: row.id,
    email: row.email,
    displayName: row.displayName,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
    roles: row.roles,
  };
}