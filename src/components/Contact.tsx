import { useEffect, useRef, useState } from "react";
import { ArrowUpRight, Check, Copy, FileText, GitBranch, Link2, Mail } from "lucide-react";

const email = "taahirah.engineer@proton.me";

const links = [
  { name: "Email", href: `mailto:${email}`, icon: Mail },
  { name: "GitHub", href: "https://github.com/vectornomad", icon: GitBranch },
  { name: "LinkedIn", href: "https://www.linkedin.com/in/taahirah-denmark-4b1441196", icon: Link2 },
  { name: "Résumé", href: "/files/resume.pdf", icon: FileText },
];

export function Contact() {
  const [copied, setCopied] = useState(false);
  const timer = useRef<number | undefined>(undefined);

  useEffect(() => () => window.clearTimeout(timer.current), []);

  async function copyEmail() {
    try {
      await navigator.clipboard.writeText(email);
      setCopied(true);
      window.clearTimeout(timer.current);
      timer.current = window.setTimeout(() => setCopied(false), 2200);
    } catch {
      window.location.href = `mailto:${email}`;
    }
  }

  return (
    <section id="contact" className="section contact" aria-labelledby="contact-heading">
      <div className="contact-card" data-reveal>
        <p className="section-kicker">
          <span>05</span>
          Open connection
        </p>
        <p className="contact-status">
          <span className="live-dot" aria-hidden="true" /> Available for conversation
        </p>
        <h2 id="contact-heading">
          Have a strange, ambitious <em>idea?</em>
        </h2>
        <p className="contact-lede">
          I'm interested in meaningful engineering problems, AI systems, and products worth building. Let's talk
          about what you're working on.
        </p>

        <div className="contact-actions">
          <a className="button button-primary button-large" href={`mailto:${email}`}>
            Start a conversation <ArrowUpRight size={18} aria-hidden="true" />
          </a>
          <button type="button" className="button button-ghost button-large" onClick={copyEmail}>
            {copied ? <Check size={17} aria-hidden="true" /> : <Copy size={17} aria-hidden="true" />}
            {copied ? "Copied" : "Copy email"}
          </button>
          <span className="sr-only" aria-live="polite">
            {copied ? "Email address copied" : ""}
          </span>
        </div>

        <nav aria-label="Contact destinations" className="contact-links">
          {links.map(({ name, href, icon: Icon }) => {
            const external = !href.startsWith("mailto:");
            return (
              <a key={name} href={href} target={external ? "_blank" : undefined} rel={external ? "noreferrer" : undefined}>
                <Icon size={16} aria-hidden="true" />
                {name}
                <ArrowUpRight size={13} aria-hidden="true" />
              </a>
            );
          })}
        </nav>
      </div>
    </section>
  );
}
