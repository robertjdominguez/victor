// Note bodies are markdown by the domain's convention
// (domains/notes/schema.ts: "free-form text; by convention markdown"), and
// this is the seam that renders them: GitHub-flavored, on the web.
//
// Two exports, one source of truth — both read the same parse, so the
// teaser a card shows and the body a page renders can never disagree
// about what the note says:
//
//   NoteBody  — the rendered body. A React tree, not an HTML string: the
//               app never passes note text through dangerouslySetInnerHTML,
//               and raw HTML a body carries is dropped, not rendered.
//   plainText — a plain reading of the same tree, for the card's two-line
//               teaser.
//
// If the renderer ever leaves, it leaves from this file: the page keeps
// asking for NoteBody, the card keeps asking for plainText.

import ReactMarkdown, { type Components } from "react-markdown";
import remarkGfm from "remark-gfm";
import remarkParse from "remark-parse";
import { unified } from "unified";

// The tone the app puts on what the markdown says: the type is the
// house's, in app/globals.css, and these overrides carry the few
// statements that are behavior, not paint — where a link goes, how an
// image loads, and that a task in a note is read, not checked (there is
// no state behind one).
const tone: Components = {
  a: ({ node: _node, href, ...rest }) => (
    <a
      {...rest}
      href={href}
      rel={
        typeof href === "string" && /^https?:/i.test(href)
          ? "noopener"
          : undefined
      }
    />
  ),
  img: ({ node: _node, ...rest }) => (
    <img
      {...rest}
      loading="lazy"
      decoding="async"
      referrerPolicy="no-referrer"
    />
  ),
  input: ({ node: _node, ...rest }) => (
    <input {...rest} type="checkbox" disabled readOnly />
  ),
};

export function NoteBody({ body }: { body: string }) {
  return (
    <div className="note-markdown">
      <ReactMarkdown remarkPlugins={[remarkGfm]} components={tone}>
        {body}
      </ReactMarkdown>
    </div>
  );
}

// A flat reading of the tree: every leaf in order, whitespace folded.
// Headings read as their text, a fenced block as its lines, a table as
// its cells — good enough for a teaser, honest about what is there.
type AstNode = {
  type: string;
  value?: string;
  alt?: string;
  children?: AstNode[];
};

function read(node: AstNode): string {
  if (node.children) return node.children.map(read).join(" ");
  if (node.value) return node.value;
  if (node.alt) return node.alt;
  return "";
}

export function plainText(markdown: string): string {
  const tree = unified().use(remarkParse).use(remarkGfm).parse(markdown);
  return read(tree as AstNode)
    .replace(/\s+/g, " ")
    .trim();
}
