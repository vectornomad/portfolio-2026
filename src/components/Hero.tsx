import { Fragment } from "react";
import type { CSSProperties } from "react";
import { ArrowDown, ArrowUpRight, Download, GitBranch, Mail } from "lucide-react";
import { DotField } from "./DotField";

type Word = { text: string; accent?: boolean; index: number };

const headline: Word[][] = (() => {
  const lines = [
    [{ text: "I" }, { text: "make" }, { text: "systems" }],
    [{ text: "that" }, { text: "think,", accent: true }],
    [{ text: "and" }, { text: "tools" }, { text: "that" }, { text: "feel.", accent: true }],
  ];
  let index = 0;
  return lines.map((line) => line.map((word) => ({ ...word, index: index++ })));
})();

const focusAreas = [
  "Local-first AI",
  "Agent systems",
  "Rust runtimes",
  "Backend services",
  "Voice interfaces",
  "Developer tools",
  "Visual computing",
];

export function Hero() {
  return (
    <section className="hero" aria-labelledby="site-title">
      <div className="hero-grid">
        <div className="hero-copy">
          <p className="hero-eyebrow">
            <span className="live-dot" aria-hidden="true" />
            Software engineer · AI, systems &amp; interfaces
          </p>

          <h1 id="site-title" className="hero-title">
            {headline.map((line, lineIndex) => (
              <span className="hero-line" key={lineIndex}>
                {line.map((word) => (
                  <Fragment key={word.index}>
                    <span
                      className={`hero-word${word.accent ? " is-accent" : ""}`}
                      style={{ "--w": word.index } as CSSProperties}
                    >
                      {word.text}
                    </span>{" "}
                  </Fragment>
                ))}
              </span>
            ))}
          </h1>

          <p className="hero-lede">
            I'm Taahirah Denmark, a software engineer working across local-first AI, backend systems, and
            expressive interfaces. I build experiments into things people can actually use.
          </p>

          <div className="hero-actions">
            <a className="button button-primary" href="#work">
              See the work <ArrowDown size={16} aria-hidden="true" />
            </a>
            <a className="button button-ghost" href="/blog/">
              Read field notes <ArrowUpRight size={16} aria-hidden="true" />
            </a>
          </div>

          <ul className="hero-links" aria-label="Elsewhere">
            <li>
              <a href="https://github.com/vectornomad" target="_blank" rel="noreferrer">
                <GitBranch size={15} aria-hidden="true" /> GitHub
              </a>
            </li>
            <li>
              <a href="mailto:taahirah.engineer@proton.me">
                <Mail size={15} aria-hidden="true" /> Email
              </a>
            </li>
            <li>
              <a href="/files/resume.pdf" target="_blank" rel="noreferrer">
                <Download size={15} aria-hidden="true" /> Résumé
              </a>
            </li>
          </ul>
        </div>

        <figure className="hero-figure">
          <div className="hero-canvas">
            <DotField />
            <span className="hero-figure-tag" aria-hidden="true">
              Move your cursor
            </span>
          </div>
          <figcaption>
            <span>Fig. 01</span> Local intelligence, mapped as a field of small signals.
          </figcaption>
        </figure>
      </div>

      <div className="marquee" aria-hidden="true">
        <div className="marquee-track">
          {[0, 1].map((copy) => (
            <div className="marquee-group" key={copy}>
              {focusAreas.map((area) => (
                <span key={area}>
                  {area}
                  <i>✳</i>
                </span>
              ))}
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
