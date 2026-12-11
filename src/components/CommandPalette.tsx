import { useEffect, useRef } from "react";
import { ArrowUpRight, CornerDownLeft, MoonStar, Sun } from "lucide-react";
import { useTheme } from "../lib/theme";

type Option = { label: string; hint: string; href: string; external?: boolean };

export function CommandPalette({
  open,
  onClose,
  options,
}: {
  open: boolean;
  onClose: () => void;
  options: Option[];
}) {
  const listRef = useRef<HTMLDivElement>(null);
  const [theme, toggleTheme] = useTheme();

  useEffect(() => {
    if (!open) return;
    const previous = document.activeElement as HTMLElement | null;
    const getOptions = () =>
      Array.from(listRef.current?.querySelectorAll<HTMLElement>("[data-option]") ?? []);
    getOptions()[0]?.focus();

    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") {
        event.preventDefault();
        onClose();
        return;
      }
      const isDown = event.key === "ArrowDown" || (event.key === "Tab" && !event.shiftKey);
      const isUp = event.key === "ArrowUp" || (event.key === "Tab" && event.shiftKey);
      if (!isDown && !isUp) return;
      event.preventDefault();
      const all = getOptions();
      const index = all.indexOf(document.activeElement as HTMLElement);
      const next = isDown ? (index + 1) % all.length : (index - 1 + all.length) % all.length;
      all[next]?.focus();
    }

    window.addEventListener("keydown", onKey);
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = overflow;
      previous?.focus();
    };
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div className="palette-backdrop" role="presentation" onMouseDown={onClose}>
      <div
        className="palette"
        role="dialog"
        aria-modal="true"
        aria-label="Quick navigation"
        onMouseDown={(event) => event.stopPropagation()}
      >
        <div className="palette-head">
          <span>Jump to</span>
          <kbd>esc</kbd>
        </div>
        <div ref={listRef} className="palette-list">
          {options.map((option, index) => (
            <a
              key={option.href}
              data-option
              href={option.href}
              target={option.external ? "_blank" : undefined}
              rel={option.external ? "noreferrer" : undefined}
              className="palette-option"
              onClick={onClose}
            >
              <span className="palette-index">{String(index + 1).padStart(2, "0")}</span>
              <span className="palette-label">{option.label}</span>
              <span className="palette-hint">{option.hint}</span>
              {option.external ? <ArrowUpRight size={15} aria-hidden="true" /> : <CornerDownLeft size={14} aria-hidden="true" />}
            </a>
          ))}
          <button
            type="button"
            data-option
            className="palette-option"
            onClick={() => {
              toggleTheme();
              onClose();
            }}
          >
            <span className="palette-index">{String(options.length + 1).padStart(2, "0")}</span>
            <span className="palette-label">Switch to {theme === "dark" ? "light" : "dark"} mode</span>
            <span className="palette-hint">Theme</span>
            {theme === "dark" ? <Sun size={15} aria-hidden="true" /> : <MoonStar size={15} aria-hidden="true" />}
          </button>
        </div>
        <p className="palette-foot">
          <kbd>↑</kbd> <kbd>↓</kbd> to move · <kbd>enter</kbd> to open
        </p>
      </div>
    </div>
  );
}
