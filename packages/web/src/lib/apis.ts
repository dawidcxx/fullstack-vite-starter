import { createORPCClient } from "@orpc/client";
import type { RouterContractClient } from "@orpc/contract";
import { RequestValidationLinkPlugin, ResponseValidationLinkPlugin } from "@orpc/contract/plugins";
import type { JsonifiedClient } from "@orpc/openapi";
import { OpenAPILink } from "@orpc/openapi/fetch";
import { backendApiContract } from "@the_application_name/common";

export const backendApi: JsonifiedClient<RouterContractClient<typeof backendApiContract>> =
  createORPCClient(
    new OpenAPILink(backendApiContract, {
      url: "/api",
      plugins: import.meta.env.DEV
        ? [
            new RequestValidationLinkPlugin(backendApiContract),
            new ResponseValidationLinkPlugin(backendApiContract),
          ]
        : [],
    }),
  );