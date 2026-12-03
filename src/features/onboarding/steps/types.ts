import type { Draft } from '../logic';

/** What every step body receives from the flow. */
export interface StepProps {
  draft: Draft;
  update: (patch: Partial<Draft>) => void;
  /** Move to the next step (used by Enter in a field and by cards that finish a step). */
  next: () => void;
  editing: boolean;
}
