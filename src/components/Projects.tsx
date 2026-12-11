import { useState } from "react";
import type { CSSProperties, PointerEvent } from "react";
import { ArrowUpRight, GitBranch, Plus } from "lucide-react";
import { projects, type Project, type ProjectStatus } from "../data/projects";
import { SectionHeading } from "./SectionHeading";

const statusOrder: ProjectStatus[] = ["Active", "In development", "Prototype", "Completed"];
const filters: ("All" | ProjectStatus)[] = [
  "All",
  ...statusOrder.filter((status) => projects.some((project) => project.status === status)),
];

const statusClass: Record<ProjectStatus, string> = {
  Active: "is-active",
  "In development": "is-dev",
  Prototype: "is-proto",
  Completed: "is-done",
};

function trackPointer(event: PointerEvent<HTMLElement>) {
  if (event.pointerType === "touch") return;
  const rect = event.currentTarget.getBoundingClientRect();
  event.currentTarget.style.setProperty("--mx", `${event.clientX - rect.left}px`);
  event.currentTarget.style.setProperty("--my", `${event.clientY - rect.top}px`);
}

function ProjectCard({ project, number, order }: { project: Project; number: number; order: number }) {
  const [open, setOpen] = useState(false);
  const detailsId = `${project.id}-details`;

  return (
    <article
      className={`project-card${open ? " is-open" : ""}`}
      style={{ "--order": order } as CSSProperties}
      onPointerMove={trackPointer}
      aria-labelledby={`${project.id}-title`}
    >
      <div className="project-top">
        <span className="project-number">{String(number).padStart(2, "0")}</span>
        <span className={`status-pill ${statusClass[project.status]}`}>{project.status}</span>
      </div>

      <p className="project-category">{project.category}</p>
      <h3 id={`${project.id}-title`}>{project.title}</h3>
      <p className="project-description">{project.description}</p>

      <ul className="chip-list" aria-label={`${project.title} stack`}>
        {project.stack.map((technology) => (
          <li key={technology}>{technology}</li>
        ))}
      </ul>

      <div id={detailsId} className="project-details" inert={!open}>
        <div>
          <p className="details-label">Highlights</p>
          <ul>
            {project.details.map((detail) => (
              <li key={detail}>{detail}</li>
            ))}
          </ul>
        </div>
      </div>

      <div className="project-actions">
        <button type="button" aria-expanded={open} aria-controls={detailsId} onClick={() => setOpen((value) => !value)}>
          <Plus size={15} aria-hidden="true" className="toggle-icon" />
          {open ? "Hide highlights" : "Show highlights"}
        </button>
        {project.href ? (
          <a href={project.href} target="_blank" rel="noreferrer">
            Live site <ArrowUpRight size={14} aria-hidden="true" />
          </a>
        ) : null}
        {project.github ? (
          <a href={project.github} target="_blank" rel="noreferrer">
            <GitBranch size={14} aria-hidden="true" /> Source <ArrowUpRight size={13} aria-hidden="true" />
          </a>
        ) : (
          <span className="project-private">Source not public yet</span>
        )}
      </div>
    </article>
  );
}

export function Projects() {
  const [filter, setFilter] = useState<(typeof filters)[number]>("All");
  const visible = projects
    .map((project, index) => ({ project, number: index + 1 }))
    .filter(({ project }) => filter === "All" || project.status === filter);

  return (
    <section id="work" className="section" aria-labelledby="work-heading">
      <SectionHeading number="01" kicker="Selected work" id="work-heading" title={<>Systems I'm <em>building.</em></>}>
        A working archive of the systems, AI tools, and visual experiments I'm building now.
      </SectionHeading>

      <div className="filter-bar" data-reveal>
        <div className="filter-group" role="group" aria-label="Filter projects by status">
          {filters.map((option) => (
            <button
              key={option}
              type="button"
              aria-pressed={filter === option}
              onClick={() => setFilter(option)}
            >
              {option}
            </button>
          ))}
        </div>
        <p className="filter-count" aria-live="polite">
          Showing {visible.length} of {projects.length}
        </p>
      </div>

      <div className="project-grid" key={filter} data-reveal>
        {visible.map(({ project, number }, order) => (
          <ProjectCard key={project.id} project={project} number={number} order={order} />
        ))}
      </div>

      <div className="section-foot" data-reveal>
        <span>More experiments live on GitHub.</span>
        <a className="text-link" href="https://github.com/vectornomad" target="_blank" rel="noreferrer">
          Explore GitHub <ArrowUpRight size={15} aria-hidden="true" />
        </a>
      </div>
    </section>
  );
}
