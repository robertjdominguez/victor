import { fromMarkdown } from "mdast-util-from-markdown";
import { gfmFromMarkdown } from "mdast-util-gfm";

interface MdNode {
  type: string;
  value?: string;
  children?: MdNode[];
}

/**
 * Flatten an mdast tree to its text content, in document order.
 * Walks every `value`-bearing node in the order they appear, including
 * node-internal text (e.g. inline code, emphasis) and skips pure
 * structural nodes. This is *lossy by design* — we want the words of the
 * note, not a rendering of it.
 */
function collectText(node: MdNode, sink: string[]): void {
  if (typeof node.value === "string") sink.push(node.value);
  if (node.children) for (const c of node.children) collectText(c, sink);
}

/**
 * Render a note body to a single plain-text preview.
 * GFM-flavored, but we only pull word content out, so syntax, tables,
 * links, and code blocks all dissolve into their words.
 */
export function markdownToPreview(md: string, maxLength = 240): string {
  if (!md) return "";
  let tree;
  try {
    tree = fromMarkdown(md, { mdastExtensions: [gfmFromMarkdown()] });
  } catch {
    // Fall back to the raw string if the parser chokes — a card preview
    // should never throw. The raw text is still readable.
    return md.replace(/\s+/g, " ").slice(0, maxLength);
  }
  const sink: string[] = [];
  collectText(tree as MdNode, sink);
  const flat = sink.join(" ").replace(/\s+/g, " ").trim();
  return flat.length > maxLength
    ? flat.slice(0, maxLength).trimEnd() + "…"
    : flat;
}
