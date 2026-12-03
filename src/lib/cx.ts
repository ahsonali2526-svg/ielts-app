import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

/** Join class names; later Tailwind utilities win over earlier conflicting ones. */
export function cx(...inputs: ClassValue[]): string {
  return twMerge(clsx(inputs));
}
