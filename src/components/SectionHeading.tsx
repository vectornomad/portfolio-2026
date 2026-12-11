import type { ReactNode } from "react";

export function SectionHeading({
  number,
  kicker,
  id,
  title,
  children,
}: {
  number: string;
  kicker: string;
  id: string;
  title: ReactNode;
  children?: ReactNode;
}) {
  return (
    <div className="section-heading" data-reveal>
      <p className="section-kicker">
        <span>{number}</span>
        {kicker}
      </p>
      <h2 id={id}>{title}</h2>
      {children ? <p className="section-lede">{children}</p> : null}
    </div>
  );
}
