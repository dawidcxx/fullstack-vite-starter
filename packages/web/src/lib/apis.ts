import { theApplicationNameGraph } from "@the_application_name/common";
import { createClient } from "valiql/client";

export const apiClient = createClient(theApplicationNameGraph, { baseUrl: "/api" });