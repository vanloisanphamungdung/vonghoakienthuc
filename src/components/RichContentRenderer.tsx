import React, { useMemo } from 'react';
import katex from 'katex';
import { sanitizeRichHtml } from '../utils/formatters';

interface RichContentRendererProps {
  html: string;
  className?: string;
}

function decodeHtmlEntities(text: string): string {
  if (typeof document === 'undefined') {
    return text
      .replace(/&lt;/g, '<')
      .replace(/&gt;/g, '>')
      .replace(/&amp;/g, '&')
      .replace(/&nbsp;/g, ' ');
  }
  const textarea = document.createElement('textarea');
  textarea.innerHTML = text;
  return textarea.value;
}

function renderLatexInHtml(rawHtml: string): string {
  const safeHtml = sanitizeRichHtml(rawHtml);

  // Split by HTML tags so we only replace math inside text segments, never inside tag attributes
  const parts = safeHtml.split(/(<[^>]+>)/g);
  const rendered = parts.map((segment) => {
    if (!segment || segment.startsWith('<')) return segment;

    // Replace block math $$...$$ first
    let processed = segment.replace(/\$\$([\s\S]+?)\$\$/g, (_match, expr: string) => {
      try {
        const cleanExpr = decodeHtmlEntities(expr).trim();
        return `<span class="block my-2 overflow-x-auto">${katex.renderToString(cleanExpr, {
          displayMode: true,
          throwOnError: false,
        })}</span>`;
      } catch {
        return _match;
      }
    });

    // Replace inline math $...$
    processed = processed.replace(/\$([^$\n]+?)\$/g, (_match, expr: string) => {
      try {
        const cleanExpr = decodeHtmlEntities(expr).trim();
        if (!cleanExpr) return _match;
        return katex.renderToString(cleanExpr, {
          displayMode: false,
          throwOnError: false,
        });
      } catch {
        return _match;
      }
    });

    return processed;
  });

  return rendered.join('');
}

export const RichContentRenderer: React.FC<RichContentRendererProps> = ({ html, className = '' }) => {
  const finalHtml = useMemo(() => renderLatexInHtml(html), [html]);

  return (
    <div
      className={`rich-prose break-words leading-relaxed ${className}`}
      dangerouslySetInnerHTML={{ __html: finalHtml }}
    />
  );
};
