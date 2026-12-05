interface LiveBadgeProps {
  compact?: boolean;
  className?: string;
}

export function LiveBadge({ compact = false, className = '' }: LiveBadgeProps) {
  return (
    <span
      data-testid="live-badge"
      title="Currently in an active match"
      className={`inline-flex items-center gap-1 rounded-md border border-emerald-500/45 bg-emerald-500/15 font-bold uppercase tracking-wider text-emerald-700 dark:text-emerald-300 backdrop-blur-sm shrink-0 ${
        compact ? 'px-1.5 py-0.5 text-[9px]' : 'px-2 py-0.5 text-[10px]'
      } ${className}`}
    >
      <span className="relative flex h-1.5 w-1.5">
        <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
        <span className="relative inline-flex rounded-full h-1.5 w-1.5 bg-emerald-500" />
      </span>
      LIVE
    </span>
  );
}
