import { useState } from 'react';
import { Bell, Flag, Layers, LogOut, PartyPopper, Settings2, Sparkles, Trash2, Undo2, Zap } from 'lucide-react';
import { Button, Checkbox, ConfirmDialog, IconButton, Input, Modal, Sheet, Slider, Switch, Tooltip, toast, useConfirm, type ModalProps } from '@/ui';
import { Caption, Row, Section, Specimen } from '../parts';

type ModalSize = NonNullable<ModalProps['size']>;

function XpToast({ onClose }: { onClose: () => void }) {
  return (
    <div className="skill-brand flex items-center gap-3 rounded-2xl bg-linear-to-br from-skill-from to-skill-to p-3.5 text-white shadow-glow">
      <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-on-brand/20">
        <Zap aria-hidden="true" className="size-5" fill="currentColor" />
      </span>
      <div className="min-w-0 flex-1">
        <p className="font-display [word-spacing:0.06em] text-base font-extrabold leading-tight">+50 XP</p>
        <p className="text-sm text-white/90">Perfect score on Passage 2.</p>
      </div>
      <button type="button" onClick={onClose} className="rounded-xl bg-on-brand/20 px-3 py-2 font-display [word-spacing:0.06em] text-sm font-bold transition-colors hover:bg-on-brand/30">
        Nice
      </button>
    </div>
  );
}

export function OverlaysSection() {
  const confirm = useConfirm();
  const [modal, setModal] = useState<ModalSize | null>(null);
  const [nested, setNested] = useState(false);
  const [locked, setLocked] = useState(false);
  const [sheet, setSheet] = useState<'auto' | 'bottom' | 'right' | null>(null);
  const [declarative, setDeclarative] = useState(false);
  const [busy, setBusy] = useState(false);
  const [rate, setRate] = useState(1);
  const [hints, setHints] = useState(true);
  const [answer, setAnswer] = useState<string | null>(null);

  const askToLeave = async () => {
    const ok = await confirm({ title: 'Leave this test?', message: 'Your answers so far are saved, and you can pick up where you left off.', confirmLabel: 'Leave', cancelLabel: 'Keep going' });
    setAnswer(ok ? 'You chose to leave.' : 'You chose to keep going.');
  };
  const askToReset = async () => {
    const ok = await confirm({ title: 'Reset all progress?', message: 'This removes your scores, streak and saved words on this device. It cannot be undone.', confirmLabel: 'Reset everything', tone: 'danger', icon: Trash2 });
    if (ok) toast.success('Progress reset', { description: 'Only in this demo, nothing was deleted.' });
    setAnswer(ok ? 'Reset confirmed.' : 'Reset cancelled.');
  };
  const runDeclarative = () => {
    setBusy(true);
    window.setTimeout(() => {
      setBusy(false);
      setDeclarative(false);
      toast.success('Question flagged for review');
    }, 1200);
  };

  return (
    <Section id="overlays" icon={Layers} title="Overlays" blurb="Modals, sheets, confirmations, tooltips and toasts: focus-safe, Esc-friendly, and animated in and out.">
      <Specimen title="Modal" code="open · onClose · title · footer · size">
        <Row>
          {(['sm', 'md', 'lg', 'xl'] as const).map((size) => (
            <Button key={size} variant="outline" onClick={() => setModal(size)}>
              Open {size}
            </Button>
          ))}
          <Button variant="soft" onClick={() => setLocked(true)}>
            Must answer
          </Button>
        </Row>
        <p className="mt-4 text-sm text-muted">Focus moves into the dialog and returns to the button on close. Tab stays inside, Esc and the backdrop close it, and the page behind does not scroll.</p>
        <Modal
          open={modal !== null}
          onClose={() => setModal(null)}
          size={modal ?? 'md'}
          icon={Sparkles}
          title="Ready for a quick check?"
          description="Ten mixed questions, about five minutes. Your result updates your estimated band."
          footer={
            <>
              <Button variant="outline" onClick={() => setModal(null)}>
                Not now
              </Button>
              <Button onClick={() => setModal(null)} data-autofocus="">
                Start the check
              </Button>
            </>
          }
        >
          <div className="space-y-4">
            <Input label="Your name" placeholder="How should Nimbus greet you?" />
            <Checkbox label="Show hints while I practise" defaultChecked />
            <Button variant="ghost" size="sm" onClick={() => setNested(true)}>
              Open a second dialog on top
            </Button>
          </div>
        </Modal>
        <Modal open={nested} onClose={() => setNested(false)} size="sm" title="Stacked dialog" description="Esc closes only the top dialog. Focus returns to the one beneath.">
          <Button full variant="soft" onClick={() => setNested(false)}>
            Close this one
          </Button>
        </Modal>
        <Modal
          open={locked}
          onClose={() => setLocked(false)}
          dismissable={false}
          hideClose
          size="sm"
          icon={Flag}
          iconTone="warn"
          title="Time is up"
          description="This dialog cannot be dismissed with Esc or the backdrop: the learner must choose."
          footer={
            <Button full onClick={() => setLocked(false)}>
              See my results
            </Button>
          }
        />
      </Specimen>

      <Specimen title="Sheet" code='side="auto | bottom | right"'>
        <Row>
          <Button variant="outline" icon={Settings2} onClick={() => setSheet('auto')}>
            Open sheet
          </Button>
          <Button variant="soft" onClick={() => setSheet('bottom')}>
            Bottom
          </Button>
          <Button variant="soft" onClick={() => setSheet('right')}>
            Right
          </Button>
        </Row>
        <p className="mt-4 text-sm text-muted">A bottom sheet on phones (drag the handle down to close) and a side panel on desktop. Good for settings, transcripts and question palettes.</p>
        <Sheet
          open={sheet !== null}
          onClose={() => setSheet(null)}
          side={sheet ?? 'auto'}
          title="Audio settings"
          description="Changes apply straight away."
          footer={
            <Button full onClick={() => setSheet(null)}>
              Done
            </Button>
          }
        >
          <div className="space-y-5">
            <Slider label="Speaking rate" value={rate} onChange={setRate} min={0.7} max={1.2} step={0.05} format={(value) => `${value.toFixed(2)}×`} minLabel="Slower" maxLabel="Faster" />
            <Switch label="Show hints" description="Small tips under each question." checked={hints} onChange={setHints} />
            <Input label="Voice search" placeholder="Type an accent, e.g. British" />
          </div>
        </Sheet>
      </Specimen>

      <Specimen title="ConfirmDialog, useConfirm" code="await confirm({ title })">
        <Row>
          <Button variant="outline" icon={LogOut} onClick={() => void askToLeave()}>
            Leave test
          </Button>
          <Button variant="danger" icon={Trash2} onClick={() => void askToReset()}>
            Reset progress
          </Button>
          <Button variant="soft" icon={Flag} onClick={() => setDeclarative(true)}>
            Declarative
          </Button>
        </Row>
        <p className="mt-4 min-h-6 text-sm font-medium text-muted" aria-live="polite">
          {answer ?? 'The promise resolves to true or false. For danger, Cancel is focused first.'}
        </p>
        <ConfirmDialog
          open={declarative}
          title="Flag this question?"
          message="Flagged questions appear in your review list after the test."
          confirmLabel="Flag it"
          tone="skill"
          icon={Flag}
          busy={busy}
          onConfirm={runDeclarative}
          onCancel={() => setDeclarative(false)}
        />
      </Specimen>

      <Specimen title="Tooltip" code="<Tooltip content side>…</Tooltip>">
        <Row>
          {(['top', 'right', 'bottom', 'left'] as const).map((side) => (
            <Tooltip key={side} content={`Tooltip on the ${side}`} side={side}>
              <Button variant="outline" size="sm">
                {side}
              </Button>
            </Tooltip>
          ))}
          <Tooltip content="Up to two streak freezes protect your streak when you miss a day.">
            <button type="button" className="rounded-lg text-sm font-semibold text-skill-ink underline decoration-dotted underline-offset-4">
              What is a streak freeze?
            </button>
          </Tooltip>
          <IconButton label="Notifications" icon={Bell} variant="soft" />
        </Row>
        <p className="mt-4 text-sm text-muted">Shown on hover and on keyboard focus, hidden with Esc. It is positioned in a portal, flips at screen edges and never moves the layout.</p>
      </Specimen>

      <Specimen title="Toast" code="toast.success(title, { description, action })" wide>
        <Row>
          <Button variant="outline" onClick={() => toast.success('Word added to your deck', { description: '"meticulous" will come up for review tomorrow.' })}>
            Success
          </Button>
          <Button variant="outline" onClick={() => toast.info('Tip: read the questions before the passage')}>
            Info
          </Button>
          <Button variant="outline" onClick={() => toast.error('Could not start the microphone', { description: 'Check the browser permission and try again.' })}>
            Error
          </Button>
          <Button variant="outline" icon={Undo2} onClick={() => toast('Answer cleared', { action: { label: 'Undo', onClick: () => toast.success('Answer restored') } })}>
            With action
          </Button>
          <Button variant="skill" icon={PartyPopper} onClick={() => toast.custom(({ dismiss }) => <XpToast onClose={dismiss} />, { duration: 6000 })}>
            Custom
          </Button>
          <Button variant="ghost" onClick={() => toast.dismiss()}>
            Dismiss all
          </Button>
        </Row>
        <Caption>Behaviour</Caption>
        <p className="text-sm text-muted">Toasts stack (four at most), close by themselves, pause while you hover, and can be swiped away or closed with the x. They are announced politely to screen readers; errors are announced at once.</p>
      </Specimen>
    </Section>
  );
}
