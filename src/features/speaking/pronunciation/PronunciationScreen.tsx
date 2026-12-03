/**
 * `/speaking/pronunciation`: the pronunciation lab, four tabs kept in `?tab=`: minimal pairs, word stress, tongue
 * twisters and shadowing. Every pack in the bank is merged; tabs with no content yet show a friendly empty state.
 */
import { useMemo, useState } from 'react';
import { useSearchParams } from 'react-router';
import { AudioWaveform, Ear, Repeat2, Sparkle } from 'lucide-react';
import { loadPronunciation, manifest, useContent } from '@/content';
import { SkillArt } from '@/graphics/art';
import { useProgress } from '@/store';
import { ErrorState, Page, PageHeader, Skeleton, TabPanel, Tabs, cx } from '@/ui';
import { NothingYet } from '../components/ScreenStates';
import { useRecordOnce } from '../hooks/useRecordOnce';
import { chunkText, EMPTY_BANK, mergePacks, parseMarked, type ShadowLine, type TongueTwister } from '../logic/pronunciation';
import { SpeakButton } from '@/engine/audio';
import { LinePractice } from './LinePractice';
import { MinimalPairs } from './MinimalPairs';
import { WordStress } from './WordStress';

const TABS = ['pairs', 'stress', 'twisters', 'shadowing'] as const;
type Tab = (typeof TABS)[number];
const isTab = (v: string | null): v is Tab => (TABS as readonly string[]).includes(v ?? '');
const TABS_ID = 'sp-lab';

interface RoundResult {
  refId: string;
  title: string;
  correct: number;
  total: number;
}

export function PronunciationScreen() {
  const [params, setParams] = useSearchParams();
  const tab: Tab = isTab(params.get('tab')) ? (params.get('tab') as Tab) : 'pairs';
  const [attempt, setAttempt] = useState(0);
  const { data, loading, error } = useContent(() => (manifest.pronunciation.length > 0 ? loadPronunciation() : Promise.resolve([])), [attempt]);
  const bank = useMemo(() => (data ? mergePacks(data) : EMPTY_BANK), [data]);
  const lines = useRecordOnce();

  const saveRound = (r: RoundResult) => {
    try {
      // Every finished game round counts (unlike the once-per-visit line practice); about six seconds a word.
      useProgress.getState().recordAttempt({ kind: 'speaking', mode: 'pronunciation', seconds: Math.max(30, r.total * 6), ...r });
    } catch {
      /* progress unavailable: the game still works */
    }
  };

  const setTab = (t: Tab) => {
    const next = new URLSearchParams(params);
    next.set('tab', t);
    setParams(next, { replace: true });
  };

  return (
    <Page skill="speaking" title="Pronunciation lab">
      <PageHeader
        back="/speaking"
        backLabel="Speaking"
        eyebrow="Pronunciation lab"
        title="Train your ear and your mouth"
        subtitle="Short games and drills. Pronunciation is a quarter of your speaking band, and clear beats fast every time."
        art={<SkillArt skill="speaking" size={130} className="h-auto w-full" />}
      />
      <Tabs<Tab>
        id={TABS_ID}
        label="Pronunciation practice"
        value={tab}
        onChange={setTab}
        className="mb-6"
        tabs={[
          { value: 'pairs', label: 'Minimal pairs', icon: Ear, count: loading ? undefined : bank.minimalPairs.length },
          { value: 'stress', label: 'Word stress', icon: AudioWaveform, count: loading ? undefined : bank.wordStress.length },
          { value: 'twisters', label: 'Tongue twisters', icon: Repeat2, count: loading ? undefined : bank.tongueTwisters.length },
          { value: 'shadowing', label: 'Shadowing', icon: Sparkle, count: loading ? undefined : bank.shadowing.length },
        ]}
      />
      {loading ? (
        <div aria-busy="true" className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_360px]">
          <Skeleton variant="card" className="h-96" />
          <Skeleton variant="card" className="h-72 max-lg:hidden" />
        </div>
      ) : error ? (
        <ErrorState error={error} message="The pronunciation lab could not be loaded." onRetry={() => setAttempt((n) => n + 1)} back="/speaking" backLabel="Back to Speaking" />
      ) : (
        <>
          <TabPanel tabsId={TABS_ID} value="pairs" active={tab === 'pairs'}>
            {bank.minimalPairs.length > 0 ? <MinimalPairs sets={bank.minimalPairs} onRound={saveRound} /> : <NothingYet title="Minimal pairs are on their way" body="Sound pairs such as ship and sheep arrive soon. Try word stress meanwhile." />}
          </TabPanel>
          <TabPanel tabsId={TABS_ID} value="stress" active={tab === 'stress'}>
            {bank.wordStress.length > 0 ? <WordStress words={bank.wordStress} onRound={saveRound} /> : <NothingYet title="Word stress is on its way" body="Words to tap and hear arrive soon." />}
          </TabPanel>
          <TabPanel tabsId={TABS_ID} value="twisters" active={tab === 'twisters'}>
            {bank.tongueTwisters.length > 0 ? (
              <LinePractice<TongueTwister>
                lines={bank.tongueTwisters}
                kind="twister"
                hint="Say it slowly and clearly three times, then faster. Accuracy first, speed second."
                render={(t) => <p className="text-balance font-display text-2xl font-extrabold leading-snug tracking-tight text-ink sm:text-3xl">{t.text}</p>}
                onKept={(t) => lines.record({ refId: 'twisters', title: 'Tongue twisters', mode: 'tongue-twister', detail: { last: t.id } })}
              />
            ) : (
              <NothingYet title="Tongue twisters are on their way" body="Nimbus is still collecting them. Shadowing and the games are ready now." />
            )}
          </TabPanel>
          <TabPanel tabsId={TABS_ID} value="shadowing" active={tab === 'shadowing'}>
            {bank.shadowing.length > 0 ? (
              <LinePractice<ShadowLine>
                lines={bank.shadowing}
                kind="shadow"
                hint="Listen once, then speak along with the voice, a word behind it. Hit the big words, keep the small ones light, and pause where the line breaks."
                render={(s) => <MarkedLine line={s} />}
                onKept={(s) => lines.record({ refId: 'shadowing', title: 'Shadowing', mode: 'shadowing', detail: { last: s.id } })}
              />
            ) : (
              <NothingYet title="Shadowing lines are on their way" body="Sentences to copy arrive soon." />
            )}
          </TabPanel>
        </>
      )}
    </Page>
  );
}

/** A shadowing sentence: stressed words big and coloured, pauses as bars, each chunk playable on its own. */
function MarkedLine({ line }: { line: ShadowLine }) {
  const chunks = useMemo(() => parseMarked(line.marked, line.text), [line]);
  return (
    <div className="flex flex-col gap-3">
      <p className="flex flex-wrap items-center gap-x-2 gap-y-3 text-2xl leading-snug sm:text-[1.75rem]">
        {chunks.map((chunk, ci) => (
          <span key={ci} className="inline-flex flex-wrap items-baseline gap-x-1.5">
            {chunk.map((w, wi) => (
              <span key={wi} className={cx(w.stressed ? 'font-display font-extrabold text-skill-ink underline decoration-skill/40 decoration-4 underline-offset-[6px]' : 'font-medium text-muted')}>
                {w.text}
              </span>
            ))}
            {ci < chunks.length - 1 ? (
              <span aria-label="pause" role="img" className="mx-1 inline-block h-7 w-1 self-center rounded-full bg-line-strong" />
            ) : null}
          </span>
        ))}
      </p>
      {chunks.length > 1 ? (
        <div className="flex flex-wrap gap-2">
          {chunks.map((c, i) => (
            <span key={i} className="inline-flex items-center gap-1 rounded-full bg-surface-2 py-0.5 pr-3 pl-0.5 text-sm text-ink">
              <SpeakButton text={chunkText(c)} size="sm" variant="ghost" label={`Hear chunk ${i + 1}`} />
              Chunk {i + 1}
            </span>
          ))}
        </div>
      ) : null}
      <p className="text-sm text-muted">
        <span className="font-display font-extrabold text-skill-ink">Bold words</span> carry the beat. <span className="mx-1 inline-block h-3.5 w-1 rounded-full bg-line-strong align-middle" /> marks a short pause.
      </p>
    </div>
  );
}
