import { useState } from "react";
import type { CSSProperties } from "react";
import { Plus } from "lucide-react";
import type { Experience } from "../data/experience";

const statusClass: Record<Experience["status"], string> = {
  Active: "is-active",
  Studying: "is-study",
  Building: "is-dev",
  Completed: "is-done",
};

export function ExperienceItem({ item, order }: { item: Experience; order: number }) {
  const [open, setOpen] = useState(false);
  const detailsId = `${item.id}-details`;

  return (
    <article className={`journey-item${open ? " is-open" : ""}`} data-reveal style={{ "--d": order } as CSSProperties}>
      <span className="journey-dot" aria-hidden="true" />
      <div className="journey-main">
        <p className="journey-period">{item.period}</p>
        <div className="journey-heading">
          <span className="journey-logo" aria-hidden="true">
            {item.logo}
          </span>
          <div>
            <h3>{item.organization}</h3>
            <p className="journey-role">{item.role}</p>
          </div>
          <span className={`status-pill ${statusClass[item.status]}`}>{item.status}</span>
        </div>
        <p className="journey-description">{item.description}</p>

        {item.contributions?.length ? (
          <>
            <div id={detailsId} className="journey-details" inert={!open}>
              <div>
                <ul>
                  {item.contributions.map((contribution) => (
                    <li key={contribution}>{contribution}</li>
                  ))}
                </ul>
              </div>
            </div>
            <button
              type="button"
              className="journey-toggle"
              aria-expanded={open}
              aria-controls={detailsId}
              onClick={() => setOpen((value) => !value)}
            >
              <Plus size={14} aria-hidden="true" className="toggle-icon" />
              {open ? "Less detail" : "What I did"}
            </button>
          </>
        ) : null}
      </div>
    </article>
  );
}
