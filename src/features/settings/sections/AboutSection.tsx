/**
 * About: app name and version, what is inside (every total in `manifest.counts`, so new content shows up by
 * itself), when the exam facts were last checked, the independence disclaimer and the privacy note.
 */
import { useMemo, useState } from 'react';
import { BadgeCheck, ChevronDown, Lock, Scale, Wifi } from 'lucide-react';
import { manifest } from '@/content';
import { Logo } from '@/graphics/art';
import { APP_NAME, Badge, Button, cx, EmptyState } from '@/ui';
import { appVersion, factsVerifiedText } from '../logic/about';
import { countTiles, formatCount, HEADLINE_COUNT } from '../logic/format';
import type { SectionMeta } from '../logic/sections';
import { Panel, SettingsSection } from '../parts/SettingsCard';

export function AboutSection({ meta, index }: { meta: SectionMeta; index: number }) {
  const tiles = useMemo(() => countTiles(manifest.counts), []);
  const [showAll, setShowAll] = useState(false);
  const shown = showAll ? tiles : tiles.slice(0, HEADLINE_COUNT);
  const version = appVersion();

  return (
    <SettingsSection meta={meta} index={index} aside={version ? <Badge tone="neutral">Version {version}</Badge> : undefined}>
      <div className="flex flex-col gap-5 py-4">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
          <Logo size={44} withWordmark />
          <p className="text-sm text-muted">
            {APP_NAME}
            {version ? ` · version ${version}` : ''} · free and works offline
          </p>
        </div>

        <div>
          <h3 className="mb-2.5 font-display text-[0.9375rem] font-bold text-ink">What is inside</h3>
          {tiles.length === 0 ? (
            <EmptyState compact title="Content is on its way" body="New practice sets are added all the time. Check back soon." />
          ) : (
            <>
              <ul className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                {shown.map((tile, i) => (
                  <li
                    key={tile.key}
                    className="animate-rise rounded-2xl border border-line bg-surface-2 px-3.5 py-3"
                    style={{ animationDelay: `${Math.min(i, 12) * 25}ms` }}
                  >
                    <p className="font-display text-2xl font-extrabold tracking-tight text-ink tabular-nums">{formatCount(tile.value)}</p>
                    <p className="mt-0.5 text-sm leading-snug text-muted">{tile.label}</p>
                  </li>
                ))}
              </ul>
              {tiles.length > HEADLINE_COUNT ? (
                <Button
                  variant="ghost"
                  size="sm"
                  className="mt-2"
                  iconRight={<ChevronDown className={cx('transition-transform duration-200', showAll && 'rotate-180')} />}
                  aria-expanded={showAll}
                  onClick={() => setShowAll((v) => !v)}
                >
                  {showAll ? 'Show fewer' : `Show all ${tiles.length} totals`}
                </Button>
              ) : null}
            </>
          )}
        </div>

        <div className="grid gap-3 md:grid-cols-2">
          <Panel>
            <p className="flex items-center gap-2 font-display font-bold text-ink">
              <BadgeCheck aria-hidden="true" className="size-4.5 text-good" /> Facts checked
            </p>
            <p className="mt-1 text-sm leading-snug text-muted">
              Test formats, timings and fees were last checked against official sources on{' '}
              <strong className="font-semibold text-ink">{factsVerifiedText()}</strong>. Always confirm details with your test centre.
            </p>
          </Panel>
          <Panel>
            <p className="flex items-center gap-2 font-display font-bold text-ink">
              <Lock aria-hidden="true" className="size-4.5 text-info" /> Your privacy
            </p>
            <p className="mt-1 text-sm leading-snug text-muted">
              Everything stays on this device. No account, no tracking, nothing sent anywhere. Recordings never leave your browser.
            </p>
          </Panel>
        </div>

        <Panel className="border-dashed">
          <p className="flex items-center gap-2 font-display font-bold text-ink">
            <Scale aria-hidden="true" className="size-4.5 text-muted" /> Independent practice app
          </p>
          <p className="mt-1 text-sm leading-snug text-muted">
            Cloud Nine is an independent practice app. It is not affiliated with, approved or endorsed by the IELTS partners (British
            Council, IDP: IELTS Australia and Cambridge University Press &amp; Assessment). IELTS is a registered trade mark of its owners. All practice
            material here is original, written for this app. Band estimates are a guide, not an official score.
          </p>
        </Panel>

        <p className="flex items-center gap-1.5 text-xs text-faint">
          <Wifi aria-hidden="true" className="size-3.5" /> Works without internet once loaded. Some voices need a connection.
        </p>
        <p className="text-xs leading-snug text-faint">
          Recordings are voiced with Piper using free voices from the VCTK corpus, Hi-Fi TTS, LibriVox, LJ Speech and OpenSLR (CC BY 4.0, CC BY-SA 4.0,
          CC0 and public domain).
        </p>
      </div>
    </SettingsSection>
  );
}
