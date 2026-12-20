export default function Loading() {
  return (
    <div role="status" data-navigation-pending className="flex min-h-64 items-center justify-center gap-3 font-medium text-brand-green">
      <span aria-hidden className="size-5 rounded-full border-2 border-brand-mint border-t-brand-green motion-safe:animate-spin" />
      Loading…
    </div>
  );
}
