import { randomBytes } from "node:crypto";
import { inject, injectable } from "@needle-di/core";
import type { UserDetails, Uuid } from "@the_application_name/common";
import { and, eq, gt } from "drizzle-orm";
import { DB, type DrizzleDb } from "@/shared/Db";
import { mapUserDetails } from "../users/UserService";
import { usersTable } from "../users/usersTable";
import { userSessionsTable } from "./userSessionsTable";

export const sessionSeconds = 8 * 60 * 60;

@injectable()
export class SessionStore {
  constructor(private readonly db: DrizzleDb = inject(DB)) {}

  async createSession(userId: Uuid): Promise<string> {
    const sessionId = randomBytes(32).toString("base64url");
    await this.db.insert(userSessionsTable).values({
      sessionId,
      userId,
      expiresAt: new Date(Date.now() + sessionSeconds * 1000),
    });
    return sessionId;
  }

  async getSession(sessionId: string): Promise<UserDetails | null> {
    const [session] = await this.db
      .select({ user: usersTable })
      .from(userSessionsTable)
      .innerJoin(usersTable, eq(userSessionsTable.userId, usersTable.id))
      .where(
        and(
          eq(userSessionsTable.sessionId, sessionId),
          gt(userSessionsTable.expiresAt, new Date()),
        ),
      );
    return session ? mapUserDetails(session.user) : null;
  }

  async revokeSession(sessionId: string): Promise<void> {
    await this.db.delete(userSessionsTable).where(eq(userSessionsTable.sessionId, sessionId));
  }
}