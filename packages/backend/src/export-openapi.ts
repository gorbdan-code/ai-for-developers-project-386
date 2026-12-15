import { writeFileSync } from "node:fs";
import { api, openApiConfig } from "./app.ts";

const outputUrl = new URL("../openapi.json", import.meta.url);
const document = api.getOpenAPI31Document(openApiConfig);

writeFileSync(outputUrl, `${JSON.stringify(document, null, 2)}\n`);

console.log(`Wrote ${outputUrl.pathname}`);
