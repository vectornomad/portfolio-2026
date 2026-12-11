import { useEffect, useRef } from "react";
import { subscribeTheme } from "../lib/theme";

/**
 * A quiet field of dots that ripples slowly and brightens around the pointer.
 * Pauses when off screen or in a background tab, and draws a single still
 * frame when the visitor prefers reduced motion.
 */
export function DotField() {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const context = canvas?.getContext("2d");
    if (!canvas || !context) return;

    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
    const gap = 22;
    const pointer = { x: -9999, y: -9999, strength: 0, target: 0 };
    let width = 0;
    let height = 0;
    let frame = 0;
    let visible = true;
    let ink = "#17140f";
    let accent = "#e2401c";

    const readColors = () => {
      const styles = getComputedStyle(canvas);
      ink = styles.getPropertyValue("--dot-ink").trim() || ink;
      accent = styles.getPropertyValue("--accent").trim() || accent;
    };

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      const ratio = Math.min(window.devicePixelRatio || 1, 2);
      width = rect.width;
      height = rect.height;
      canvas.width = Math.max(1, Math.round(width * ratio));
      canvas.height = Math.max(1, Math.round(height * ratio));
      context.setTransform(ratio, 0, 0, ratio, 0, 0);
    };

    const draw = (time: number) => {
      context.clearRect(0, 0, width, height);
      pointer.strength += (pointer.target - pointer.strength) * 0.08;
      const columns = Math.ceil(width / gap) + 1;
      const rows = Math.ceil(height / gap) + 1;
      const offsetX = (width - (columns - 1) * gap) / 2;
      const offsetY = (height - (rows - 1) * gap) / 2;

      for (let column = 0; column < columns; column += 1) {
        for (let row = 0; row < rows; row += 1) {
          const x = offsetX + column * gap;
          const y = offsetY + row * gap;
          const wave =
            Math.sin(column * 0.32 + time * 0.0011) * Math.cos(row * 0.27 - time * 0.0008);
          let radius = 0.9 + (wave + 1) * 0.75;
          let alpha = 0.14 + (wave + 1) * 0.17;
          let heat = 0;

          if (pointer.strength > 0.01) {
            const distance = Math.hypot(x - pointer.x, y - pointer.y);
            if (distance < 120) {
              heat = (1 - distance / 120) * pointer.strength;
              radius += heat * 2.6;
              alpha = Math.min(1, alpha + heat * 0.7);
            }
          }

          context.globalAlpha = alpha;
          context.fillStyle = heat > 0.18 ? accent : ink;
          context.beginPath();
          context.arc(x, y, radius, 0, Math.PI * 2);
          context.fill();
        }
      }
      context.globalAlpha = 1;
    };

    const loop = (time: number) => {
      draw(time);
      frame = requestAnimationFrame(loop);
    };

    const start = () => {
      cancelAnimationFrame(frame);
      frame = 0;
      if (reduceMotion.matches || !visible || document.hidden) {
        draw(2400);
        return;
      }
      frame = requestAnimationFrame(loop);
    };

    const onPointerMove = (event: PointerEvent) => {
      if (event.pointerType === "touch") return;
      const rect = canvas.getBoundingClientRect();
      pointer.x = event.clientX - rect.left;
      pointer.y = event.clientY - rect.top;
      pointer.target = 1;
    };
    const onPointerLeave = () => {
      pointer.target = 0;
    };

    readColors();
    resize();
    start();

    const resizeObserver = new ResizeObserver(() => {
      resize();
      if (!frame) draw(2400);
    });
    resizeObserver.observe(canvas);

    const visibility = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      start();
    });
    visibility.observe(canvas);

    const host = canvas.parentElement ?? canvas;
    host.addEventListener("pointermove", onPointerMove);
    host.addEventListener("pointerleave", onPointerLeave);
    document.addEventListener("visibilitychange", start);
    reduceMotion.addEventListener("change", start);
    const unsubscribe = subscribeTheme(() => {
      readColors();
      if (!frame) draw(2400);
    });

    return () => {
      cancelAnimationFrame(frame);
      resizeObserver.disconnect();
      visibility.disconnect();
      host.removeEventListener("pointermove", onPointerMove);
      host.removeEventListener("pointerleave", onPointerLeave);
      document.removeEventListener("visibilitychange", start);
      reduceMotion.removeEventListener("change", start);
      unsubscribe();
    };
  }, []);

  return <canvas ref={canvasRef} className="dot-field" aria-hidden="true" />;
}
