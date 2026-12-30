export type {{Plural}}ErrorCode = {{errorCodes}};

/** The domain's failure contract: a code, a message, structured issues. */
export class {{Plural}}Error extends Error {
  readonly code: {{Plural}}ErrorCode;
  readonly issues: ReadonlyArray<{
    path: string[];
    code: string;
    message: string;
  }>;

  constructor(
    code: {{Plural}}ErrorCode,
    message: string,
    issues: {{Plural}}Error["issues"] = [],
  ) {
    super(message);
    this.name = "{{Plural}}Error";
    this.code = code;
    this.issues = issues;
  }

  /** The wire shape: { error: { code, message, issues } } */
  toJSON() {
    return {
      error: { code: this.code, message: this.message, issues: this.issues },
    };
  }
}
