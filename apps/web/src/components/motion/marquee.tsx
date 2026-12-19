import { cn } from "#/lib/cn";

/**
 * An endless horizontal ticker — the room's background hum.
 *
 * Two identical groups sit in one track that translates by exactly half its
 * width, so the loop is seamless. The second group is aria-hidden so a screen
 * reader hears each item once. CSS owns the motion (and the reduced-motion
 * kill switch); hover pauses it.
 */
export function Marquee({
  items,
  className,
}: {
  items: readonly string[];
  className?: string;
}) {
  const group = (
    <span className="marquee__group">
      {items.map((item) => (
        <span
          key={item}
          className="flex items-center gap-5 px-5 font-mono text-[11px] tracking-[0.18em] text-ink-soft uppercase"
        >
          <span
            aria-hidden="true"
            className="size-1.5 rounded-full bg-accent"
          />
          {item}
        </span>
      ))}
    </span>
  );

  return (
    <div
      className={cn(
        "marquee border-y border-rule bg-paper-raised py-3",
        className,
      )}
    >
      <div className="marquee__track">
        {group}
        <span aria-hidden="true" className="contents">
          {group}
        </span>
      </div>
    </div>
  );
}
