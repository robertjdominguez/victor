import { describe, expect, test } from "bun:test";
import { resolveRules, rulesFromLlm, rulesFromText } from "./rules";

describe("rulesFromText", () => {
  test("maps a required-nonempty sentence to a rule", () => {
    const rule = rulesFromText("title must be non-empty after trim");
    expect(rule?.kind).toBe("required-nonempty");
    expect(rule?.fields).toContain("title");
    expect(rule?.message).toBe("title must be non-empty after trim");
  });

  test("maps a cross-field-order sentence to a rule", () => {
    const rule = rulesFromText("updatedAt must be on or after createdAt");
    expect(rule?.kind).toBe("cross-field-order");
    expect(rule?.fields).toContain("createdAt");
    expect(rule?.fields).toContain("updatedAt");
  });

  test("maps an enum-membership sentence to a rule", () => {
    const rule = rulesFromText("status must be one of open or closed");
    expect(rule?.kind).toBe("enum-membership");
    expect(rule?.fields).toContain("status");
  });

  test("maps an immutable sentence to a rule", () => {
    const rule = rulesFromText("createdAt never changes after creation");
    expect(rule?.kind).toBe("immutable");
    expect(rule?.fields).toContain("createdAt");
  });

  test("a sentence matching no known kind returns undefined", () => {
    const rule = rulesFromText("it smells like a dog");
    expect(rule).toBeUndefined();
  });
});

describe("rules about known fields", () => {
  const known = ["startsAt", "endsAt", "project"];

  test("before and after both put the earlier field first", () => {
    for (const s of ["endsAt must be after startsAt", "startsAt before endsAt"])
      expect(rulesFromText(s, known)).toMatchObject({
        kind: "cross-field-order",
        fields: ["startsAt", "endsAt"],
      });
  });

  test("a spec's sentences become rules; an unclear one is refused", () => {
    const fields = known.map((name) => ({ name }));
    expect(
      resolveRules({ fields, rules: ["project must be unique"] }),
    ).toMatchObject({ rules: [{ kind: "unique", fields: ["project"] }] });
    expect(() => resolveRules({ fields, rules: ["be nice"] })).toThrow();
  });
});

describe("rulesFromLlm", () => {
  test("passes the prompt and parses the response", async () => {
    const resp = {
      kind: "cross-field-order",
      fields: ["createdAt", "updatedAt"],
      message: "updatedAt must be on or after createdAt",
    };
    let got;
    const fakeLlm = async (p: string) => {
      got = p;
      return resp;
    };
    const rule = await rulesFromLlm(
      "updatedAt must be on or after createdAt",
      fakeLlm,
    );
    expect(got).toContain("cross-field-order");
    expect(rule.kind).toBe("cross-field-order");
    expect(rule.fields).toContain("createdAt");
  });

  test("a JSON-string response is parsed", async () => {
    const resp = {
      kind: "required-nonempty",
      fields: ["title"],
      message: "title must be non-empty after trim",
    };
    const fakeLlm = async () => JSON.stringify(resp);
    const rule = await rulesFromLlm("title must be non-empty", fakeLlm);
    expect(rule.kind).toBe("required-nonempty");
    expect(rule.fields).toEqual(["title"]);
  });
});
