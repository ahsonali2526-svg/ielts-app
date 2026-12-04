import { Fragment, type ReactNode } from 'react';
import { ArrowDown, PenTool } from 'lucide-react';
import type { BodyBlock } from '@/content';
import { cx } from '@/ui';
import { useWidth } from '../parts/useWidth';
import { bodyLines, gapNumbers, splitGaps } from '../text';

export type RenderGap = (n: number) => ReactNode;

/** Running text with [[n]] gaps swapped for live controls. Line height leaves room for the 40px gap boxes. */
export function Rich({ text, gap }: { text: string; gap: RenderGap }) {
  return (
    <>
      {splitGaps(text).map((seg, i) => (seg.kind === 'gap' ? <Fragment key={i}>{gap(seg.n)}</Fragment> : <Fragment key={i}>{seg.text}</Fragment>))}
    </>
  );
}

const GAP_LINE = 'leading-[2.25rem]';

/** Tall leading only where a line holds a gap box; plain lines keep normal reading rhythm. */
function lineHeight(text: string): string {
  return gapNumbers(text).length ? GAP_LINE : 'py-1 leading-relaxed';
}

function TextBody({ text, gap, form }: { text: string; gap: RenderGap; form: boolean }) {
  const lines = bodyLines(text, true);
  return (
    <div className={cx('text-base text-ink', form && 'rounded-2xl border border-line bg-surface px-4 py-2 sm:px-5')}>
      {lines.map((line, i) => {
        if (line.kind === 'heading')
          return (
            <p key={i} className={cx('font-display text-[0.8125rem] font-extrabold uppercase tracking-[0.08em] text-skill-ink', i === 0 ? 'pt-2' : 'pt-5', form && 'border-b border-line pb-1.5')}>
              {line.text}
            </p>
          );
        if (line.kind === 'bullet')
          return (
            <p key={i} className={cx('flex gap-3 pl-1', lineHeight(line.text))}>
              <span aria-hidden="true" className={cx('size-1.5 shrink-0 rounded-full bg-skill', gapNumbers(line.text).length ? 'mt-[0.95rem]' : 'mt-[0.6rem]')} />
              <span className="min-w-0">
                <Rich text={line.text} gap={gap} />
              </span>
            </p>
          );
        if (line.kind === 'field')
          return (
            // Label beside its value when the group is wide enough (a container query: the pane, not the window).
            <div key={i} className="grid grid-cols-1 gap-x-4 border-b border-dashed border-line py-1 last:border-b-0 @lg:grid-cols-[minmax(8rem,36%)_1fr]">
              <span className="pt-1.5 text-[0.9375rem] font-medium leading-snug text-muted @lg:self-center @lg:py-1">{line.label}</span>
              <span className={cx('min-w-0 font-medium', lineHeight(line.text))}>
                <Rich text={line.text} gap={gap} />
              </span>
            </div>
          );
        return (
          <p key={i} className={lineHeight(line.text)}>
            <Rich text={line.text} gap={gap} />
          </p>
        );
      })}
    </div>
  );
}

function TableBody({ headers, rows, gap }: { headers: string[]; rows: string[][]; gap: RenderGap }) {
  // Stack rows as cards when the pane (not the window) is too narrow for the columns; 0 means not measured yet.
  const [ref, width] = useWidth<HTMLDivElement>();
  const stacked = width > 0 && width < headers.length * 150 + 40;
  return <div ref={ref}>{stacked ? <StackedTable headers={headers} rows={rows} gap={gap} /> : <WideTable headers={headers} rows={rows} gap={gap} />}</div>;
}

function StackedTable({ headers, rows, gap }: { headers: string[]; rows: string[][]; gap: RenderGap }) {
  return (
    <div className="space-y-2.5">
      {rows.map((row, r) => (
        <div key={r} className="rounded-2xl border border-line bg-surface px-4 py-3">
          <p className="font-display text-[0.9375rem] font-bold text-ink">
            <span className="sr-only">{headers[0]}: </span>
            <Rich text={row[0] ?? ''} gap={gap} />
          </p>
          <dl className="mt-1">
            {row.slice(1).map((cell, c) => (
              <div key={c} className="border-t border-dashed border-line py-1 first:border-t-0">
                <dt className="pt-1 text-xs font-bold uppercase tracking-wide text-muted">{headers[c + 1]}</dt>
                <dd className={cx('text-base text-ink', lineHeight(cell))}>
                  <Rich text={cell} gap={gap} />
                </dd>
              </div>
            ))}
          </dl>
        </div>
      ))}
    </div>
  );
}

function WideTable({ headers, rows, gap }: { headers: string[]; rows: string[][]; gap: RenderGap }) {
  return (
    <div className="overflow-x-auto rounded-2xl border border-line bg-surface">
      <table className="w-full border-collapse text-left text-[0.9375rem] text-ink">
        <thead>
          <tr>
            {headers.map((h, i) => (
              <th key={i} scope="col" className="border-b border-line-strong bg-surface-2 px-3.5 py-2.5 font-display text-sm font-bold whitespace-nowrap">
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row, r) => (
            <tr key={r} className="align-top even:bg-surface-2/45">
              {row.map((cell, c) => {
                const Cell = c === 0 ? 'th' : 'td';
                return (
                  // A plain cell's first line sits on the same baseline as a gap cell beside it (9px + 26px = 4px + 36px, centred).
                  <Cell key={c} scope={c === 0 ? 'row' : undefined} className={cx('border-b border-line px-3.5 pb-1 last:pr-4', gapNumbers(cell).length ? cx('pt-1', GAP_LINE) : 'pt-[0.5625rem] leading-relaxed', c === 0 && 'font-semibold')}>
                    <Rich text={cell} gap={gap} />
                  </Cell>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/** Steps are lettered, not numbered, so they never clash with question numbers in the gaps. */
function FlowBody({ steps, gap }: { steps: string[]; gap: RenderGap }) {
  return (
    <ol className="flex flex-col">
      {steps.map((step, i) => (
        <li key={i} className="flex flex-col items-center">
          <div className="flex w-full items-start gap-3 rounded-2xl border border-line bg-surface px-4 py-2 shadow-[0_1px_2px_rgb(23_26_46/0.04)]">
            <span aria-hidden="true" className="mt-1 grid size-7 shrink-0 place-items-center rounded-full bg-skill-soft font-display text-[0.8125rem] font-extrabold text-skill-ink">
              {String.fromCharCode(65 + i)}
            </span>
            <p className={cx('min-w-0 flex-1 text-base text-ink', lineHeight(step))}>
              <span className="sr-only">Step {String.fromCharCode(65 + i)}: </span>
              <Rich text={step} gap={gap} />
            </p>
          </div>
          {i < steps.length - 1 ? <ArrowDown aria-hidden="true" className="my-1 size-5 text-skill" strokeWidth={2.5} /> : null}
        </li>
      ))}
    </ol>
  );
}

/** Draws a completion body (text, table or flow), with the right frame for its question type. */
export function BodyView({ body, gap, variant }: { body: BodyBlock; gap: RenderGap; variant: 'plain' | 'form' | 'diagram' }) {
  const title = body.title ? (
    <h4 className={cx('mb-3 flex items-center gap-2 font-display text-[1.0625rem] font-extrabold leading-snug text-ink', variant === 'form' && 'justify-center text-center')}>
      {variant === 'diagram' ? <PenTool aria-hidden="true" className="size-4.5 text-skill-ink" /> : null}
      {body.title}
    </h4>
  ) : null;
  let content: ReactNode;
  if (body.kind === 'table') content = <TableBody headers={body.headers} rows={body.rows} gap={gap} />;
  else if (body.kind === 'flow') content = <FlowBody steps={body.steps} gap={gap} />;
  else content = <TextBody text={body.text} gap={gap} form={variant === 'form'} />;

  if (variant === 'diagram') {
    return (
      <figure className="q-blueprint rounded-2xl border border-line p-4 sm:p-5">
        {title}
        <div className="rounded-2xl bg-surface/85 px-4 py-1 backdrop-blur-[1px]">{content}</div>
      </figure>
    );
  }
  return (
    <div className={cx(variant === 'form' && 'rounded-3xl bg-surface-2 p-3 sm:p-4')}>
      {title}
      {content}
    </div>
  );
}
