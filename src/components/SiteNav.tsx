import { useCallback, useEffect, useRef, useState } from "react";
import type { CSSProperties } from "react";
import { ArrowUpRight, Command, Menu, MoonStar, Sun, X } from "lucide-react";
import { useTheme } from "../lib/theme";
import { CommandPalette } from "./CommandPalette";

export const sections = [
  { id: "work", label: "Work" },
  { id: "toolkit", label: "Toolbox" },
  { id: "experience", label: "Journey" },
  { id: "now", label: "Now" },
  { id: "contact", label: "Contact" },
];

function useActiveSection(enabled: boolean) {
  const [active, setActive] = useState<string | null>(null);
  useEffect(() => {
    if (!enabled || !("IntersectionObserver" in window)) return;
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) setActive(entry.target.id);
        }
      },
      { rootMargin: "-45% 0px -50% 0px" },
    );
    sections.forEach(({ id }) => {
      const element = document.getElementById(id);
      if (element) observer.observe(element);
    });
    return () => observer.disconnect();
  }, [enabled]);
  return active;
}

function ScrollProgress() {
  const barRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    let frame = 0;
    const update = () => {
      frame = 0;
      const max = document.documentElement.scrollHeight - window.innerHeight;
      const progress = max > 0 ? Math.min(1, window.scrollY / max) : 0;
      barRef.current?.style.setProperty("--progress", progress.toFixed(4));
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
  return <div ref={barRef} className="scroll-progress" aria-hidden="true" />;
}

export function SiteNav({ variant = "home" }: { variant?: "home" | "blog" }) {
  const [theme, toggleTheme] = useTheme();
  const [menuOpen, setMenuOpen] = useState(false);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [scrolled, setScrolled] = useState(() => window.scrollY > 12);
  const active = useActiveSection(variant === "home");
  const base = variant === "home" ? "" : "/";

  const closePalette = useCallback(() => setPaletteOpen(false), []);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 12);
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setMenuOpen(false);
        setPaletteOpen((open) => !open);
      }
      if (event.key === "Escape") setMenuOpen(false);
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const paletteOptions = [
    ...sections.map((section) => ({ label: section.label, hint: "Section", href: `${base}#${section.id}` })),
    { label: "Field notes", hint: "Blog", href: "/blog/" },
    { label: "GitHub", hint: "@vectornomad", href: "https://github.com/vectornomad", external: true },
  ];

  return (
    <>
      <a className="skip-link" href="#content">
        Skip to content
      </a>
      <header className={`site-header${scrolled ? " is-scrolled" : ""}`}>
        <ScrollProgress />
        <nav className="site-nav" aria-label="Main">
          <a href="/" className="wordmark" aria-label="Taahirah Denmark, home">
            <span className="wordmark-mark" aria-hidden="true">
              VN
            </span>
            <span className="wordmark-name">vectornomad</span>
          </a>

          <ul className="nav-links">
            {sections.map((section) => (
              <li key={section.id}>
                <a
                  href={`${base}#${section.id}`}
                  className={active === section.id ? "is-active" : undefined}
                  aria-current={active === section.id ? "location" : undefined}
                >
                  {section.label}
                </a>
              </li>
            ))}
            <li>
              <a href="/blog/" aria-current={variant === "blog" ? "page" : undefined} className={variant === "blog" ? "is-active" : undefined}>
                Field notes
              </a>
            </li>
          </ul>

          <div className="nav-actions">
            <button
              type="button"
              className="icon-button"
              onClick={toggleTheme}
              aria-label={`Switch to ${theme === "dark" ? "light" : "dark"} mode`}
            >
              {theme === "dark" ? <Sun size={16} aria-hidden="true" /> : <MoonStar size={16} aria-hidden="true" />}
            </button>
            <button
              type="button"
              className="kbd-button"
              onClick={() => setPaletteOpen(true)}
              aria-label="Open quick navigation"
            >
              <Command size={13} aria-hidden="true" /> K
            </button>
            <button
              type="button"
              className="icon-button menu-button"
              aria-expanded={menuOpen}
              aria-controls="mobile-menu"
              aria-label={menuOpen ? "Close menu" : "Open menu"}
              onClick={() => setMenuOpen((open) => !open)}
            >
              {menuOpen ? <X size={18} aria-hidden="true" /> : <Menu size={18} aria-hidden="true" />}
            </button>
          </div>
        </nav>

        <div id="mobile-menu" className={`mobile-menu${menuOpen ? " is-open" : ""}`} inert={!menuOpen}>
          <ul>
            {sections.map((section, index) => (
              <li key={section.id} style={{ "--i": index } as CSSProperties}>
                <a href={`${base}#${section.id}`} onClick={() => setMenuOpen(false)}>
                  <span>{String(index + 1).padStart(2, "0")}</span>
                  {section.label}
                </a>
              </li>
            ))}
            <li style={{ "--i": sections.length } as CSSProperties}>
              <a href="/blog/" onClick={() => setMenuOpen(false)}>
                <span>{String(sections.length + 1).padStart(2, "0")}</span>
                Field notes <ArrowUpRight size={16} aria-hidden="true" />
              </a>
            </li>
          </ul>
        </div>
      </header>

      <CommandPalette open={paletteOpen} onClose={closePalette} options={paletteOptions} />
    </>
  );
}
