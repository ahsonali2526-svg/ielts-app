import { Fragment, type AnchorHTMLAttributes, type HTMLAttributes, type ImgHTMLAttributes, type MouseEvent, type TableHTMLAttributes } from 'react';
import Markdown, { type MarkdownToJSX } from 'markdown-to-jsx/react';
import { cx } from '@/lib/cx';

/** How a markdown link should behave in this offline, hash-routed app. */
export function classifyHref(href: string | undefined): { kind: 'route'; href: string } | { kind: 'anchor'; id: string } | { kind: 'external'; href: string } | { kind: 'none' } {
  const url = (href ?? '').trim();
  if (url === '') return { kind: 'none' };
  if (url.startsWith('#/')) return { kind: 'route', href: url };
  if (url.startsWith('/') && !url.startsWith('//')) return { kind: 'route', href: `#${url}` };
  if (url.startsWith('#')) return { kind: 'anchor', id: url.slice(1) };
  if (/^(https?:|mailto:|tel:)/i.test(url)) return { kind: 'external', href: url };
  // Anything else (relative files, unknown schemes) cannot resolve inside the app: render as plain text.
  return { kind: 'none' };
}

function ProseLink({ href, children, title }: AnchorHTMLAttributes<HTMLAnchorElement>) {
  const target = classifyHref(href);
  if (target.kind === 'route') {
    return (
      <a href={target.href} title={title}>
        {children}
      </a>
    );
  }
  if (target.kind === 'anchor') {
    // "#section" would be read as a route by the hash router, so scroll to the heading by hand instead.
    const onClick = (event: MouseEvent<HTMLAnchorElement>) => {
      event.preventDefault();
      try {
        document.getElementById(target.id)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      } catch {
        /* scrolling is a nicety only */
      }
    };
    return (
      <a href={`#${target.id}`} title={title} onClick={onClick}>
        {children}
      </a>
    );
  }
  if (target.kind === 'external') {
    return (
      <a href={target.href} title={title} target="_blank" rel="noopener noreferrer nofollow">
        {children}
        <span className="sr-only"> (opens in a new tab)</span>
      </a>
    );
  }
  return <span>{children}</span>;
}

function ProseTable({ children, className, ...rest }: TableHTMLAttributes<HTMLTableElement>) {
  return (
    <div role="region" aria-label="Table" tabIndex={0} className="overflow-x-auto rounded-xl border border-line">
      <table {...rest} className={cx('table w-full [&_tr:last-child>td]:border-b-0', className)}>
        {children}
      </table>
    </div>
  );
}

/** The app is offline: remote images are replaced by their alt text rather than fetched. */
function ProseImage({ src, alt, ...rest }: ImgHTMLAttributes<HTMLImageElement>) {
  if (typeof src !== 'string' || /^(https?:)?\/\//i.test(src)) return alt ? <em>{alt}</em> : null;
  return <img {...rest} src={src} alt={alt ?? ''} loading="lazy" className="max-w-full rounded-2xl" />;
}

const OPTIONS: MarkdownToJSX.Options = {
  forceBlock: true,
  wrapper: Fragment,
  // Content is plain markdown; raw HTML is shown as text, never turned into elements.
  disableParsingRawHTML: true,
  overrides: {
    a: { component: ProseLink },
    table: { component: ProseTable },
    img: { component: ProseImage },
  },
};

const PROSE_SIZES = { sm: 'text-[0.9375rem]', md: '', lg: 'text-[1.0625rem]' } as const;

export interface ProseProps extends Omit<HTMLAttributes<HTMLDivElement>, 'children'> {
  /** Markdown source: headings, paragraphs, lists, tables, `>` call-outs. */
  md: string | null | undefined;
  size?: keyof typeof PROSE_SIZES;
}

/** Renders markdown as styled article text. Links open safely, wide tables scroll, raw HTML is not executed. */
export function Prose({ md, size = 'md', className, ...rest }: ProseProps) {
  return (
    // min-w-0: as a flex or grid item, a wide table must scroll inside its frame, never stretch the page.
    <div {...rest} className={cx('prose-c9 min-w-0 [&>:first-child]:mt-0', PROSE_SIZES[size], className)}>
      <Markdown options={OPTIONS}>{md ?? ''}</Markdown>
    </div>
  );
}
