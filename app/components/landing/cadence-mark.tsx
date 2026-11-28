export function CadenceMark({ className = "size-7" }: { className?: string }) {
  return (
    <span
      aria-hidden
      className={`inline-flex items-end justify-center gap-[3px] rounded-lg bg-foreground p-1.5 ${className}`}
    >
      <span className="h-1/3 w-[3px] rounded-full bg-background" />
      <span className="h-full w-[3px] rounded-full bg-background" />
      <span className="h-2/3 w-[3px] rounded-full bg-background" />
    </span>
  );
}
