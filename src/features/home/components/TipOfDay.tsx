/** Tip of the day from the tips packs (the same tip all day), with "Another tip" to browse the rest. */
import { useMemo, useState } from 'react';
import { Lightbulb, RefreshCw } from 'lucide-react';
import { manifest, loadTips, useContent, type TipItem } from '@/content';
import { Mascot } from '@/graphics/art';
import { Badge, Button, Card, ErrorState, Skeleton, SkillScope, type SkillScopeKey } from '@/ui';
import { tipOfDay } from '../logic/dashboard';

const TIP_SKILL: Record<TipItem['skill'], { scope: SkillScopeKey; label: string }> = {
  listening: { scope: 'listening', label: 'Listening' },
  reading: { scope: 'reading', label: 'Reading' },
  writing: { scope: 'writing', label: 'Writing' },
  speaking: { scope: 'speaking', label: 'Speaking' },
  vocabulary: { scope: 'vocabulary', label: 'Vocabulary' },
  grammar: { scope: 'grammar', label: 'Grammar' },
  mindset: { scope: 'brand', label: 'Mindset' },
};

export function TipOfDay({ day }: { day: string }) {
  const [retry, setRetry] = useState(0);
  const [offset, setOffset] = useState(0);
  const hasTips = manifest.tips.length > 0;
  const { data, loading, error } = useContent(() => (hasTips ? loadTips() : Promise.resolve([])), [hasTips, retry]);
  const items = useMemo(() => (data ?? []).flatMap((pack) => pack.items), [data]);
  const tip = tipOfDay(items, day, offset);

  if (!hasTips) return null;
  if (!loading && !error && !tip) return null;
  const skill = tip ? TIP_SKILL[tip.skill] : TIP_SKILL.mindset;

  return (
    <SkillScope skill={skill.scope} as="section" aria-label="Tip of the day">
      <Card tone="soft" className="relative">
        <div className="flex items-start gap-4">
          <Mascot mood="think" size={64} className="-ml-1 shrink-0" />
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <Badge tone="gold" icon={Lightbulb}>{offset === 0 ? 'Tip of the day' : 'Another tip'}</Badge>
              {tip ? <Badge tone="skill" size="sm">{skill.label}</Badge> : null}
            </div>
            {loading ? (
              <Skeleton variant="text" lines={3} className="mt-3" aria-busy="true" />
            ) : error || !tip ? (
              <ErrorState compact className="mt-2" title="Tips did not load" error={error} onRetry={() => setRetry((n) => n + 1)} />
            ) : (
              <p key={tip.id} className="mt-2.5 text-pretty text-[0.9375rem] leading-relaxed text-ink animate-rise">
                {tip.text}
              </p>
            )}
          </div>
        </div>
        {tip && items.length > 1 ? (
          <div className="mt-3 flex justify-end">
            <Button variant="ghost" size="sm" icon={RefreshCw} onClick={() => setOffset((n) => n + 1)}>
              Another tip
            </Button>
          </div>
        ) : null}
      </Card>
    </SkillScope>
  );
}
