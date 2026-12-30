// `cli/new/rules.ts`
//
// One seam: a sentence of plain English → a `RuleSpec`. Two paths —
// deterministic (`rulesFromText`, the offline path) and LLM-backed
// (`rulesFromLlm`, the optional accelerator). Both return a spec the
// renderer can turn into code.
//
// The deterministic path is the source of truth for what is "in the
// pattern"; the LLM path is only allowed to pick one of the six
// documented kinds and to name the fields.

import type { RuleKind, RuleSpec } from "./spec";

export interface RuleDraft {
  kind: RuleKind;
  fields: string[];
  message: string;
}

const KIND_PATTERNS: Array<{
  kind: RuleKind;
  // A small, honest matcher: not a parser of English, a map of the
  // six kinds to the words we expect to see in the sentence.
  match: (sent: string) => boolean;
  // Fields the rule must be about (in order).
  fields: (sent: string) => string[];
}> = [
  {
    kind: "required-nonempty",
    match: (s) => /non-?empty|not\s+empty|must\s+be\s+(present|filled)/.test(s),
    fields: (s) => pickFields(s, ["title", "body"]),
  },
  {
    kind: "cross-field-order",
    match: (s) =>
      /(before|after|on or after|>=|≤|on or before)/.test(s) &&
      /(date|time|createdAt|updatedAt|expires)/.test(s),
    fields: (s) => pickFields(s, ["createdAt", "updatedAt"]),
  },
  {
    kind: "enum-membership",
    match: (s) => /(status|state|state is|one of|in the list)/.test(s),
    fields: (s) => pickFields(s, ["status", "state"]),
  },
  {
    kind: "partial-nonempty",
    match: (s) => /(at\s+least\s+one|one\s+or\s+more|partial)/.test(s),
    fields: (s) => pickFields(s),
  },
  {
    kind: "unique",
    match: (s) => /(unique|only\s+one|one\s+per)/.test(s),
    fields: (s) => pickFields(s),
  },
  {
    kind: "immutable",
    match: (s) =>
      /(immutable|never\s+changes|not\s+updatable|read-?only)/.test(s),
    fields: (s) => pickFields(s, ["createdAt", "id"]),
  },
];

function pickFields(sent: string, known?: string[], max = 2): string[] {
  const lower = sent.toLowerCase();
  const base: string[] = [];
  for (const word of lower.replace(/[^a-z0-9\s]/g, " ").split(/\s+/)) {
    if (word.length > 2 && /^[a-z]/.test(word)) base.push(word);
  }
  const out: string[] = [];
  for (const k of known ?? []) {
    if (lower.includes(k.toLowerCase())) out.push(k);
  }
  if (out.length < max && known)
    for (const n of base)
      if (!known.some((k) => k.toLowerCase() === n)) out.push(n);
  if (out.length < 1 && base.length)
    for (const n of base) {
      if (!known || !known.some((k) => k.toLowerCase() === n)) out.push(n);
      if (out.length >= max) break;
    }
  if (out.length === 0 && known && known.length) out.push(known[0]);
  return out.slice(0, Math.max(max, 1));
}

/**
 * The deterministic translator. One sentence in, one `RuleSpec` out.
 * The spec is *valid* (every field named) so the renderer can
 * continue; if the sentence matches no known kind, we say so, and we
 * do not invent a rule.
 * We try every kind and accept the *most specific* match.
 */
export function rulesFromText(
  sent: string,
  known?: string[],
): RuleSpec | undefined {
  const norm = sent.trim();
  if (!norm) return undefined;
  if (known) return ruleAboutKnownFields(norm, known);
  const matches: RuleSpec[] = [];
  for (const { kind, match, fields } of KIND_PATTERNS) {
    if (!match(norm)) continue;
    const fieldNames = fields(norm);
    if (fieldNames.length === 0) continue;
    matches.push({ kind, fields: fieldNames, message: norm });
  }
  if (matches.length === 0) return undefined;
  // Prefer the most specific kind: immutable, unique, enum-membership,
  // required-nonempty, partial-nonempty, cross-field-order.
  const rank: Record<string, number> = {
    immutable: 0,
    unique: 1,
    "enum-membership": 2,
    "required-nonempty": 3,
    "partial-nonempty": 4,
    "cross-field-order": 5,
  };
  matches.sort((a, b) => rank[a.kind] - rank[b.kind]);
  return matches[0];
}

/**
 * With the entity's fields in hand there is nothing to guess: a rule is
 * about the fields its sentence names, in the order the kind needs.
 */
function ruleAboutKnownFields(
  sent: string,
  known: string[],
): RuleSpec | undefined {
  const at = (name: string) => sent.search(new RegExp(`\\b${name}\\b`, "i"));
  const named = known
    .filter((name) => at(name) >= 0)
    .sort((a, b) => at(a) - at(b));

  if (named.length === 2 && /\b(before|after)\b|>=|<=|≤|≥/.test(sent)) {
    const laterFirst = /\bafter\b|>=|≥/.test(sent);
    return {
      kind: "cross-field-order",
      fields: laterFirst ? named.reverse() : named,
      message: sent,
    };
  }
  const rule = rulesFromText(sent);
  if (!rule || rule.kind === "cross-field-order") return undefined;
  // "change at least one field" is about the update, not a named field.
  const fields =
    named.length === 0 && rule.kind === "partial-nonempty" ? known : named;
  return fields.length > 0 ? { ...rule, fields } : undefined;
}

/** A raw spec whose rules may be plain sentences → one with only rules. */
export function resolveRules(raw: unknown): unknown {
  const spec = raw as { rules?: unknown; fields?: { name: string }[] };
  if (!Array.isArray(spec?.rules) || !Array.isArray(spec.fields)) return raw;
  const known = spec.fields.map((f) => f.name);
  return {
    ...spec,
    rules: spec.rules.map((rule) => {
      const sent = typeof rule === "string" ? rule : rule?.raw;
      if (typeof sent !== "string") return rule;
      const resolved = rulesFromText(sent, known);
      if (!resolved) throw new Error(`cannot translate the rule "${sent}"`);
      return resolved;
    }),
  };
}

export interface LlmResponse {
  kind: RuleKind;
  fields: string[];
  message: string;
}

/**
 * The optional LLM-backed translator. The LLM is given the sentence
 * and the six documented kinds, and asked to return one of the six.
 * We do not ask it to emit code — only to pick a kind and name fields.
 *
 * The function takes the LLM call as an argument so the test can pass
 * a fake: the test does not need to talk to a model.
 */
export async function rulesFromLlm(
  sent: string,
  llm: (prompt: string) => Promise<LlmResponse>,
): Promise<RuleSpec> {
  const prompt = `Translate the following domain rule into one of the
documented kinds. The kinds and their meanings:

 - required-nonempty: a field must be present and non-empty after trim
 - cross-field-order: one date field must be on or after another
 - enum-membership: a field must be one of a fixed set
 - partial-nonempty: at least one of a set of fields must be non-empty
 - unique: a field's value must be unique among all stored values
 - immutable: a field may be chosen at create but not changed at update

Respond with JSON: {"kind": <kind>, "fields": [<field names>], "message": <the rule's message>}

The rule's sentence: ${JSON.stringify(sent)}`;

  const resp = await llm(prompt);
  let parsed;
  try {
    parsed = JSON.parse(resp as unknown as string);
  } catch {
    parsed = resp;
  }
  return {
    kind: parsed.kind as RuleKind,
    fields: parsed.fields,
    message: parsed.message,
  };
}
