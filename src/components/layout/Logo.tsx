import { cn } from '@/lib/cn';

/** Tanda logo sederhana untuk prototipe (bukan berkas logo resmi). */
export function Logo({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 40 40" className={cn('shrink-0', className)} role="img" aria-label="Logo PHM">
      <rect width="40" height="40" rx="8" className="fill-brand" />
      <path
        fillRule="evenodd"
        d="M7 29V11h7a5.5 5.5 0 0 1 0 11h-3v7zm4-10.5h2.6a2 2 0 0 0 0-4H11z"
        className="fill-primary-foreground"
      />
      <path d="M21 11h4v7h4v-7h4v18h-4v-7.5h-4V29h-4z" className="fill-primary-foreground" />
    </svg>
  );
}
