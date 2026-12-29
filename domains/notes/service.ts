import { z } from "zod";
import {
  type CreateInput,
  Note,
  NoteSchema,
  type UpdateInput,
} from "./schema.ts";
import { createNote } from "./note.ts";
import { NoteStorage } from "./storage.ts";

/**
 * The service: the domain's public API. It sits in the inner layer —
 * it knows the entity and the port, nothing more; the composition root
 * (the server) constructs it, choosing which storage to hang on it.
 *
 * It owns the rules that only the domain can own:
 *
 *  - business rules the entity and schema cannot express (an update
 *    must change something; updatedAt may never precede createdAt),
 *    spoken in the domain's error contract, not as a parse failure;
 *  - the boundary: every value crossing in or out has already been
 *    checked by the contract (entity on birth, schema on the way out).
 *
 * The clock is a seam like any other choice: injected for tests and
 * deterministic setups, sane by default.
 */

export type NotesErrorCode = "NOT_FOUND" | "VALIDATION_FAILED";

/**
 * The domain's failure contract. This is what adapters translate into
 * their wire format, and what agents can rely on: a machine reads a
 * failure it can reason about (a code, a message, structured issues),
 * not prose it must interpret.
 */
export class NotesError extends Error {
  readonly code: NotesErrorCode;
  readonly issues: ReadonlyArray<{
    path: string[];
    code: string;
    message: string;
  }>;

  constructor(
    code: NotesErrorCode,
    message: string,
    issues: NotesError["issues"] = [],
  ) {
    super(message);
    this.name = "NotesError";
    this.code = code;
    this.issues = issues;
  }

  static notFound(id: string): NotesError {
    return new NotesError("NOT_FOUND", `Note ${id} not found`);
  }

  /** The documented wire shape: { error: { code, message, issues } } */
  toJSON() {
    return {
      error: { code: this.code, message: this.message, issues: this.issues },
    };
  }
}

/** A translation from a technical failure to the domain's contract. */
function asDomainValidation(cause: z.ZodError): NotesError {
  const issues = cause.issues.map((issue) => ({
    path: issue.path.map(String),
    code: issue.code,
    message: issue.message,
  }));
  const first = issues[0];
  return new NotesError(
    "VALIDATION_FAILED",
    first ? `invalid note: ${first.message}` : "invalid note",
    issues,
  );
}

/** The operations' inputs are the domain's contract (see schema.ts): the
 *  service speaks in types the domain derives, not in its own. */

export interface NotesServiceOptions {
  storage: NoteStorage;
  /** the clock; default: the wall clock */
  clock?: () => Date;
  /** the id generator's product; default: crypto.randomUUID() */
  id?: () => string;
}

export interface NotesService {
  create(input: CreateInput): Promise<Note>;
  get(id: string): Promise<Note>;
  list(): Promise<Note[]>;
  /**
   * Search is a domain operation like list: the service asks the
   * port, the port answers in notes. The only rule the service
   * owns here is the input's shape — an empty query is not a
   * search, it is the absence of one, and it is spoken as a
   * validation failure rather than a silent empty result.
   */
  search(query: string): Promise<Note[]>;
  update(id: string, changes: UpdateInput): Promise<Note>;
  delete(id: string): Promise<void>;
}

export function createNotesService(options: NotesServiceOptions): NotesService {
  const storage = options.storage;
  const clock = options.clock ?? (() => new Date());
  const makeId = options.id ?? (() => crypto.randomUUID());

  const load = async (id: string): Promise<Note> => {
    const note = await storage.get(id);
    if (!note) throw NotesError.notFound(id);
    return note;
  };

  return {
    async create(input) {
      let note: Note;
      try {
        note = createNote(input.title, input.body ?? "", {
          at: clock(),
          id: makeId(),
        });
      } catch (cause) {
        if (cause instanceof z.ZodError) throw asDomainValidation(cause);
        throw cause;
      }
      await storage.save(note);
      return note;
    },

    get: (id) => load(id),

    list: () => storage.list(),

    search: (query) => {
      if (typeof query !== "string" || query.trim() === "") {
        throw new NotesError(
          "VALIDATION_FAILED",
          "a search needs a non-empty query",
        );
      }
      return storage.search(query);
    },

    async update(id, changes) {
      const current = await load(id);

      const applied = Object.fromEntries(
        Object.entries(changes).filter(([, value]) => value !== undefined),
      );
      if (Object.keys(applied).length === 0) {
        throw new NotesError(
          "VALIDATION_FAILED",
          "an update must change at least one of title or body",
        );
      }

      // Cross-field invariant: only the service can know and own it,
      // and only the service can refuse it with a domain error.
      const updatedAt = clock().toISOString();
      if (new Date(updatedAt) < new Date(current.createdAt)) {
        throw new NotesError(
          "VALIDATION_FAILED",
          "updatedAt would precede createdAt",
        );
      }

      let updated: Note;
      try {
        updated = NoteSchema.parse({ ...current, ...applied, updatedAt });
      } catch (cause) {
        if (cause instanceof z.ZodError) throw asDomainValidation(cause);
        throw cause;
      }
      await storage.save(updated);
      return updated;
    },

    async delete(id) {
      const existed = await storage.delete(id);
      if (!existed) throw NotesError.notFound(id);
    },
  };
}
