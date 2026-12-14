import type { CSSProperties } from "react";
import { ArrowUpRight } from "lucide-react";
import { SectionHeading } from "./SectionHeading";

const activity = [
  { label: "Building", value: "SPITE, RustCraft & NeuroDeck", note: "Systems and visual computing" },
  { label: "Exploring", value: "Local intelligence & agent systems", note: "Practical, local-first AI" },
  { label: "Studying", value: "Computer Science at Lewis University", note: "Operating systems, security & CS foundations" },
  { label: "Open to", value: "Remote AI and software engineering roles", note: "Backend, infrastructure & applied AI" },
];

export function Now() {
  return (
    <section id="now" className="section" aria-labelledby="now-heading">
      <SectionHeading number="04" kicker="Right now" id="now-heading" title={<>Currently <em>in motion.</em></>}>
        A small window into what I'm working on and thinking about right now.
      </SectionHeading>

      <div className="now-board" data-reveal>
        <div className="now-board-head">
          <span>
            <span className="live-dot" aria-hidden="true" /> Current status
          </span>
          <span>Updated Nov 2026</span>
        </div>
        <div className="now-grid">
          {activity.map((item, index) => (
            <article className="now-item" key={item.label} style={{ "--d": index } as CSSProperties}>
              <p className="now-label">
                <span>{String(index + 1).padStart(2, "0")}</span>
                {item.label}
              </p>
              <h3>{item.value}</h3>
              <p className="now-note">{item.note}</p>
            </article>
          ))}
        </div>
      </div>

      <div className="section-links" data-reveal>
        <a className="text-link" href="/blog/whatsapp-rcs-imessage-for-ai-agents/">
          Read the messaging channels for AI agents case study <ArrowUpRight size={15} aria-hidden="true" />
        </a>
        <a className="text-link" href="/lab/juice-shop-agent/">
          See the autonomous pentest agent demo <ArrowUpRight size={15} aria-hidden="true" />
        </a>
        <a className="text-link" href="/blog/deposit-reliability-slos-alerting-incident-response/">
          Read the deposit reliability case study <ArrowUpRight size={15} aria-hidden="true" />
        </a>
        <a className="text-link" href="/blog/">
          Read the longer field notes <ArrowUpRight size={15} aria-hidden="true" />
        </a>
      </div>
    </section>
  );
}
