import { type Container, defineProviders } from "@needle-di/core";
import { invariant } from "@the_application_name/common";
import * as oidc from "openid-client";
import { Config } from "@/shared/Config";
import { OidcApi } from "./provider/oidc/OidcApi";
import { OidcClient } from "./provider/oidc/OidcClient";
import { SessionMiddleware } from "./session/SessionMiddleware";
import { SessionStore } from "./session/SessionStore";
import { UserService } from "./users/UserService";

export const authProviders = defineProviders([
  {
    provide: OidcClient,
    async: true,
    async useFactory(container: Container) {
      const { issuer, clientId, clientSecret } = container.get(Config).oidc;
      invariant(issuer.length > 0, "OIDC_ISSUER_URL is required");
      invariant(clientId.length > 0, "OIDC_CLIENT_ID is required");
      invariant(clientSecret.length > 0, "OIDC_CLIENT_SECRET is required");

      const issuerUrl = new URL(issuer);
      const client = await oidc.discovery(issuerUrl, clientId, clientSecret, undefined, {
        execute: issuerUrl.protocol === "http:" ? [oidc.allowInsecureRequests] : [],
      });
      oidc.enableNonRepudiationChecks(client);
      return client;
    },
  },
  { provide: OidcApi, useClass: OidcApi },
  { provide: SessionMiddleware, useClass: SessionMiddleware },
  { provide: SessionStore, useClass: SessionStore },
  { provide: UserService, useClass: UserService },
]);