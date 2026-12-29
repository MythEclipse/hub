import { useRef } from "react";
import { ProjectPanel } from "#/components/portfolio/project-panel";
import { FieldLabel } from "#/components/ui/form-primitives";
import { useI18n } from "#/lib/i18n/context";
import { gsap, ScrollTrigger, useGSAP } from "#/lib/motion";
import { projects } from "#/lib/projects";

/**
 * The work ledger: a grid on small screens and under reduced motion, and a
 * pinned horizontal track on wide screens with motion allowed. The layout
 * switch lives in app.css so CSS and GSAP can never disagree.
 */
export function ClaimLedger() {
  const { t } = useI18n();
  const sectionRef = useRef<HTMLElement>(null);
  const pinRef = useRef<HTMLDivElement>(null);
  const trackRef = useRef<HTMLDivElement>(null);
  const progressRef = useRef<HTMLDivElement>(null);
  const currentRef = useRef<HTMLSpanElement>(null);

  useGSAP(
    () => {
      const pin = pinRef.current;
      const track = trackRef.current;
      if (!pin || !track) return;

      const mm = gsap.matchMedia();
      mm.add("(min-width: 1024px) and (prefers-reduced-motion: no-preference)", () => {
        const distance = () => Math.max(0, track.scrollWidth - window.innerWidth + 64);

        const tween = gsap.to(track, {
          x: () => -distance(),
          ease: "none",
          scrollTrigger: {
            trigger: pin,
            start: "top top",
            end: () => `+=${distance()}`,
            pin: true,
            scrub: 1,
            anticipatePin: 1,
            invalidateOnRefresh: true,
            onUpdate: (self) => {
              if (progressRef.current) {
                progressRef.current.style.transform = `scaleX(${self.progress})`;
              }
              if (currentRef.current) {
                const index = Math.min(
                  projects.length,
                  Math.max(1, Math.round(self.progress * (projects.length - 1)) + 1),
                );
                currentRef.current.textContent = String(index).padStart(2, "0");
              }
            },
          },
        });

        // Fonts can land after the first measure; re-measure the track.
        void document.fonts.ready.then(() => ScrollTrigger.refresh());

        return () => {
          tween.scrollTrigger?.kill();
          tween.kill();
        };
      });

      return () => mm.revert();
    },
    { scope: sectionRef },
  );

  return (
    <section ref={sectionRef} id="work" className="relative border-b border-rule">
      <div ref={pinRef} className="ledger-pin">
        <div className="mx-auto w-full max-w-[1320px] px-5 sm:px-8">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <FieldLabel>{t.form.ledger}</FieldLabel>
              <h2
                data-reveal
                className="mt-2 font-display text-[clamp(2.4rem,5vw,4.2rem)] leading-[0.95] tracking-[-0.02em]"
              >
                {t.ledger.heading}
              </h2>
            </div>
            <p className="max-w-[36ch] text-[13px] leading-[1.6] text-ink-soft">
              {t.form.ledgerNote}
            </p>
          </div>
        </div>

        <div className="ledger-viewport mt-7 lg:mt-8">
          <div ref={trackRef} className="ledger-track">
            {projects.map((project, i) => (
              <ProjectPanel key={project.name} index={i} project={project} />
            ))}
          </div>
        </div>

        <div className="ledger-progress mx-auto mt-5 w-full max-w-[1320px] px-5 sm:px-8">
          <div className="flex items-center gap-4">
            <span ref={currentRef} className="reading text-[10px] font-bold text-accent-strong">
              01
            </span>
            <div className="h-0.5 flex-1 bg-rule">
              <div ref={progressRef} className="h-0.5 origin-left scale-x-0 bg-accent-strong" />
            </div>
            <span className="reading text-[10px] text-ink-faint">
              {String(projects.length).padStart(2, "0")}
            </span>
          </div>
        </div>
      </div>
    </section>
  );
}
