import { prefersReducedMotion } from "./theme";

/**
 * Fades elements marked with `data-reveal` into view as they scroll in.
 * Elements are only hidden once this runs (via the `reveal-ready` class),
 * so content stays visible without JavaScript or with reduced motion.
 */
export function initReveal(): () => void {
  const root = document.documentElement;
  if (prefersReducedMotion() || !("IntersectionObserver" in window)) {
    root.classList.remove("reveal-ready");
    return () => {};
  }

  root.classList.add("reveal-ready");

  const observer = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        if (entry.isIntersecting) {
          entry.target.classList.add("is-in");
          observer.unobserve(entry.target);
        }
      }
    },
    { rootMargin: "0px 0px -6% 0px", threshold: 0 },
  );

  const scan = (node: ParentNode) => {
    node
      .querySelectorAll<HTMLElement>("[data-reveal]:not(.is-in)")
      .forEach((element) => observer.observe(element));
  };

  scan(document);

  const mutations = new MutationObserver((records) => {
    for (const record of records) {
      record.addedNodes.forEach((node) => {
        if (!(node instanceof HTMLElement)) return;
        if (node.matches("[data-reveal]:not(.is-in)")) observer.observe(node);
        scan(node);
      });
    }
  });
  mutations.observe(document.body, { childList: true, subtree: true });

  return () => {
    observer.disconnect();
    mutations.disconnect();
  };
}
