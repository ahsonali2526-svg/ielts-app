import { useState } from 'react';
import { ArrowRight, BookOpen, Bookmark, MessageSquare, Plus, Search } from 'lucide-react';
import { Button, Card, EmptyState, ErrorState, Feedback, Segmented, Skeleton, Spinner, toast } from '@/ui';
import { Caption, DemoCloud, Row, Section, Specimen } from '../parts';

export function StatesSection() {
  const [loading, setLoading] = useState(true);
  const [replay, setReplay] = useState(0);

  return (
    <Section id="states" icon={MessageSquare} title="Feedback and states" blurb="What the learner sees after answering, while waiting, when a list is empty and when something goes wrong.">
      <Specimen title="Feedback" code='<Feedback state="correct | wrong | info" title>' wide>
        <div key={replay} className="grid gap-3 lg:grid-cols-2">
          <Feedback
            state="correct"
            action={
              <Button variant="soft" size="sm" iconRight={ArrowRight} className="skill-reading">
                Continue
              </Button>
            }
          >
            The writer says the trade <em>"flourished for centuries"</em>, which matches the statement.
          </Feedback>
          <Feedback
            state="wrong"
            action={
              <Button variant="outline" size="sm">
                See why
              </Button>
            }
          >
            The answer is <strong>NOT GIVEN</strong>. The passage mentions prices but never compares them.
          </Feedback>
          <Feedback state="info" title="Examiner tip">
            In Task 1, describe the main trends first. You do not need to give your opinion.
          </Feedback>
          <div className="space-y-3">
            <Feedback state="correct" title="Perfect: 5 out of 5" />
            <Feedback state="wrong" title="Check your spelling" />
          </div>
        </div>
        <Row className="mt-4">
          <Button size="sm" variant="ghost" onClick={() => setReplay((value) => value + 1)}>
            Replay the pop-in
          </Button>
          <span className="text-sm text-muted">Each banner pairs its colour with an icon and a word.</span>
        </Row>
      </Specimen>

      <Specimen title="Skeleton and Spinner" code='<Skeleton variant="block | text | circle | card" />' wide>
        <div className="grid gap-6 lg:grid-cols-3">
          <div>
            <div className="mb-4 flex items-center justify-between gap-3">
              <p className="text-sm font-semibold text-ink">While content loads</p>
              <Segmented size="sm" label="Loading state" value={loading ? 'loading' : 'loaded'} onChange={(value) => setLoading(value === 'loading')} options={[{ value: 'loading', label: 'Loading' }, { value: 'loaded', label: 'Loaded' }]} />
            </div>
            {loading ? (
              <div className="space-y-4" aria-busy="true">
                <div className="flex items-center gap-3">
                  <Skeleton variant="circle" />
                  <div className="flex-1">
                    <Skeleton variant="text" lines={2} />
                  </div>
                </div>
                <Skeleton className="h-24 rounded-2xl" />
                <Skeleton variant="text" lines={2} />
              </div>
            ) : (
              <div className="space-y-4">
                <div className="flex items-center gap-3">
                  <span className="grid size-12 shrink-0 place-items-center rounded-full bg-skill-soft text-skill-ink">
                    <BookOpen aria-hidden="true" className="size-6" />
                  </span>
                  <div>
                    <p className="font-display [word-spacing:0.06em] font-extrabold text-ink">The story of silk</p>
                    <p className="text-sm text-muted">Academic Reading · Passage 2</p>
                  </div>
                </div>
                <div className="grid h-24 place-items-center rounded-2xl bg-linear-to-br from-skill-from to-skill-to font-display [word-spacing:0.06em] text-lg font-extrabold text-white">13 questions</div>
                <p className="text-sm leading-relaxed text-muted">Silk was first produced in China, where the method was kept secret.</p>
              </div>
            )}
          </div>
          <div>
            <p className="mb-4 flex h-8 items-center text-sm font-semibold text-ink">A whole placeholder card</p>
            <Skeleton variant="card" />
          </div>
          <div>
            <p className="mb-4 flex h-8 items-center text-sm font-semibold text-ink">Spinner sizes and colours</p>
            <Row className="gap-5">
              <Spinner size="xs" />
              <Spinner size="sm" />
              <Spinner size="md" />
              <Spinner size="lg" />
              <Spinner size="md" className="text-good" label="Saving" />
              <Spinner size="md" className="text-muted" />
            </Row>
            <Card tone="soft" padding="sm" className="mt-5 flex items-center gap-3">
              <Spinner size="sm" label={null} />
              <p className="text-[0.9375rem] font-medium text-ink">Loading your passage</p>
            </Card>
            <Button className="mt-3" full variant="soft" loading>
              Checking answers
            </Button>
          </div>
        </div>
      </Specimen>

      <Specimen title="EmptyState" code="art | icon · title · body · action">
        <EmptyState art={<DemoCloud />} title="No mistakes to review" body="When you get a question wrong, it lands here so you can try it again later." action={<Button icon={BookOpen}>Practise reading</Button>} />
        <Caption>With an icon, compact, no outline</Caption>
        <div className="grid gap-3 sm:grid-cols-2">
          <EmptyState compact icon={Bookmark} title="No saved words yet" body="Tap the bookmark on any word to keep it." />
          <EmptyState compact outlined={false} icon={Search} title="Nothing matches" body="Try a shorter search." action={<Button size="sm" variant="soft" icon={Plus}>Clear filters</Button>} />
        </div>
      </Specimen>

      <Specimen title="ErrorState" code="title · message · error · onRetry · back">
        <ErrorState onRetry={() => toast.info('Trying again')} back="/kit" backLabel="Back to the kit" />
        <Caption>Compact, with the caught error shown in small print</Caption>
        <ErrorState compact title="We could not find that test" message="It may have been renamed. Choose another from the list." error={new Error('Unknown reading id "ac-t99-p9"')} back />
      </Specimen>
    </Section>
  );
}
