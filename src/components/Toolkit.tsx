import type { CSSProperties } from "react";
import { Braces, Cpu, Network } from "lucide-react";
import { SectionHeading } from "./SectionHeading";

const groups = [
  { icon: Braces, title: "Languages & applications", items: ["Python", "TypeScript", "JavaScript", "Rust", "Swift", "Java", "React", "Vite", "Next.js", "Tailwind CSS"] },
  { icon: Network, title: "AI & intelligence", items: ["Ollama", "RAG", "Embeddings", "Local LLMs", "Whisper", "AI Agents", "ChromaDB", "OpenCV"] },
  { icon: Cpu, title: "Systems & infrastructure", items: ["Linux", "Docker", "FastAPI", "PostgreSQL", "Git", "Node.js", "macOS", "CLI tooling"] },
];

export function Toolkit() {
  return (
    <section id="toolkit" className="section" aria-labelledby="toolkit-heading">
      <SectionHeading number="02" kicker="Toolbox" id="toolkit-heading" title={<>Inside the <em>toolbox.</em></>}>
        The technologies I reach for when an idea needs to become a working system.
      </SectionHeading>

      <div className="tool-grid">
        {groups.map(({ icon: Icon, title, items }, groupIndex) => (
          <article className="tool-panel" key={title} data-reveal style={{ "--d": groupIndex } as CSSProperties}>
            <div className="tool-title">
              <span className="tool-icon">
                <Icon size={18} aria-hidden="true" />
              </span>
              <h3>{title}</h3>
              <span className="tool-count">{String(items.length).padStart(2, "0")}</span>
            </div>
            <ul className="chip-list chip-list-loose">
              {items.map((item, index) => (
                <li key={item} style={{ "--c": index } as CSSProperties}>
                  {item}
                </li>
              ))}
            </ul>
          </article>
        ))}
      </div>

      <p className="tool-note" data-reveal>
        Curiosity is the constant. The stack changes with the problem.
      </p>
    </section>
  );
}
