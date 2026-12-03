import { useState } from 'react';
import { ArrowRight, Bookmark, BookOpen, Check, Download, Flame, Heart, MousePointerClick, Play, Plus, RotateCw, Settings, Sparkles, Trash2, Volume2 } from 'lucide-react';
import { Badge, Button, Card, IconButton, ProgressBar, toast, type ButtonVariant } from '@/ui';
import { Caption, Row, Section, Specimen } from '../parts';

const VARIANTS: { variant: ButtonVariant; label: string }[] = [
  { variant: 'primary', label: 'Primary' },
  { variant: 'skill', label: 'Skill' },
  { variant: 'soft', label: 'Soft' },
  { variant: 'outline', label: 'Outline' },
  { variant: 'ghost', label: 'Ghost' },
  { variant: 'danger', label: 'Danger' },
];

export function ActionsSection() {
  const [saving, setSaving] = useState(false);
  const [liked, setLiked] = useState(false);
  const save = () => {
    setSaving(true);
    window.setTimeout(() => {
      setSaving(false);
      toast.success('Answers saved');
    }, 1400);
  };

  return (
    <Section id="buttons" icon={MousePointerClick} title="Buttons and cards" blurb="Tactile, springy and hard to miss. One primary action per screen; everything else is quieter.">
      <Specimen title="Button variants" code='variant="primary | skill | soft | outline | ghost | danger"' wide>
        <Row>
          {VARIANTS.map(({ variant, label }) => (
            <Button key={variant} variant={variant}>
              {label}
            </Button>
          ))}
        </Row>
        <Caption>With icons</Caption>
        <Row>
          <Button icon={Play}>Start practice</Button>
          <Button variant="skill" iconRight={ArrowRight}>
            Continue
          </Button>
          <Button variant="soft" icon={RotateCw}>
            Try again
          </Button>
          <Button variant="outline" icon={Download}>
            Export progress
          </Button>
          <Button variant="ghost" icon={Bookmark}>
            Save for later
          </Button>
          <Button variant="danger" icon={Trash2}>
            Reset
          </Button>
        </Row>
        <Caption>Disabled</Caption>
        <Row>
          {VARIANTS.map(({ variant, label }) => (
            <Button key={variant} variant={variant} disabled>
              {label}
            </Button>
          ))}
        </Row>
      </Specimen>

      <Specimen title="Sizes and states" code='size="sm | md | lg" · loading · full · to'>
        <Row>
          <Button size="sm" icon={Check}>
            Small
          </Button>
          <Button size="md" icon={Check}>
            Medium
          </Button>
          <Button size="lg" icon={Check}>
            Large
          </Button>
        </Row>
        <Caption>Loading</Caption>
        <Row>
          <Button loading>Checking</Button>
          <Button variant="soft" loading>
            Loading
          </Button>
          <Button variant="outline" loading={saving} onClick={save} icon={Download}>
            {saving ? 'Saving' : 'Tap to save'}
          </Button>
        </Row>
        <Caption>Full width, and as a link</Caption>
        <div className="space-y-3">
          <Button size="lg" full iconRight={ArrowRight}>
            Check my answers
          </Button>
          <Button variant="outline" full to="/kit" icon={BookOpen}>
            A link with the same look
          </Button>
        </div>
      </Specimen>

      <Specimen title="IconButton" code="label is required">
        <Row>
          <IconButton label="Play audio" icon={Volume2} variant="primary" />
          <IconButton label="Add to deck" icon={Plus} variant="skill" />
          <IconButton label="Bookmark" icon={Bookmark} variant="soft" />
          <IconButton label="Settings" icon={Settings} variant="outline" />
          <IconButton label="More like this" icon={Sparkles} variant="ghost" />
          <IconButton label="Delete" icon={Trash2} variant="danger" />
        </Row>
        <Caption>Sizes, round, toggle</Caption>
        <Row>
          <IconButton label="Small" icon={Play} size="sm" variant="soft" />
          <IconButton label="Medium" icon={Play} size="md" variant="soft" />
          <IconButton label="Large" icon={Play} size="lg" variant="skill" round />
          <IconButton
            label={liked ? 'Remove from favourites' : 'Add to favourites'}
            icon={<Heart fill={liked ? 'currentColor' : 'none'} />}
            variant={liked ? 'soft' : 'outline'}
            round
            aria-pressed={liked}
            onClick={() => setLiked((value) => !value)}
          />
          <IconButton label="Disabled" icon={Settings} variant="outline" disabled />
        </Row>
        <Caption>In a toolbar</Caption>
        <div className="inline-flex items-center gap-1 rounded-2xl border border-line bg-surface-2 p-1">
          <IconButton label="Play audio" icon={Volume2} size="sm" tooltip="bottom" />
          <IconButton label="Bookmark" icon={Bookmark} size="sm" tooltip="bottom" />
          <IconButton label="Download transcript" icon={Download} size="sm" tooltip="bottom" />
          <span aria-hidden="true" className="mx-1 h-5 w-px bg-line-strong" />
          <IconButton label="Settings" icon={Settings} size="sm" tooltip="bottom" />
        </div>
        <p className="mt-4 text-sm text-muted">Hover or focus a button to see its tooltip. The label is also what a screen reader announces, so it is required.</p>
      </Specimen>

      <Specimen title="Card tones" code='tone="surface | soft | skill | gradient"' wide>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <Card tone="surface" padding="sm">
            <p className="font-display [word-spacing:0.06em] font-extrabold text-ink">Surface</p>
            <p className="mt-1 text-sm text-muted">The default raised card for most content.</p>
          </Card>
          <Card tone="soft" padding="sm">
            <p className="font-display [word-spacing:0.06em] font-extrabold text-ink">Soft</p>
            <p className="mt-1 text-sm text-muted">A quiet inset panel inside other cards.</p>
          </Card>
          <Card tone="skill" padding="sm">
            <p className="font-display [word-spacing:0.06em] font-extrabold text-skill-ink">Skill</p>
            <p className="mt-1 text-sm text-muted">Tinted with the current skill colour.</p>
          </Card>
          <Card tone="gradient" padding="sm">
            <p className="font-display [word-spacing:0.06em] font-extrabold">Gradient</p>
            <p className="mt-1 text-sm text-white/90">Bold fill for the hero moment.</p>
          </Card>
        </div>
      </Specimen>

      <Specimen title="Interactive cards" code="interactive · to · onClick · selected" wide>
        <div className="grid gap-4 sm:grid-cols-3">
          <Card to="/kit" className="flex flex-col gap-3">
            <div className="flex items-center justify-between">
              <span className="grid size-11 place-items-center rounded-2xl bg-skill-soft text-skill-ink">
                <BookOpen aria-hidden="true" className="size-5.5" />
              </span>
              <Badge tone="skill">Passage 2</Badge>
            </div>
            <div>
              <p className="font-display [word-spacing:0.06em] text-lg font-extrabold tracking-tight text-ink">The story of silk</p>
              <p className="mt-0.5 text-sm text-muted">13 questions · about 20 minutes</p>
            </div>
            <ProgressBar value={62} size="sm" aria-label="Best score" />
            <p className="text-xs font-medium text-faint">A whole card as a link: hover, focus or tap.</p>
          </Card>
          <Card onClick={() => toast('Card pressed')} tone="skill" className="flex flex-col gap-3">
            <div className="flex items-center justify-between">
              <span className="grid size-11 place-items-center rounded-2xl bg-surface text-skill-ink shadow-card">
                <Sparkles aria-hidden="true" className="size-5.5" />
              </span>
              <Badge tone="gold" icon={Flame}>
                +20 XP
              </Badge>
            </div>
            <div>
              <p className="font-display [word-spacing:0.06em] text-lg font-extrabold tracking-tight text-ink">Daily challenge</p>
              <p className="mt-0.5 text-sm text-muted">Five quick questions, a new set every day.</p>
            </div>
            <p className="mt-auto text-xs font-medium text-faint">A card with onClick acts as a button (Enter or Space).</p>
          </Card>
          <Card selected className="flex flex-col gap-3">
            <div className="flex items-center justify-between">
              <span className="grid size-11 place-items-center rounded-2xl bg-skill-ink text-surface">
                <Check aria-hidden="true" className="size-5.5" strokeWidth={3} />
              </span>
              <Badge tone="good" dot>
                Chosen
              </Badge>
            </div>
            <div>
              <p className="font-display [word-spacing:0.06em] text-lg font-extrabold tracking-tight text-ink">Academic module</p>
              <p className="mt-0.5 text-sm text-muted">For university entry and professional registration.</p>
            </div>
            <p className="mt-auto text-xs font-medium text-faint">The selected state adds a skill ring.</p>
          </Card>
        </div>
      </Specimen>
    </Section>
  );
}
