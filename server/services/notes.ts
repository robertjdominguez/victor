import { createNotesService, type NotesService } from "@victor/notes";
import {
  createNotesJsonStorage,
  createNotesMemoryStorage,
  createNotesPostgresStorage,
} from "@victor/storage";
import type { ComposeOptions } from "./options.ts";

/**
 * The one shared choice about the notes domain: which storage it speaks
 * on. Every face (HTTP, MCP) composes through this, so a face stays a
 * pure mapping layer, and swapping the storage means changing this
 * function once, everywhere at once.
 */
export function composeNotesService(
  options: ComposeOptions = {},
): NotesService {
  const storage =
    options.store === "memory"
      ? createNotesMemoryStorage()
      : options.store === "postgres"
        ? createNotesPostgresStorage(
            options.databaseUrl ??
              process.env.NOTES_DATABASE_URL ??
              (() => {
                throw new Error(
                  "store is 'postgres' but there is no database URL: " +
                    "pass databaseUrl or set NOTES_DATABASE_URL",
                );
              })(),
          )
        : createNotesJsonStorage(options.dir ?? "notes");

  return createNotesService({ storage });
}
