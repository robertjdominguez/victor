'use client'

import * as React from 'react'
import ReactMarkdown from 'react-markdown'
import remarkGfm from 'remark-gfm'
import rehypeHighlight from 'rehype-highlight'

/**
 * Render a note body as GFM-flavored markdown, with syntax-highlighted code.
 * react-markdown (no innerHTML) + remark-gfm + rehype-highlight.
 * Styles live on .notes-md in globals.css (hand-written; we don't pull the
 * tailwind typography plugin or a highlight.js theme css — see globals.css).
 */
export function Markdown({ body, className }: { body: string; className?: string }) {
  return (
    <div className={`notes-md ${className ?? ''}`.trim()}>
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        rehypePlugins={[rehypeHighlight]}
      >
        {body}
      </ReactMarkdown>
    </div>
  )
}
