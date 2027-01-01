import { inject, injectable, injectAsync } from "@needle-di/core";
import { Email, HttpStatusCodes } from "@the_application_name/common";
import { Hono } from "hono";
import { deleteCookie, getCookie, setCookie } from "hono/cookie";
import * as oidc from "openid-client";
import { safeParse } from "valibot";
import { sessionCookieName } from "@/features/auth/session/SessionMiddleware";
import { sessionSeconds, SessionStore } from "@/features/auth/session/SessionStore";
import { UserService } from "@/features/auth/users/UserService";
import { Cache } from "@/shared/Cache";
import { Config } from "@/shared/Config";
import { OidcClient } from "./OidcClient";

@injectable()
export class OidcApi {
  constructor(
    private readonly config = inject(Config),
    private readonly cache: Cache = inject(Cache),
    private readonly users = inject(UserService),
    private readonly sessions = inject(SessionStore),
    private readonly getClient = injectAsync(OidcClient, { lazy: true }),
  ) {}

  build() {
    const api = new Hono();
    const callback = new URL("/api/auth/oidc/callback", this.config.appBaseUrl);
    const cookie = {
      httpOnly: true,
      sameSite: "Lax",
      secure: callback.protocol === "https:",
    } as const;
    const loginCookie = { ...cookie, path: "/api/auth/oidc" };
    const sessionCookie = { ...cookie, path: "/api" };

    api.use("*", async (c, next) => {
      c.header("Cache-Control", "no-store");
      c.header("Referrer-Policy", "no-referrer");
      if (c.req.method === "HEAD") return c.body(null, HttpStatusCodes.METHOD_NOT_ALLOWED);
      await next();
    });

    api.get("/login", async (c) => {
      const client = await this.getClient();
      const state = oidc.randomState();
      const nonce = oidc.randomNonce();
      const verifier = oidc.randomPKCECodeVerifier();
      const authorizationUrl = oidc.buildAuthorizationUrl(client, {
        scope: "openid email profile",
        redirect_uri: callback.href,
        state,
        nonce,
        code_challenge_method: "S256",
        code_challenge: await oidc.calculatePKCECodeChallenge(verifier),
      });

      const login: PendingLogin = { nonce, verifier };
      await this.cache.set(`oidc:login:${state}`, login, loginSeconds * 1000);
      setCookie(c, "loginId", state, { ...loginCookie, maxAge: loginSeconds });
      return c.redirect(authorizationUrl.href);
    });

    api.get("/callback", async (c) => {
      const state = getCookie(c, "loginId");
      if (!state || state !== c.req.query("state")) {
        return c.text("Invalid sign-in state", HttpStatusCodes.UNAUTHORIZED);
      }

      const key = `oidc:login:${state}`;
      const login = (await this.cache.get(key)) as PendingLogin | undefined;
      deleteCookie(c, "loginId", loginCookie);
      // Only the callback that removes the pending login can exchange the code.
      if (!login || !(await this.cache.delete(key))) {
        return c.text("Sign-in expired", HttpStatusCodes.UNAUTHORIZED);
      }

      const callbackWithQuery = new URL(callback);
      callbackWithQuery.search = new URL(c.req.url).search;
      let claims: oidc.IDToken | undefined;
      try {
        const tokens = await oidc.authorizationCodeGrant(
          await this.getClient(),
          callbackWithQuery,
          {
            expectedState: state,
            expectedNonce: login.nonce,
            pkceCodeVerifier: login.verifier,
          },
        );
        claims = tokens.claims();
      } catch {
        return c.text("Sign-in failed", HttpStatusCodes.UNAUTHORIZED);
      }

      const email = safeParse(Email, claims?.email);
      if (!claims?.iss || !claims.sub || claims.email_verified !== true || !email.success) {
        return c.text("A verified email is required to sign in", HttpStatusCodes.FORBIDDEN);
      }

      const name = typeof claims.name === "string" ? claims.name.trim() : "";
      const user = await this.users.upsertUser({
        issuer: claims.iss,
        subject: claims.sub,
        email: email.output,
        displayName: name || email.output,
      });
      const sessionId = await this.sessions.createSession(user.id);
      setCookie(c, sessionCookieName, sessionId, {
        ...sessionCookie,
        maxAge: sessionSeconds,
      });
      return c.redirect("/");
    });

    api.delete("/logout", async (c) => {
      const sessionId = getCookie(c, sessionCookieName);
      if (sessionId) await this.sessions.revokeSession(sessionId);
      deleteCookie(c, sessionCookieName, sessionCookie);
      return c.body(null, 204);
    });

    return api;
  }
}

const loginSeconds = 10 * 60;

type PendingLogin = {
  nonce: string;
  verifier: string;
};
