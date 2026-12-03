/**
 * After the long turn: play the talk back, the SpeechReport (time, pauses, and the full analysis when there is a
 * transcript), the band 8 sample talk with its highlights, the card's vocabulary and the follow-up question.
 */
import { ArrowRight, MessageCircleQuestion, RotateCcw } from "lucide-react";
import { SpeakButton, SpeechReport } from "@/engine/audio";
import { ModelAnswer } from "@/engine/writing";
import type { CueCard } from "@/content";
import { Button, Card, SectionTitle } from "@/ui";
import { TakePlayer } from "../components/TakePlayer";
import type { StoredTake } from "../hooks/useTakes";

export interface ReviewStageProps {
  card: CueCard;
  take: StoredTake | undefined;
  onRetry: () => void;
  onNext: () => void;
}

export function ReviewStage({ card, take, onRetry, onNext }: ReviewStageProps) {
  return (
    <div className="flex flex-col gap-6">
      <Card className="flex flex-col gap-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="font-display text-xl font-extrabold tracking-tight text-ink">
            Your talk
          </h2>
          <Button size="sm" variant="soft" icon={RotateCcw} onClick={onRetry}>
            Try the talk again
          </Button>
        </div>
        {take ? (
          <TakePlayer take={take} label="Your long turn" part={2} />
        ) : (
          <p className="text-sm text-muted">No talk yet.</p>
        )}
      </Card>

      {take ? (
        <SpeechReport
          transcript={take.transcript}
          seconds={take.seconds}
          target={2}
          activity={take.activity}
        />
      ) : null}

      <section aria-label="Sample talk" className="flex flex-col gap-3">
        <SectionTitle
          title="Compare with a strong talk"
          subtitle="A band 8 answer. Tap a highlight to see why it works, and listen to the rhythm."
          action={
            <SpeakButton
              text={card.sample}
              label="Listen to the sample talk"
              variant="solid"
            />
          }
        />
        <ModelAnswer
          text={card.sample}
          highlights={card.highlights.map((h) => ({
            ...h,
            tone: "model" as const,
          }))}
          vocabulary={card.vocabulary}
          band={8}
          title="Sample talk"
          note="Borrow the shape and the phrases, not the whole story. Examiners notice memorised talks."
        />
      </section>

      {card.followUps.length > 0 ? (
        <Card tone="skill" className="flex flex-col gap-3">
          <p className="flex items-center gap-2 font-display text-sm font-extrabold tracking-wide text-skill-ink uppercase">
            <MessageCircleQuestion aria-hidden="true" className="size-4" />{" "}
            {card.followUps.length > 1
              ? "Rounding-off questions"
              : "Rounding-off question"}
          </p>
          {card.followUps.map((f) => (
            <div key={f} className="flex items-start gap-3">
              <SpeakButton
                text={f}
                size="sm"
                variant="solid"
                label="Hear the question"
                className="shrink-0"
              />
              <p className="pt-1 font-display text-lg font-bold leading-snug text-ink">
                {f}
              </p>
            </div>
          ))}
          <p className="text-sm text-muted">
            The examiner may ask this straight after your talk. Answer in one or
            two sentences, out loud.
          </p>
        </Card>
      ) : null}

      <div className="flex justify-center">
        <Button
          variant="primary"
          size="lg"
          iconRight={ArrowRight}
          onClick={onNext}
        >
          {card.part3.length > 0
            ? `On to Part 3: ${card.part3.length} questions`
            : "Finish"}
        </Button>
      </div>
    </div>
  );
}
