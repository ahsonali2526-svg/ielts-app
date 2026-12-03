import { useSearchParams } from 'react-router';
import { Globe2, Landmark, Layers, Leaf, ListChecks } from 'lucide-react';
import { EmptyArt, Mascot } from '@/graphics/art';
import { Page, PageHeader, TabPanel, Tabs, EmptyState } from '@/ui';
import { AustraliaPanel, CefrPanel, ClbPanel } from '../components/req/LevelPanels';
import { RequirementList } from '../components/req/RequirementList';
import { SourceNote } from '../components/SourceNote';
import { requirementRows } from '../logic/facts';

type Tab = 'list' | 'canada' | 'australia' | 'cefr';
const TABS: readonly Tab[] = ['list', 'canada', 'australia', 'cefr'];
const isTab = (v: string | null): v is Tab => TABS.some((t) => t === v);

/** `/tools/requirements`: what universities, regulators and visas ask for, plus the CLB and CEFR tables. */
export function Requirements() {
  const [params, setParams] = useSearchParams();
  const raw = params.get('tab');
  const tab: Tab = isTab(raw) ? raw : 'list';
  const rows = requirementRows();

  return (
    <Page skill="vocabulary" title="Score requirements">
      <PageHeader
        back="/tools"
        backLabel="Tools"
        eyebrow="Score requirements"
        eyebrowIcon={Landmark}
        title="What band do you need?"
        subtitle="Typical scores for universities, professions and visas, plus Canada's CLB, Australia's levels and CEFR."
        art={<Mascot mood="read" size={160} className="h-auto w-full" />}
      />

      <SourceNote className="mb-6" title="Always check the official source">
        Requirements change and differ by course and visa. Use these figures to plan, then confirm on the page of your university, regulator or visa.
      </SourceNote>

      <Tabs
        id="req-tabs"
        label="Requirement sections"
        className="mb-5"
        value={tab}
        onChange={(v) => setParams(v === 'list' ? {} : { tab: v }, { replace: true })}
        tabs={[
          { value: 'list', label: 'Explorer', icon: ListChecks, count: rows.length },
          { value: 'canada', label: 'Canada CLB', icon: Leaf },
          { value: 'australia', label: 'Australia', icon: Globe2 },
          { value: 'cefr', label: 'CEFR', icon: Layers },
        ]}
      />

      <TabPanel tabsId="req-tabs" value="list" active={tab === 'list'}>
        {rows.length === 0 ? (
          <EmptyState art={<EmptyArt kind="no-content" size={150} />} title="Requirements are on their way" body="The list is being re-checked. The CLB and CEFR tables may still be ready in the other tabs." />
        ) : (
          <RequirementList rows={rows} />
        )}
      </TabPanel>
      <TabPanel tabsId="req-tabs" value="canada" active={tab === 'canada'}>
        <ClbPanel />
      </TabPanel>
      <TabPanel tabsId="req-tabs" value="australia" active={tab === 'australia'}>
        <AustraliaPanel />
      </TabPanel>
      <TabPanel tabsId="req-tabs" value="cefr" active={tab === 'cefr'}>
        <CefrPanel />
      </TabPanel>
    </Page>
  );
}
