import { useSearchParams } from 'react-router';
import { Calculator, Table2, Target } from 'lucide-react';
import { Mascot } from '@/graphics/art';
import { Page, PageHeader, TabPanel, Tabs } from '@/ui';
import { NeedPanel } from '../components/band/NeedPanel';
import { OverallPanel } from '../components/band/OverallPanel';
import { TablesPanel } from '../components/band/TablesPanel';
import { SourceNote } from '../components/SourceNote';
import { notAffiliated, overallRuleText, scoringSources } from '../logic/facts';

type Tab = 'overall' | 'need' | 'tables';
const isTab = (v: string | null): v is Tab => v === 'overall' || v === 'need' || v === 'tables';

/** `/tools/band-calculator`: overall band with the rounding explained, "what do I need?" and the raw tables. */
export function BandCalculator() {
  const [params, setParams] = useSearchParams();
  const raw = params.get('tab');
  const tab: Tab = isTab(raw) ? raw : 'overall';
  const rule = overallRuleText();

  return (
    <Page title="Band calculator">
      <PageHeader
        back="/tools"
        backLabel="Tools"
        eyebrow="Band calculator"
        eyebrowIcon={Calculator}
        title="Work out your band"
        subtitle="Turn correct answers into bands, see how the overall band is rounded and find the scores you need."
        art={<Mascot mood="think" size={160} className="h-auto w-full" />}
      />

      <Tabs
        id="band-tabs"
        label="Calculator sections"
        variant="pill"
        full
        className="mb-5 max-w-md"
        value={tab}
        onChange={(v) => setParams(v === 'overall' ? {} : { tab: v }, { replace: true })}
        tabs={[
          { value: 'overall', label: 'Overall', icon: Calculator },
          { value: 'need', label: 'Target', icon: Target },
          { value: 'tables', label: 'Tables', icon: Table2 },
        ]}
      />

      <TabPanel tabsId="band-tabs" value="overall" active={tab === 'overall'}>
        <OverallPanel />
      </TabPanel>
      <TabPanel tabsId="band-tabs" value="need" active={tab === 'need'}>
        <NeedPanel />
      </TabPanel>
      <TabPanel tabsId="band-tabs" value="tables" active={tab === 'tables'}>
        <TablesPanel />
      </TabPanel>

      {tab === 'tables' ? null : (
        <SourceNote className="mt-8" title="How the overall band is rounded" sources={scoringSources()}>
          {rule ?? 'The overall band is the average of the four skills, rounded to the nearest half band. An average ending in .25 or .75 rounds up.'}
          {notAffiliated() ? <span className="mt-1 block text-sm text-muted">{notAffiliated()}</span> : null}
        </SourceNote>
      )}
    </Page>
  );
}
