import { ArrowUp } from "lucide-react";

export function Footer() {
  return (
    <footer className="site-footer">
      <div className="footer-brand">
        <span className="wordmark-mark" aria-hidden="true">
          VN
        </span>
        <span>Taahirah Denmark · @vectornomad</span>
      </div>
      <div className="footer-meta">
        <span>© 2026</span>
        <span>Built with curiosity, React &amp; Vite</span>
        <a
          href="#top"
          onClick={(event) => {
            event.preventDefault();
            const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
            window.scrollTo({ top: 0, behavior: reduce ? "auto" : "smooth" });
            document.querySelector<HTMLElement>(".wordmark")?.focus({ preventScroll: true });
          }}
        >
          Back to top <ArrowUp size={13} aria-hidden="true" />
        </a>
      </div>
    </footer>
  );
}
