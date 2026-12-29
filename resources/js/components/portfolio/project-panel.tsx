import { ArrowUpRight } from "lucide-react";
import { type CSSProperties } from "react";
import { CheckMark } from "#/components/ui/form-primitives";
import { useI18n } from "#/lib/i18n/context";
import { projects } from "#/lib/projects";

/* Full literal values so Tailwind can see the chips: each project carries one
   signal tag as its identity. */
const TAGS = [
  { className: "bg-tag-yellow", color: "var(--color-tag-yellow)" },
  { className: "bg-tag-cyan", color: "var(--color-tag-cyan)" },
  { className: "bg-tag-green", color: "var(--color-tag-green)" },
  { className: "bg-tag-magenta", color: "var(--color-tag-magenta)" },
  { className: "bg-tag-red", color: "var(--color-tag-red)" },
  { className: "bg-tag-blue", color: "var(--color-tag-blue)" },
] as const;

export function ProjectPanel({
  index,
  project,
}: {
  index: number;
  project: (typeof projects)[number];
}) {
  const { t, locale } = useI18n();
  const tag = TAGS[index % TAGS.length] ?? TAGS[0];

  return (
    <article className="project-panel" style={{ "--panel-tag": tag.color } as CSSProperties}>
      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2">
        <div className="flex items-center gap-2.5">
          <span aria-hidden="true" className={`size-2.5 rounded-full ${tag.className}`} />
          <span className="reading text-[11px] font-bold text-ink-faint">
            {String(index + 1).padStart(2, "0")}
          </span>
          <span className="field-label">{project.stack[0]}</span>
        </div>
        <div className="flex items-center gap-3">
          {project.links.map((link) => (
            <a
              key={`${link.label}-${link.href}`}
              href={link.href}
              target="_blank"
              rel="noopener noreferrer"
              className="group/link inline-flex items-center gap-1.5 font-mono text-[10px] tracking-[0.1em] text-ink-faint uppercase transition-colors hover:text-ink"
            >
              <CheckMark
                state="pass"
                label={link.label === "Live" ? t.status.live : t.status.source}
              />
              <ArrowUpRight
                size={10}
                aria-hidden="true"
                className="transition-transform duration-150 group-hover/link:translate-x-0.5 group-hover/link:-translate-y-0.5"
              />
            </a>
          ))}
        </div>
      </div>

      <h3 className="font-display text-[clamp(2rem,3.2vw,2.9rem)] leading-[0.95] tracking-[-0.01em]">
        {project.name}
      </h3>
      <p className="text-[14px] leading-[1.55] text-ink">{project.tagline[locale]}</p>
      <p className="line-clamp-3 text-[12.5px] leading-[1.6] text-ink-soft">
        {project.summary[locale]}
      </p>

      <ul className="mt-auto flex flex-col gap-1.5 border-t border-rule-soft pt-4">
        {project.highlights[locale].map((highlight) => (
          <li key={highlight} className="flex gap-2.5 text-[12px] leading-[1.5] text-ink-soft">
            <span
              aria-hidden="true"
              className="mt-[7px] size-1 shrink-0 rounded-full bg-ink-faint"
            />
            {highlight}
          </li>
        ))}
      </ul>

      <div className="flex flex-wrap gap-1.5 border-t border-rule-soft pt-3">
        {project.stack.map((tech) => (
          <span
            key={tech}
            className="rounded-full border border-rule px-2 py-0.5 font-mono text-[9.5px] tracking-[0.04em] text-ink-faint"
          >
            {tech}
          </span>
        ))}
      </div>

      {project.context && (
        <p className="text-[11px] leading-[1.5] text-ink-faint">{project.context[locale]}</p>
      )}
    </article>
  );
}
