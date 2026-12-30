import { OpenAPIGenerator } from "@orpc/openapi";
import { ValibotToJsonSchemaConverter } from "@orpc/valibot";
import { backendApiContract } from "../src/api/backendApiContract";

const generator = new OpenAPIGenerator({ converters: [new ValibotToJsonSchemaConverter()] });
const spec = await generator.generate(backendApiContract, {
  base: {
    info: { title: "Backend API", version: "1.0.0" },
    servers: [{ url: "/api" }],
  },
});

console.log(JSON.stringify(spec, null, 2));