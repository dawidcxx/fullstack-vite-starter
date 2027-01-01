import type { UserDetails } from "@the_application_name/common";

export type ApplicationEvents = {
  userSignIn: {
    user: UserDetails;
    identity: { issuer: string; subject: string };
    isFirstSignIn: boolean;
  };
};