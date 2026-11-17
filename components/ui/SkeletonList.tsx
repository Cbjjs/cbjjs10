export interface SkeletonListProps {
  rows?: number;
  className?: string;
  label?: string;
}

export function SkeletonList({ rows = 3, className = '', label }: SkeletonListProps) {
  return (
    <div className={`space-y-3 ${className}`} aria-label={label}>
      {Array.from({ length: rows }, (_, index) => (
        <div key={index} className="h-16 animate-pulse rounded-xl bg-gray-100 dark:bg-slate-700" />
      ))}
    </div>
  );
}
