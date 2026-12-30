import { z } from "zod";
import {
  type CreateInput,
  type UpdateInput,
  {{entity}}Schema,
  type {{entity}},
} from "./schema.ts";

/**
 * The domain's failure contract. This is what adapters translate into
 * their wire format, and what agents can rely on: a machine reads a
 * failure it can reason about (a code, a message, structured issues) —
 * not prose it must interpret.
 */
export type {{entity_plural}}ErrorCode = {{errorCodesBlock}};

export class {{entity_plural}}Error extends Error {
  readonly code: {{entity_plural}}ErrorCode;
  readonly issues: ReadonlyArray<{
    path: string[];
    code: string;
    message: string;
  }>;

  constructor(
    code: {{entity_plural}}ErrorCode,
    message: string,
    issues: {{entity_plural}}Error["issues"] = [],
  ) {
    super(message);
    this.name = "{{entity_plural}}Error";
    this.code = code;
    this.issues = issues;
  }

  toJSON() {
    return {
      error: {
        name: this.name,
        code: this.code,
        message: this.message,
        issues: this.issues,
      },
    };
  }
}
