/**
 * Dev gallery for the audio engine (route /dev/audio). Working components on real content, then every fallback
 * state drawn from fixed models. Add `?s=<section>` to show one section: player, pronounce, speaking, report,
 * states-player, states-recorder, states-speak.
 */
import { useEffect, useState, type ReactNode } from 'react';
import { useSearchParams } from 'react-router';
import { AudioLines, Headphones, Mic, MessageSquareText, Moon, PanelsTopLeft, Sun, Volume2 } from 'lucide-react';
import { Badge, Button, Page, PageHeader, SectionTitle, type IconProp } from '@/ui';
import { SkillArt } from '@/graphics/art';
import { getSpeechSupport, loadVoices } from '@/lib/speech';
import { loadListening, manifest, useContent } from '@/content';
import { useProfile } from '@/store';
import { ListeningSection, PronunciationSection, ReportSection, SpeakingSection, useDemoSets } from './LiveSections';
import { PlayerStates, RecorderStates, SpeakButtonStates } from './StateGallery';

type Theme = 'light' | 'dark';

function systemTheme(): Theme {
  try {
    return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  } catch {
    return 'light';
  }
}

/** The gallery's own light/dark switch; it hands the app back its theme on the way out. */
function useGalleryTheme(): [Theme, (t: Theme) => void] {
  const setting = useProfile((s) => s.settings.theme);
  const [theme, setTheme] = useState<Theme>(() => {
    const set = document.documentElement.dataset.theme;
    if (set === 'dark' || set === 'light') return set;
    return setting === 'dark' || setting === 'light' ? setting : systemTheme();
  });
  useEffect(() => {
    const root = document.documentElement;
    const before = root.getAttribute('data-theme');
    return () => {
      if (before === null) root.removeAttribute('data-theme');
      else root.setAttribute('data-theme', before);
    };
  }, []);
  useEffect(() => {
    document.documentElement.dataset.theme = theme;
  }, [theme]);
  return [theme, setTheme];
}

function Section({ id, icon, title, subtitle, children }: { id: string; icon: IconProp; title: string; subtitle: string; children: ReactNode }) {
  return (
    <section id={`audio-${id}`} className="scroll-mt-6 pt-10 first:pt-2">
      <SectionTitle icon={icon} title={title} subtitle={subtitle} />
      {children}
    </section>
  );
}

function SupportStrip() {
  const [support] = useState(getSpeechSupport);
  const [voices, setVoices] = useState<number | null>(null);
  useEffect(() => {
    let alive = true;
    void loadVoices().then((list) => alive && setVoices(list.length));
    return () => {
      alive = false;
    };
  }, []);
  const items = [
    { label: 'Read aloud', ok: support.tts, value: support.tts ? 'Available' : 'Not available' },
    { label: 'English voices', ok: (voices ?? 0) > 0, value: voices === null ? 'Checking' : String(voices) },
    { label: 'Microphone', ok: support.recorder, value: support.recorder ? 'Looks possible' : (support.recorderProblem?.code ?? 'Unavailable') },
    { label: 'Live transcript', ok: support.recogniseWhileRecording, value: support.recogniseWhileRecording ? 'While recording' : support.recognition ? 'Not while recording' : 'Not available' },
    { label: 'Framed page', ok: !support.embedded, value: support.embedded ? 'Yes' : 'No' },
  ];
  return (
    <ul aria-label="What this browser can do" className="grid grid-cols-2 gap-2.5 max-sm:[&>li:last-child]:col-span-2 sm:grid-cols-3 lg:grid-cols-5">
      {items.map((item) => (
        <li key={item.label} className="flex min-w-0 flex-col gap-1 rounded-2xl border border-line bg-surface px-4 py-3 shadow-card">
          <span className="text-xs font-semibold text-muted">{item.label}</span>
          <Badge tone={item.ok ? 'good' : 'warn'} dot className="self-start">
            {item.value}
          </Badge>
        </li>
      ))}
    </ul>
  );
}

export function AudioDemo() {
  const [theme, setTheme] = useGalleryTheme();
  const [params] = useSearchParams();
  const only = params.get('s');
  const show = (id: string) => !only || only === id;
  const sets = useDemoSets();
  const firstSet = sets[0]?.id ?? '';
  const { data: stateSet } = useContent(() => (firstSet ? loadListening(firstSet) : Promise.reject(new Error('No listening sets'))), [firstSet]);
  const prompt = manifest.cueCards[0]?.title ?? 'Describe a teacher who had a strong influence on you.';

  return (
    <Page width="wide" title="Audio engine" className="pb-24">
      <PageHeader
        eyebrow="Engine gallery"
        eyebrowIcon={AudioLines}
        title="Audio engine"
        subtitle={`Listening player, transcripts, pronunciation, the speaking recorder and its report. Running on ${manifest.counts.listeningSets} real listening sets and ${manifest.counts.cueCards} cue cards.`}
        actions={
          <Button variant="outline" icon={theme === 'dark' ? Sun : Moon} onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}>
            {theme === 'dark' ? 'Light theme' : 'Dark theme'}
          </Button>
        }
        art={<SkillArt skill="listening" size={120} />}
      />
      <SupportStrip />

      {show('player') ? (
        <Section id="player" icon={Headphones} title="Listening player" subtitle="ScriptPlayer and TranscriptView on a real set. Practice mode adds controls; exam mode plays once.">
          <ListeningSection />
        </Section>
      ) : null}
      {show('pronounce') ? (
        <Section id="pronounce" icon={Volume2} title="Pronunciation" subtitle="SpeakButton on the first vocabulary deck, in three sizes and three accents.">
          <PronunciationSection />
        </Section>
      ) : null}
      {show('speaking') ? (
        <Section id="speaking" icon={Mic} title="Speaking turn" subtitle="PrepTimer, VoiceRecorder and SpeakingTurnTimer on a Part 2 cue card.">
          <SpeakingSection />
        </Section>
      ) : null}
      {show('report') ? (
        <Section id="report" icon={MessageSquareText} title="Speech report" subtitle="SpeechReport on a learner-style answer, the band 8 model, and with no transcript.">
          <ReportSection />
        </Section>
      ) : null}
      {show('states-player') && stateSet ? (
        <Section id="states-player" icon={PanelsTopLeft} title="Player states" subtitle="Every screen of ScriptPlayer, including the fallbacks, from fixed models.">
          <PlayerStates data={stateSet} />
        </Section>
      ) : null}
      {show('states-recorder') ? (
        <Section id="states-recorder" icon={PanelsTopLeft} title="Recorder states" subtitle="Idle to kept, practice without recording, and each microphone problem.">
          <RecorderStates prompt={prompt} />
        </Section>
      ) : null}
      {show('states-speak') ? (
        <Section id="states-speak" icon={PanelsTopLeft} title="Speak button states" subtitle="Ready, speaking, failed and unsupported, in every size.">
          <SpeakButtonStates />
        </Section>
      ) : null}
    </Page>
  );
}
