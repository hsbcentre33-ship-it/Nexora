import React, {useState} from 'react';
import {Check, Copy} from 'lucide-react';

const CodeBlock: React.FC<{lang: string; code: string}> = ({lang, code}) => {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // ignore clipboard errors
    }
  };

  return (
    <div className="my-3 overflow-hidden rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-950 text-slate-100">
      <div className="flex items-center justify-between px-3.5 py-2 border-b border-slate-800 bg-slate-900 text-xs text-slate-400">
        <span className="font-mono">{lang || 'code'}</span>
        <button
          type="button"
          onClick={handleCopy}
          className="inline-flex items-center gap-1.5 text-slate-300 hover:text-white cursor-pointer"
        >
          {copied ? (
            <>
              <Check className="w-3.5 h-3.5 text-emerald-400" aria-hidden="true" />
              Copié
            </>
          ) : (
            <>
              <Copy className="w-3.5 h-3.5" aria-hidden="true" />
              Copier
            </>
          )}
        </button>
      </div>
      <pre className="overflow-x-auto p-4 font-mono text-[13px] leading-relaxed">
        <code>{code}</code>
      </pre>
    </div>
  );
};

function renderInline(text: string): React.ReactNode[] {
  const parts: React.ReactNode[] = [];
  const tokenRegex = /(\*\*[^*]+\*\*|\*[^*\n]+\*|`[^`]+`|\[[^\]]+\]\(https?:\/\/[^)]+\))/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null = tokenRegex.exec(text);
  let key = 0;

  while (match !== null) {
    if (match.index > lastIndex) {
      parts.push(text.slice(lastIndex, match.index));
    }
    const token = match[0];
    if (token.startsWith('**') && token.endsWith('**')) {
      parts.push(
        <strong key={key++} className="font-semibold text-slate-900 dark:text-white">
          {token.slice(2, -2)}
        </strong>,
      );
    } else if (token.startsWith('*') && token.endsWith('*') && token.length > 2) {
      parts.push(
        <em key={key++} className="italic">
          {token.slice(1, -1)}
        </em>,
      );
    } else if (token.startsWith('`') && token.endsWith('`')) {
      parts.push(
        <code
          key={key++}
          className="rounded bg-slate-100 dark:bg-slate-800 px-1.5 py-0.5 font-mono text-[13px] text-slate-800 dark:text-slate-200"
        >
          {token.slice(1, -1)}
        </code>,
      );
    } else if (token.startsWith('[')) {
      const linkMatch = token.match(/^\[([^\]]+)\]\((https?:\/\/[^)]+)\)$/);
      if (linkMatch) {
        parts.push(
          <a
            key={key++}
            href={linkMatch[2]}
            target="_blank"
            rel="noopener noreferrer"
            className="font-medium text-blue-600 dark:text-blue-400 underline underline-offset-2 hover:text-blue-700"
          >
            {linkMatch[1]}
          </a>,
        );
      } else {
        parts.push(token);
      }
    }
    lastIndex = tokenRegex.lastIndex;
    match = tokenRegex.exec(text);
  }

  if (lastIndex < text.length) {
    parts.push(text.slice(lastIndex));
  }
  return parts;
}

export const MarkdownRenderer: React.FC<{content: string}> = ({content}) => {
  const lines = content.split('\n');
  const elements: React.ReactNode[] = [];
  let listItems: string[] = [];
  let orderedItems: string[] = [];
  let inCodeBlock = false;
  let codeLang = '';
  let codeLines: string[] = [];
  let key = 0;

  const flushLists = () => {
    if (listItems.length > 0) {
      elements.push(
        <ul key={key++} className="my-2.5 list-disc pl-5 space-y-1.5 text-slate-700 dark:text-slate-300">
          {listItems.map((item, idx) => (
            <li key={idx} className="leading-relaxed">
              {renderInline(item)}
            </li>
          ))}
        </ul>,
      );
      listItems = [];
    }
    if (orderedItems.length > 0) {
      elements.push(
        <ol key={key++} className="my-2.5 list-decimal pl-5 space-y-1.5 text-slate-700 dark:text-slate-300">
          {orderedItems.map((item, idx) => (
            <li key={idx} className="leading-relaxed">
              {renderInline(item)}
            </li>
          ))}
        </ol>,
      );
      orderedItems = [];
    }
  };

  for (const rawLine of lines) {
    const trimmed = rawLine.trim();

    if (trimmed.startsWith('```')) {
      if (!inCodeBlock) {
        flushLists();
        inCodeBlock = true;
        codeLang = trimmed.slice(3).trim();
        codeLines = [];
      } else {
        elements.push(
          <CodeBlock key={key++} lang={codeLang} code={codeLines.join('\n')} />,
        );
        inCodeBlock = false;
        codeLang = '';
        codeLines = [];
      }
      continue;
    }

    if (inCodeBlock) {
      codeLines.push(rawLine);
      continue;
    }

    if (!trimmed) {
      flushLists();
      continue;
    }

    if (trimmed === '---' || trimmed === '***') {
      flushLists();
      elements.push(
        <hr key={key++} className="my-4 border-slate-200 dark:border-slate-800" />,
      );
    } else if (trimmed.startsWith('### ')) {
      flushLists();
      elements.push(
        <h4
          key={key++}
          className="mt-4 mb-1.5 text-base font-semibold text-slate-900 dark:text-white"
        >
          {renderInline(trimmed.slice(4))}
        </h4>,
      );
    } else if (trimmed.startsWith('## ')) {
      flushLists();
      elements.push(
        <h3
          key={key++}
          className="mt-5 mb-2 text-lg font-semibold text-slate-900 dark:text-white"
        >
          {renderInline(trimmed.slice(3))}
        </h3>,
      );
    } else if (trimmed.startsWith('# ')) {
      flushLists();
      elements.push(
        <h2
          key={key++}
          className="mt-5 mb-2.5 text-xl font-bold text-slate-900 dark:text-white"
        >
          {renderInline(trimmed.slice(2))}
        </h2>,
      );
    } else if (trimmed.startsWith('> ')) {
      flushLists();
      elements.push(
        <blockquote
          key={key++}
          className="my-2.5 pl-4 border-l-2 border-slate-300 dark:border-slate-700 text-slate-600 dark:text-slate-300 italic"
        >
          {renderInline(trimmed.slice(2))}
        </blockquote>,
      );
    } else if (/^[-*]\s+/.test(trimmed)) {
      if (orderedItems.length > 0) flushLists();
      listItems.push(trimmed.replace(/^[-*]\s+/, ''));
    } else if (/^\d+\.\s+/.test(trimmed)) {
      if (listItems.length > 0) flushLists();
      orderedItems.push(trimmed.replace(/^\d+\.\s+/, ''));
    } else {
      flushLists();
      elements.push(
        <p key={key++} className="my-2 leading-relaxed text-slate-700 dark:text-slate-300">
          {renderInline(trimmed)}
        </p>,
      );
    }
  }

  if (inCodeBlock && codeLines.length > 0) {
    elements.push(
      <CodeBlock key={key++} lang={codeLang} code={codeLines.join('\n')} />,
    );
  }

  flushLists();
  return <div className="text-[15px]">{elements}</div>;
};
