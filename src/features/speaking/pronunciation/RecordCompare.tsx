/**
 * Record yourself saying a line, then compare: your take beside the model voice (normal and slow). Used by the
 * tongue twister and shadowing tabs; works without a microphone ("practise without recording").
 */
import { Snail } from 'lucide-react';
import { SpeakButton, VoiceRecorder } from '@/engine/audio';
import { Card } from '@/ui';
import { TakePlayer } from '../components/TakePlayer';
import { useTakes } from '../hooks/useTakes';

export function RecordCompare({ id, text, maxSeconds = 20, onKept }: { id: string; text: string; maxSeconds?: number; onKept?: () => void }) {
  const { takes, keep } = useTakes();
  const take = takes[id];
  return (
    <div className="flex flex-col gap-4">
      <VoiceRecorder
        key={id}
        maxSeconds={maxSeconds}
        minSeconds={Math.min(4, maxSeconds - 1)}
        autoTranscribe={false}
        onRecorded={(r) => {
          keep(id, r);
          onKept?.();
        }}
      />
      {take ? (
        <Card tone="soft" padding="sm" className="flex flex-col gap-3 animate-rise">
          <p className="font-display text-sm font-extrabold text-ink">Compare</p>
          <TakePlayer take={take} label="You" />
          <div className="flex items-center gap-3 rounded-2xl border border-line bg-surface px-3 py-2.5">
            <SpeakButton text={text} label="Hear the model" variant="solid" />
            <SpeakButton text={text} label="Hear the model slowly" rate={0.7} />
            <span className="flex items-center gap-1.5 text-sm font-semibold text-ink">
              Model voice <Snail aria-hidden="true" className="size-4 text-muted" /> <span className="font-normal text-muted">(second button is slow)</span>
            </span>
          </div>
        </Card>
      ) : null}
    </div>
  );
}
