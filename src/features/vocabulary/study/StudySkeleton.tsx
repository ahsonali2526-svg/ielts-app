import { Page, Skeleton } from '@/ui';

/** Placeholder while a deck loads for Learn or Review: the shape of the card and the button. */
export function StudySkeleton({ title }: { title: string }) {
  return (
    <Page skill="vocabulary" width="narrow" title={title}>
      <div className="mx-auto max-w-2xl space-y-4 pt-4" aria-busy="true" aria-label="Loading cards">
        <Skeleton variant="block" height={12} className="rounded-full" />
        <Skeleton variant="block" height={340} className="rounded-[2rem]" />
        <Skeleton variant="block" height={56} className="rounded-2xl" />
      </div>
    </Page>
  );
}
