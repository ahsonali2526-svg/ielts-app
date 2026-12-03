/** Loading and empty states used inside every game. */
import { Gamepad2 } from 'lucide-react';
import { EmptyArt } from '@/graphics/art';
import { Button, EmptyState, ErrorState, Skeleton } from '@/ui';

export function GameLoading({ tiles = 6 }: { tiles?: number }) {
  return (
    <div className="flex flex-col gap-4" aria-busy="true" aria-label="Loading the game">
      <Skeleton variant="block" height={88} className="rounded-3xl" />
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        {Array.from({ length: tiles }, (_, i) => <Skeleton key={i} variant="block" height={72} className="rounded-2xl" />)}
      </div>
    </div>
  );
}

export function GameEmpty({ what }: { what: string }) {
  return (
    <EmptyState
      art={<EmptyArt kind="no-content" size={180} />}
      title="Not enough to play with yet"
      body={`This game needs ${what}. New content arrives often, so check back soon.`}
      action={<Button to="/games" icon={Gamepad2} variant="skill">Try another game</Button>}
    />
  );
}

export function GameError({ error, onRetry }: { error?: Error; onRetry?: () => void }) {
  return <ErrorState title="This game could not load" error={error} onRetry={onRetry} back="/games" backLabel="All games" />;
}
