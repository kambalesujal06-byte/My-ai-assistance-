import React, { useMemo, useState } from 'react';
import { marked, type Token, type Tokens } from 'marked';
import { Check, Copy } from 'lucide-react';

interface MarkdownRendererProps {
  content: string;
  className?: string;
}

function isSafeHttpUrl(href: string | null | undefined): boolean {
  if (!href) return false;
  try {
    const parsed = new URL(href, 'https://example.com');
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

function CodeBlock({ code, lang }: { code: string; lang?: string }) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // ignore clipboard errors
    }
  };

  return (
    <div className="my-3 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-[#16171A] overflow-hidden">
      <div className="flex items-center justify-between px-3.5 py-2 border-b border-zinc-200/80 dark:border-zinc-800/80 bg-zinc-100/70 dark:bg-zinc-900/60">
        <span className="text-xs font-mono text-zinc-600 dark:text-zinc-400">
          {lang || 'code'}
        </span>
        <button
          type="button"
          onClick={handleCopy}
          aria-label={`Copy ${lang || 'code'} snippet`}
          className="inline-flex items-center gap-1.5 text-xs font-medium text-zinc-600 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100 px-2 py-1 rounded-md hover:bg-zinc-200/60 dark:hover:bg-zinc-800 transition-colors cursor-pointer whitespace-nowrap shrink-0"
        >
          {copied ? <Check className="w-3.5 h-3.5 text-teal-600 dark:text-teal-400" /> : <Copy className="w-3.5 h-3.5" />}
          <span>{copied ? 'Copied' : 'Copy'}</span>
        </button>
      </div>
      <pre className="p-3.5 overflow-x-auto text-[13px] leading-relaxed font-mono text-zinc-800 dark:text-zinc-200">
        <code>{code}</code>
      </pre>
    </div>
  );
}

function renderInlineTokens(tokens: Token[] | undefined, keyPrefix: string): React.ReactNode {
  if (!tokens || tokens.length === 0) return null;

  return tokens.map((token, idx) => {
    const key = `${keyPrefix}-${idx}`;
    switch (token.type) {
      case 'text': {
        const t = token as Tokens.Text;
        if (t.tokens && t.tokens.length > 0) {
          return <React.Fragment key={key}>{renderInlineTokens(t.tokens, key)}</React.Fragment>;
        }
        return <React.Fragment key={key}>{t.text}</React.Fragment>;
      }
      case 'escape':
        return <React.Fragment key={key}>{(token as Tokens.Escape).text}</React.Fragment>;
      case 'strong':
        return (
          <strong key={key} className="font-semibold text-zinc-950 dark:text-white">
            {renderInlineTokens((token as Tokens.Strong).tokens, key)}
          </strong>
        );
      case 'em':
        return (
          <em key={key} className="italic">
            {renderInlineTokens((token as Tokens.Em).tokens, key)}
          </em>
        );
      case 'del':
        return (
          <del key={key} className="line-through text-zinc-500 dark:text-zinc-400">
            {renderInlineTokens((token as Tokens.Del).tokens, key)}
          </del>
        );
      case 'codespan':
        return (
          <code
            key={key}
            className="font-mono text-[0.875em] px-1.5 py-0.5 rounded-md bg-zinc-100 dark:bg-zinc-800 text-zinc-800 dark:text-zinc-200 border border-zinc-200/70 dark:border-zinc-700/60"
          >
            {(token as Tokens.Codespan).text}
          </code>
        );
      case 'br':
        return <br key={key} />;
      case 'link': {
        const link = token as Tokens.Link;
        if (!isSafeHttpUrl(link.href)) {
          return <span key={key}>{renderInlineTokens(link.tokens, key)}</span>;
        }
        return (
          <a
            key={key}
            href={link.href}
            target="_blank"
            rel="noopener noreferrer"
            className="text-teal-700 dark:text-teal-400 underline underline-offset-2 decoration-teal-700/40 dark:decoration-teal-400/40 hover:decoration-teal-700 dark:hover:decoration-teal-400 transition-colors"
          >
            {renderInlineTokens(link.tokens, key)}
          </a>
        );
      }
      default:
        return (
          <React.Fragment key={key}>
            {'raw' in token ? String(token.raw) : ''}
          </React.Fragment>
        );
    }
  });
}

function renderBlockToken(token: Token, key: string): React.ReactNode {
  switch (token.type) {
    case 'space':
      return null;
    case 'heading': {
      const h = token as Tokens.Heading;
      const children = renderInlineTokens(h.tokens, key);
      if (h.depth === 1) {
        return (
          <h1 key={key} className="text-xl font-semibold tracking-tight text-zinc-950 dark:text-zinc-50 mt-5 mb-2.5 first:mt-0">
            {children}
          </h1>
        );
      }
      if (h.depth === 2) {
        return (
          <h2 key={key} className="text-lg font-semibold tracking-tight text-zinc-950 dark:text-zinc-50 mt-4 mb-2 first:mt-0">
            {children}
          </h2>
        );
      }
      return (
        <h3 key={key} className="text-base font-semibold text-zinc-900 dark:text-zinc-100 mt-3.5 mb-1.5 first:mt-0">
          {children}
        </h3>
      );
    }
    case 'paragraph': {
      const p = token as Tokens.Paragraph;
      return (
        <p key={key} className="my-2.5 first:mt-0 last:mb-0 leading-7 text-zinc-800 dark:text-zinc-200">
          {renderInlineTokens(p.tokens, key)}
        </p>
      );
    }
    case 'code': {
      const c = token as Tokens.Code;
      return <CodeBlock key={key} code={c.text} lang={c.lang} />;
    }
    case 'blockquote': {
      const bq = token as Tokens.Blockquote;
      return (
        <blockquote
          key={key}
          className="my-3 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50/70 dark:bg-zinc-900/50 px-4 py-3 text-zinc-700 dark:text-zinc-300 italic"
        >
          {bq.tokens.map((child, idx) => renderBlockToken(child, `${key}-bq-${idx}`))}
        </blockquote>
      );
    }
    case 'list': {
      const list = token as Tokens.List;
      const ListTag = list.ordered ? 'ol' : 'ul';
      return (
        <ListTag
          key={key}
          className={`my-2.5 pl-6 space-y-1.5 text-zinc-800 dark:text-zinc-200 ${
            list.ordered ? 'list-decimal' : 'list-disc'
          }`}
        >
          {list.items.map((item, idx) => (
            <li key={`${key}-li-${idx}`} className="leading-7 pl-1">
              {item.task && (
                <input
                  type="checkbox"
                  checked={Boolean(item.checked)}
                  readOnly
                  aria-label="Task item"
                  className="mr-2 align-middle accent-teal-600"
                />
              )}
              {item.tokens.map((sub, subIdx) =>
                sub.type === 'text' ? (
                  <React.Fragment key={`${key}-li-${idx}-${subIdx}`}>
                    {renderInlineTokens((sub as Tokens.Text).tokens, `${key}-li-${idx}-${subIdx}`)}
                  </React.Fragment>
                ) : (
                  renderBlockToken(sub, `${key}-li-${idx}-${subIdx}`)
                )
              )}
            </li>
          ))}
        </ListTag>
      );
    }
    case 'table': {
      const table = token as Tokens.Table;
      return (
        <div key={key} className="my-3 overflow-x-auto rounded-xl border border-zinc-200 dark:border-zinc-800">
          <table className="w-full border-collapse text-sm">
            <thead className="bg-zinc-100/80 dark:bg-zinc-900/80 border-b border-zinc-200 dark:border-zinc-800">
              <tr>
                {table.header.map((cell, idx) => (
                  <th
                    key={`${key}-th-${idx}`}
                    className="px-3.5 py-2 text-left font-semibold text-zinc-900 dark:text-zinc-100 whitespace-nowrap"
                  >
                    {renderInlineTokens(cell.tokens, `${key}-th-${idx}`)}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-200 dark:divide-zinc-800">
              {table.rows.map((row, rIdx) => (
                <tr key={`${key}-tr-${rIdx}`} className="hover:bg-zinc-50 dark:hover:bg-zinc-900/40">
                  {row.map((cell, cIdx) => (
                    <td
                      key={`${key}-td-${rIdx}-${cIdx}`}
                      className="px-3.5 py-2 text-zinc-700 dark:text-zinc-300"
                    >
                      {renderInlineTokens(cell.tokens, `${key}-td-${rIdx}-${cIdx}`)}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      );
    }
    case 'hr':
      return <hr key={key} className="my-4 border-zinc-200 dark:border-zinc-800" />;
    default: {
      if ('text' in token && typeof token.text === 'string') {
        return (
          <p key={key} className="my-2 leading-7 text-zinc-800 dark:text-zinc-200 whitespace-pre-wrap">
            {token.text}
          </p>
        );
      }
      return null;
    }
  }
}

export const MarkdownRenderer: React.FC<MarkdownRendererProps> = ({ content, className = '' }) => {
  const tokens = useMemo(() => {
    try {
      return marked.lexer(content || '');
    } catch {
      return [];
    }
  }, [content]);

  return (
    <div className={`text-[15px] leading-7 break-words ${className}`}>
      {tokens.map((token, idx) => renderBlockToken(token, `md-${idx}`))}
    </div>
  );
};
