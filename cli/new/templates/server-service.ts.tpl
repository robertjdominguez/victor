import { join } from "node:path";
import { create{{Plural}}Service, type {{Plural}}Service } from "@victor/{{name}}";
import {
  create{{Plural}}JsonStorage,
  create{{Plural}}MemoryStorage,
  create{{Plural}}PostgresStorage,
} from "@victor/storage";
import type { ComposeOptions } from "./options.ts";

/** Which store {{name}} speaks to, chosen once for every face. */
export function compose{{Plural}}Service(
  options: ComposeOptions = {},
): {{Plural}}Service {
  return create{{Plural}}Service({ storage: resolveStorage(options) });
}

function resolveStorage(options: ComposeOptions) {
  switch (options.store ?? "{{store}}") {
    case "memory":
      return create{{Plural}}MemoryStorage();
    case "postgres": {
      const dsn = options.databaseUrl ?? process.env.DB_URL;
      if (!dsn)
        throw new Error(
          "{{name}} is stored in postgres but there is no database URL: " +
            "pass databaseUrl or set DB_URL",
        );
      return create{{Plural}}PostgresStorage(dsn);
    }
    default:
      // A shared home gets a subdirectory: one domain's files are not
      // another's to list.
      return create{{Plural}}JsonStorage(
        join(options.dir ?? "data", "{{name}}"),
      );
  }
}
