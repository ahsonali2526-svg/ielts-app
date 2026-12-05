/**
 * Your data: what this device holds, back up (download a JSON file or copy it; in the Android app, save it through
 * the share sheet), restore (from a file or pasted text, checked first and confirmed with a summary) and reset
 * everything (typed confirmation). Everything goes through the `@/store` backup helpers; every browser API is
 * feature-detected in `../logic/browser`, and the phone's own file and share plugins live in `@/lib/native`.
 */
import { useMemo, useRef, useState, type ChangeEvent } from 'react';
import { useNavigate } from 'react-router';
import {
  BookOpen,
  CalendarCheck,
  ClipboardCopy,
  Gem,
  ListChecks,
  ClipboardPaste,
  Download,
  FileUp,
  HardDrive,
  RotateCcw,
  Share2,
  ShieldCheck,
  Sparkles,
  TriangleAlert,
  Upload,
} from 'lucide-react';
import { formatRelative } from '@/lib/dates';
import { isNative } from '@/lib/native/notifications';
import { shareTextFile } from '@/lib/native/share';
import { formatBytes, storageUsage } from '@/lib/storage';
import { backupFileName, exportAll, importAll, resetAll, useGame, useProfile, useProgress, useSrs } from '@/store';
import { Badge, Button, Feedback, Input, Modal, Stat, Textarea, toast } from '@/ui';
import { inspectBackup, plural, restoreLosesProgress, summarise, type BackupSummary } from '../logic/backup';
import { canDownload, copyText, downloadText, readFileText } from '../logic/browser';
import { matchesResetWord, RESET_WORD } from '../logic/format';
import type { SectionMeta } from '../logic/sections';
import { ControlNote, SettingRow, SettingsSection } from '../parts/SettingsCard';

/** The live device, summarised the same way as a backup file, so the two can be compared side by side. */
function useDeviceSummary(): BackupSummary {
  const profile = useProfile((s) => s.profile);
  const attempts = useProgress((s) => s.attempts);
  const xp = useGame((s) => s.xp);
  const badges = useGame((s) => s.badges);
  const days = useGame((s) => s.days);
  const cards = useSrs((s) => s.cards);
  return useMemo(
    () => summarise({ profile: { profile }, progress: { attempts }, game: { xp, badges, days }, srs: { cards } }),
    [profile, attempts, xp, badges, days, cards],
  );
}

function SummaryList({ summary }: { summary: BackupSummary }) {
  const rows = [
    plural(summary.attempts, 'activity', 'activities'),
    `${summary.xp.toLocaleString('en-GB')} XP`,
    plural(summary.words, 'word'),
    plural(summary.badges, 'badge'),
    plural(summary.days, 'day'),
  ];
  return (
    <ul className="flex flex-wrap gap-1.5">
      {rows.map((row) => (
        <li key={row}>
          <Badge tone="neutral">{row}</Badge>
        </li>
      ))}
    </ul>
  );
}

type Pending = { summary: BackupSummary; text: string; source: string };

/** Longest wait for the phone to cancel its reminders after a reset. */
const RESET_WAIT_MS = 3000;

export function DataSection({ meta, index }: { meta: SectionMeta; index: number }) {
  const navigate = useNavigate();
  const device = useDeviceSummary();
  const fileInput = useRef<HTMLInputElement>(null);
  const [usage, setUsage] = useState(() => {
    try {
      return storageUsage();
    } catch {
      return { bytes: 0, keys: 0, mode: 'memory' as const };
    }
  });
  // Inside the Android app a browser download saves nothing (the WebView has no download handler): share instead.
  const [native] = useState(isNative);
  const [downloadable] = useState(() => !native && canDownload());
  const [busy, setBusy] = useState<'download' | 'share' | 'copy' | 'read' | 'restore' | null>(null);
  const [lastBackup, setLastBackup] = useState<'downloaded' | 'maybe' | 'copied' | 'shared' | null>(null);
  const [importError, setImportError] = useState<string | null>(null);
  const [pending, setPending] = useState<Pending | null>(null);
  const [pasteOpen, setPasteOpen] = useState(false);
  const [pasteText, setPasteText] = useState('');
  const [resetOpen, setResetOpen] = useState(false);
  const [resetWord, setResetWord] = useState('');

  const refreshUsage = () => {
    try {
      setUsage(storageUsage());
    } catch {
      /* keep the last reading */
    }
  };

  const copyBackup = async () => {
    setBusy('copy');
    const ok = await copyText(exportAll());
    setBusy(null);
    if (ok) {
      setLastBackup('copied');
      toast.success('Backup copied', { description: 'Paste it into a note or an email to yourself to keep it safe.' });
    } else {
      toast.error('Copy did not work here', { description: 'Your browser blocked the clipboard. Try Download instead.' });
    }
  };

  const downloadBackup = () => {
    setBusy('download');
    const fileName = backupFileName();
    const result = downloadText(exportAll(), fileName);
    setBusy(null);
    if (result === 'downloaded') {
      setLastBackup('downloaded');
      toast.success('Backup downloaded', { description: `Saved as ${fileName}. Keep it somewhere safe.` });
    } else if (result === 'maybe') {
      setLastBackup('maybe');
      toast.info('Backup on its way', {
        description: 'If no file appears, this page may block downloads. Copy the backup instead.',
        action: { label: 'Copy', onClick: () => void copyBackup() },
      });
    } else {
      toast.error('Download is blocked here', { description: 'Copy the backup instead.', action: { label: 'Copy', onClick: () => void copyBackup() } });
    }
  };

  const shareBackup = async () => {
    setBusy('share');
    const fileName = backupFileName();
    const result = await shareTextFile(exportAll(), fileName, 'Cloud Nine backup');
    setBusy(null);
    if (result === 'shared') {
      setLastBackup('shared');
      toast.success('Backup ready', { description: `${fileName} went to the app you picked. Finish saving it there if it asks.` });
    } else if (result === 'cancelled') {
      toast.info('Backup not saved', { description: 'You closed the share sheet. Try again, or copy the backup instead.', action: { label: 'Copy', onClick: () => void copyBackup() } });
    } else {
      toast.error('The backup could not be saved', { description: 'Copy the backup instead.', action: { label: 'Copy', onClick: () => void copyBackup() } });
    }
  };

  /** The main "back up" action for this platform: share on the phone, download in a browser, else copy. */
  const backUp = () => {
    if (native) void shareBackup();
    else if (downloadable) downloadBackup();
    else void copyBackup();
  };

  const check = (text: string, source: string): boolean => {
    const result = inspectBackup(text);
    if (!result.ok) {
      setImportError(result.error);
      return false;
    }
    setImportError(null);
    setPending({ summary: result.summary, text, source });
    return true;
  };

  const onFile = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = ''; // choosing the same file again should still fire
    if (!file) return;
    setBusy('read');
    try {
      const text = await readFileText(file);
      check(text, file.name);
    } catch {
      setImportError('That file could not be read. Choose a backup exported from Cloud Nine.');
    } finally {
      setBusy(null);
    }
  };

  const restore = () => {
    if (!pending) return;
    setBusy('restore');
    const result = importAll(pending.text);
    setBusy(null);
    if (!result.ok) {
      setPending(null);
      setImportError(result.error ?? 'That backup could not be restored.');
      return;
    }
    setPending(null);
    setPasteOpen(false);
    setPasteText('');
    refreshUsage();
    const name = pending.summary.name;
    toast.success(name ? `Welcome back, ${name}` : 'Welcome back', { description: 'Your progress is restored on this device.', icon: <Sparkles /> });
  };

  const [resetting, setResetting] = useState(false);
  const reset = async () => {
    if (!matchesResetWord(resetWord) || resetting) return;
    setResetting(true);
    // Wait for the phone to cancel its reminders before moving on (never more than a few seconds).
    await Promise.race([resetAll(), new Promise<void>((done) => setTimeout(done, RESET_WAIT_MS))]);
    setResetting(false);
    setResetOpen(false);
    setResetWord('');
    toast.success('Fresh start', { description: 'Everything is cleared. Let us set things up again.' });
    navigate('/welcome', { replace: true });
  };

  const empty = device.attempts === 0 && device.xp === 0 && device.words === 0;
  const losing = pending ? restoreLosesProgress(pending.summary, device) : false;

  return (
    <SettingsSection meta={meta} index={index}>
      <SettingRow stacked title="On this device" description={native ? 'No account, no cloud. Your progress lives on this phone only.' : 'No account, no cloud. Your progress lives in this browser only.'}>
        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
          <Stat icon={ListChecks} tone="brand" label="Activities" value={device.attempts.toLocaleString('en-GB')} />
          <Stat icon={Gem} tone="gold" label="XP" value={device.xp.toLocaleString('en-GB')} />
          <Stat icon={BookOpen} tone="info" label="Words started" value={device.words.toLocaleString('en-GB')} />
          <Stat icon={CalendarCheck} tone="good" label="Days practised" value={device.days.toLocaleString('en-GB')} />
        </div>
        <ControlNote icon={usage.mode === 'memory' ? <TriangleAlert /> : <HardDrive />} tone={usage.mode === 'memory' ? 'warn' : 'muted'}>
          {usage.mode === 'memory'
            ? 'This browser is not saving anything (private mode or blocked storage). Download a backup before you close the tab.'
            : `Using ${formatBytes(usage.bytes)} of browser storage.`}
        </ControlNote>
      </SettingRow>

      <SettingRow title="Back up" description="Save a file you can restore on this or another device.">
        <div className="flex flex-col gap-2.5 sm:flex-row sm:flex-wrap">
          {native ? (
            <Button variant="primary" icon={Share2} loading={busy === 'share'} onClick={() => void shareBackup()}>
              Save or share backup
            </Button>
          ) : null}
          {downloadable ? (
            <Button variant="primary" icon={Download} loading={busy === 'download'} onClick={downloadBackup}>
              Download backup
            </Button>
          ) : null}
          <Button variant={downloadable || native ? 'outline' : 'primary'} icon={ClipboardCopy} loading={busy === 'copy'} onClick={() => void copyBackup()}>
            Copy to clipboard
          </Button>
        </div>
        {lastBackup ? (
          <ControlNote icon={<ShieldCheck />} tone="good" className="animate-pop">
            {lastBackup === 'copied'
              ? 'Copied. Paste it somewhere safe.'
              : lastBackup === 'downloaded'
                ? 'Backup saved. Nice one.'
                : lastBackup === 'shared'
                  ? 'Backup handed over. Check it arrived where you sent it.'
                  : 'Download started. If nothing appeared, use Copy.'}
          </ControlNote>
        ) : (
          <ControlNote>
            {empty
              ? 'Nothing to back up yet. Come back after some practice.'
              : native
                ? 'Save it to Files, Drive or a chat with yourself. A good habit before a new phone.'
                : 'A good habit before a new phone or clearing your browser.'}
          </ControlNote>
        )}
      </SettingRow>

      <SettingRow title="Restore" description="Bring back progress from a backup. You will see what is inside before anything changes.">
        {/* On the phone any file type is offered: backups saved through chat apps often lose their JSON type. */}
        <input ref={fileInput} type="file" accept={native ? undefined : '.json,application/json,text/plain'} className="sr-only" tabIndex={-1} aria-hidden="true" onChange={(e) => void onFile(e)} />
        <div className="flex flex-col gap-2.5 sm:flex-row sm:flex-wrap">
          <Button variant="soft" icon={FileUp} loading={busy === 'read'} onClick={() => fileInput.current?.click()}>
            Choose a backup file
          </Button>
          <Button
            variant="ghost"
            icon={ClipboardPaste}
            onClick={() => {
              setImportError(null);
              setPasteOpen(true);
            }}
          >
            Paste backup text
          </Button>
        </div>
        {importError && !pasteOpen ? (
          <div className="mt-3">
            <Feedback state="wrong" title="That did not work">
              {importError}
            </Feedback>
          </div>
        ) : null}
      </SettingRow>

      <SettingRow title="Start again" description="Clear every score, word, badge and reminder on this device. This cannot be undone.">
        <Button variant="danger" icon={RotateCcw} onClick={() => setResetOpen(true)}>
          Reset all progress
        </Button>
      </SettingRow>

      {/* Paste a backup (for browsers or frames where files cannot be chosen). */}
      <Modal
        open={pasteOpen && !pending}
        onClose={() => setPasteOpen(false)}
        title="Paste a backup"
        description="Paste the text you copied from Cloud Nine."
        icon={ClipboardPaste}
        footer={
          <>
            <Button variant="outline" onClick={() => setPasteOpen(false)}>
              Cancel
            </Button>
            <Button icon={Upload} disabled={pasteText.trim() === ''} onClick={() => check(pasteText, 'Pasted text')}>
              Check backup
            </Button>
          </>
        }
      >
        <Textarea
          label="Backup text"
          rows={6}
          value={pasteText}
          data-autofocus
          spellCheck={false}
          onValueChange={(text) => {
            setPasteText(text);
            setImportError(null);
          }}
          error={importError ?? undefined}
          inputClassName="font-mono text-sm"
        />
      </Modal>

      {/* Confirm a restore: what is in the file, compared with what is here now. */}
      <Modal
        open={pending !== null}
        onClose={() => setPending(null)}
        title="Restore this backup?"
        description={pending ? `${pending.source}${pending.summary.exportedAt ? `, saved ${formatRelative(pending.summary.exportedAt)}` : ''}` : undefined}
        icon={Upload}
        iconTone={losing ? 'warn' : 'skill'}
        footer={
          <>
            <Button variant="outline" onClick={() => setPending(null)}>
              Keep what I have
            </Button>
            <Button data-autofocus icon={Upload} loading={busy === 'restore'} onClick={restore}>
              Restore backup
            </Button>
          </>
        }
      >
        {pending ? (
          <div className="flex flex-col gap-4">
            <div>
              <p className="mb-2 text-sm font-semibold text-muted">In the backup{pending.summary.name ? ` (${pending.summary.name})` : ''}</p>
              <SummaryList summary={pending.summary} />
            </div>
            <div>
              <p className="mb-2 text-sm font-semibold text-muted">On this device now</p>
              <SummaryList summary={device} />
            </div>
            {losing ? (
              <Feedback state="wrong" title="Heads up">
                The backup has less progress than this device. Restoring replaces what is here. Download a backup first if you want to keep it.
              </Feedback>
            ) : (
              <Feedback state="info" title="What happens">
                Your profile, scores, words, badges, reminders and preferences are replaced with the backup.
              </Feedback>
            )}
          </div>
        ) : null}
      </Modal>

      {/* Reset, behind a typed word. */}
      <Modal
        open={resetOpen}
        onClose={() => {
          setResetOpen(false);
          setResetWord('');
        }}
        role="alertdialog"
        size="sm"
        title="Reset all progress?"
        description="Every score, word, badge, setting and reminder on this device goes. This cannot be undone."
        icon={TriangleAlert}
        iconTone="bad"
        footer={
          <>
            <Button
              variant="outline"
              onClick={() => {
                setResetOpen(false);
                setResetWord('');
              }}
            >
              Cancel
            </Button>
            <Button variant="danger" icon={RotateCcw} disabled={!matchesResetWord(resetWord)} loading={resetting} onClick={() => void reset()}>
              Reset everything
            </Button>
          </>
        }
      >
        <form
          className="flex flex-col gap-3"
          onSubmit={(event) => {
            event.preventDefault();
            void reset();
          }}
        >
          {!empty ? (
            <Button variant="soft" icon={native ? Share2 : Download} loading={busy === 'share' || busy === 'download'} onClick={backUp}>
              {native ? 'Save a backup first' : downloadable ? 'Download a backup first' : 'Copy a backup first'}
            </Button>
          ) : null}
          <Input
            label={
              <>
                Type <strong className="font-bold text-ink">{RESET_WORD}</strong> to confirm
              </>
            }
            value={resetWord}
            data-autofocus
            autoComplete="off"
            autoCapitalize="characters"
            spellCheck={false}
            onValueChange={setResetWord}
          />
        </form>
      </Modal>
    </SettingsSection>
  );
}
