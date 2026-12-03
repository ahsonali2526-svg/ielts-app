/** /writing/samples: every band-sample set, filterable by kind of answer and topic. */
import { Layers } from 'lucide-react';
import { manifest } from '@/content';
import { SkillArt } from '@/graphics/art';
import { Page, PageHeader } from '@/ui';
import { SampleBrowser } from './browsers';
import { hubRoute } from './labels';
import { MarkingStrip } from './MarkingStrip';

export function SamplesScreen() {
  const n = manifest.bandSamples.length;
  return (
    <Page skill="writing" title="Band samples">
      <PageHeader
        back={hubRoute('samples')}
        backLabel="Writing"
        eyebrow="Writing"
        eyebrowIcon={Layers}
        title="Band samples"
        subtitle={
          n
            ? `${n} questions, each answered at three levels with examiner-style notes. See exactly what lifts an answer from one band to the next.`
            : 'The same question answered at three levels, with notes on what lifts each one.'
        }
        art={<SkillArt skill="writing" size={160} className="h-auto w-full" />}
      />
      <SampleBrowser />
      <MarkingStrip className="mt-12 sm:mt-14" />
    </Page>
  );
}
