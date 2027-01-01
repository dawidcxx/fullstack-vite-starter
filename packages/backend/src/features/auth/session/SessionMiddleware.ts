import { inject, injectable } from "@needle-di/core";
import { HttpStatusCodes, type UserDetails } from "@the_application_name/common";
import { getCookie } from "hono/cookie";
import { createMiddleware } from "hono/factory";
import { SessionStore } from "./SessionStore";

export const sessionCookieName = "sessionId";

export type SessionEnv = { Variables: { sessionUser: UserDetails } };

@injectable()
export class SessionMiddleware {
  constructor(private readonly sessions = inject(SessionStore)) {}

  resolveSession = createMiddleware<SessionEnv>(async (c, next) => {
    c.header("Cache-Control", "private, no-store");
    const token = getCookie(c, sessionCookieName);
    const user = token ? await this.sessions.getSession(token) : null;
    if (!user) return c.json({ message: "Sign-in required" }, HttpStatusCodes.UNAUTHORIZED);

    c.set("sessionUser", user);
    await next();
  });
}
