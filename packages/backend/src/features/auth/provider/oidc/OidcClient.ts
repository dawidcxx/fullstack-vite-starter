import { InjectionToken } from "@needle-di/core";
import type { Configuration } from "openid-client";

export const OidcClient = new InjectionToken<Configuration>("OidcClient");