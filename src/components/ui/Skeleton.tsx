import { cn } from '../../utils/cn';

type SkeletonProps = React.HTMLAttributes<HTMLDivElement>;

export function Skeleton({ className, ...props }: SkeletonProps) {
  return (
    <div
      className={cn("animate-pulse rounded-md bg-kraken-elevated border border-kraken-border/40", className)}
      {...props}
    />
  );
}
