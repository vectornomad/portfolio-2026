import { useEffect, useRef } from "react";
import { ExperienceItem } from "./ExperienceItem";
import { SectionHeading } from "./SectionHeading";
import { experience } from "../data/experience";

export function ExperienceTimeline() {
  const listRef = useRef<HTMLDivElement>(null);

  // Draw the timeline rail as the visitor scrolls through it.
  useEffect(() => {
    const list = listRef.current;
    if (!list) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      list.style.setProperty("--rail", "1");
      return;
    }
    let frame = 0;
    const update = () => {
      frame = 0;
      const rect = list.getBoundingClientRect();
      const progress = (window.innerHeight * 0.65 - rect.top) / rect.height;
      list.style.setProperty("--rail", Math.max(0, Math.min(1, progress)).toFixed(4));
    };
    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(update);
    };
    update();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
    };
  }, []);

  return (
    <section id="experience" className="section" aria-labelledby="experience-heading">
      <SectionHeading number="03" kicker="The journey" id="experience-heading" title={<>Where I've <em>been.</em></>}>
        A record of the work, learning, and experiments shaping how I engineer software.
      </SectionHeading>

      <div className="journey" ref={listRef}>
        <span className="journey-rail" aria-hidden="true" />
        {experience.map((item, index) => (
          <ExperienceItem key={item.id} item={item} order={index} />
        ))}
      </div>
    </section>
  );
}
