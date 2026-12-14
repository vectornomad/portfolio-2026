import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { CSSProperties } from "react";
import {
  ArrowLeft,
  ArrowUpRight,
  Download,
  Pause,
  Play,
  RotateCcw,
  ShieldAlert,
  SkipForward,
  Terminal,
} from "lucide-react";
import { Footer } from "./Footer";
import { SiteNav } from "./SiteNav";
import { initReveal } from "../lib/reveal";
import { run, type Finding, type Severity, type TraceStep } from "../data/juiceShopRun";

const SEV_ORDER: Record<Severity, number> = { Critical: 0, High: 1, Medium: 2, Low: 3, Info: 4 };
const SEV_CLASS: Record<Severity, string> = {
  Critical: "sev-critical",
  High: "sev-high",
  Medium: "sev-medium",
  Low: "sev-low",
  Info: "sev-info",
};

function verdictKind(step: TraceStep): "vuln" | "match" | "ok" {
  if (step.verdict.vulnerable) return "vuln";
  if (step.verdict.matched) return "match";
  return "ok";
}

function Extras({ extra }: { extra: Record<string, unknown> | null }) {
  if (!extra) return null;
  const entries = Object.entries(extra).filter(([, v]) => v !== null && v !== undefined && v !== "" && v !== false);
  if (!entries.length) return null;

  return (
    <dl className="jsa-extra">
      {entries.map(([key, value]) => {
        if (key === "sample_credentials" && Array.isArray(value)) {
          return (
            <div key={key}>
              <dt>extracted credentials</dt>
              <dd>
                {value.map((c, i) => {
                  const cred = c as { email?: string; password_md5?: string };
                  return (
                    <code className="jsa-cred" key={i}>
                      {cred.email} : {cred.password_md5}
                    </code>
                  );
                })}
              </dd>
            </div>
          );
        }
        if (key === "files" && Array.isArray(value)) {
          return (
            <div key={key}>
              <dt>exposed files</dt>
              <dd className="jsa-files">
                {value.map((f) => (
                  <code key={String(f)}>{String(f)}</code>
                ))}
              </dd>
            </div>
          );
        }
        if (Array.isArray(value)) {
          return (
            <div key={key}>
              <dt>{key.replace(/_/g, " ")}</dt>
              <dd>{value.map(String).join(", ")}</dd>
            </div>
          );
        }
        return (
          <div key={key}>
            <dt>{key.replace(/_/g, " ")}</dt>
            <dd>
              <code>{String(value)}</code>
            </dd>
          </div>
        );
      })}
    </dl>
  );
}

function StepCard({ step, active }: { step: TraceStep; active: boolean }) {
  const kind = verdictKind(step);
  const label = kind === "vuln" ? "VULNERABLE" : kind === "match" ? "MATCH" : "verified";
  return (
    <article className={`jsa-step ${active ? "is-active" : ""} jsa-${kind}`}>
      <header className="jsa-step-head">
        <span className="jsa-step-num">{String(step.step).padStart(2, "0")}</span>
        <span className="jsa-class">{step.attack_class.replace(/_/g, " ")}</span>
        <span className={`jsa-flag jsa-flag-${kind}`}>{label}</span>
      </header>
      <h3 className="jsa-step-title">{step.title}</h3>
      <p className="jsa-plan">↳ {step.plan_note}</p>
      <div className="jsa-req">
        <span className="jsa-method">{step.request.method}</span>
        <code>{step.request.url}</code>
      </div>
      {step.request.json_body && (
        <pre className="jsa-body">{JSON.stringify(step.request.json_body)}</pre>
      )}
      <p className="jsa-resp">
        <span className={`jsa-status s${Math.floor(step.response.status / 100)}`}>
          {step.response.status || "ERR"}
        </span>
        <span className="jsa-ms">{step.response.elapsed_ms} ms</span>
      </p>
      {step.response.excerpt && <pre className="jsa-excerpt">{step.response.excerpt.trim()}</pre>}
      {kind !== "ok" && <p className="jsa-rationale">{step.verdict.rationale}</p>}
      <Extras extra={step.verdict.extra} />
    </article>
  );
}

function FindingRow({ finding, index }: { finding: Finding; index: number }) {
  return (
    <article className="jsa-finding" data-reveal style={{ "--d": index } as CSSProperties}>
      <span className={`jsa-sev ${SEV_CLASS[finding.severity]}`}>{finding.severity}</span>
      <div>
        <h4>{finding.title}</h4>
        <p>
          <code>{finding.endpoint}</code> · {finding.cwe}
        </p>
      </div>
    </article>
  );
}

export default function JuiceShopDemo() {
  const steps = run.trace;
  const [cursor, setCursor] = useState(0); // steps revealed
  const [playing, setPlaying] = useState(true);
  const [speed, setSpeed] = useState(1);
  const timer = useRef<number | null>(null);
  const logRef = useRef<HTMLDivElement | null>(null);

  const sortedFindings = useMemo(
    () => [...run.findings].sort((a, b) => SEV_ORDER[a.severity] - SEV_ORDER[b.severity]),
    [],
  );

  const revealedFindingIds = useMemo(() => {
    // Each step records the id(s) of the finding it produced, so we reveal a
    // finding exactly when its originating step has played — matching on a
    // stable key, not on display titles (which differ between probe and verdict).
    const ids = new Set<string>();
    for (const s of steps.slice(0, cursor)) {
      for (const id of s.finding_ids ?? []) ids.add(id);
    }
    return ids;
  }, [cursor, steps]);

  const findingsSoFar = useMemo(
    () => sortedFindings.filter((f) => revealedFindingIds.has(f.id)),
    [sortedFindings, revealedFindingIds],
  );

  useEffect(() => {
    document.title = "Autonomous Juice Shop pentest agent — live demo | Taahirah Denmark";
    document
      .querySelector('meta[name="description"]')
      ?.setAttribute("content", "A live, replayable run of an autonomous security agent probing a local OWASP Juice Shop.");
  }, []);

  useEffect(() => initReveal(), [findingsSoFar.length]);

  useEffect(() => {
    if (!playing) {
      if (timer.current) window.clearInterval(timer.current);
      return;
    }
    if (cursor >= steps.length) {
      setPlaying(false);
      return;
    }
    timer.current = window.setInterval(() => {
      setCursor((c) => {
        if (c >= steps.length) return c;
        return c + 1;
      });
    }, 1100 / speed);
    return () => {
      if (timer.current) window.clearInterval(timer.current);
    };
  }, [playing, speed, cursor, steps.length]);

  useEffect(() => {
    if (logRef.current) logRef.current.scrollTop = logRef.current.scrollHeight;
  }, [cursor]);

  const restart = useCallback(() => {
    setCursor(0);
    setPlaying(true);
  }, []);

  const stepOnce = useCallback(() => {
    setPlaying(false);
    setCursor((c) => Math.min(c + 1, steps.length));
  }, [steps.length]);

  const done = cursor >= steps.length;
  const sc = run.severity_counts;

  return (
    <>
      <SiteNav variant="blog" />
      <main id="content" className="page jsa-page" tabIndex={-1}>
        <section className="jsa-hero" data-reveal>
          <a className="text-link article-back" href="/blog/autonomous-juice-shop-pentest-agent/">
            <ArrowLeft size={16} aria-hidden="true" /> Read the case study
          </a>
          <p className="section-kicker">
            <span>Lab</span>
            Live demo
          </p>
          <h1>
            An agent that <em>hunts its own bugs.</em>
          </h1>
          <p className="section-lede">
            This is a real, recorded run of an autonomous security agent probing a local OWASP Juice Shop. Press play and
            watch it plan a probe, send it, read the response, and decide whether it found something — then escalate.
          </p>
          <div className="jsa-safety">
            <ShieldAlert size={18} aria-hidden="true" />
            <p>
              Replay only. No live vulnerable app and no live attacking agent are hosted here — that would be unsafe.
              Every request and response below was captured against a throwaway local instance.
            </p>
          </div>
        </section>

        <section className="jsa-meta" data-reveal>
          <div>
            <span>Target</span>
            <strong>{run.target}</strong>
          </div>
          <div>
            <span>Planner</span>
            <strong>{run.planner}</strong>
          </div>
          <div>
            <span>Steps</span>
            <strong>
              {run.steps_taken} / {run.step_budget}
            </strong>
          </div>
          <div>
            <span>Run time</span>
            <strong>{run.duration_s}s</strong>
          </div>
          <div className="jsa-sevrow">
            <span>Findings</span>
            <strong>
              {(["Critical", "High", "Medium", "Low"] as Severity[])
                .filter((s) => sc[s])
                .map((s) => (
                  <span key={s} className={`jsa-sev ${SEV_CLASS[s]}`}>
                    {sc[s]} {s}
                  </span>
                ))}
            </strong>
          </div>
        </section>

        <section className="jsa-stage">
          <div className="jsa-console">
            <div className="jsa-controls">
              <div className="jsa-console-title">
                <Terminal size={15} aria-hidden="true" /> agent loop
              </div>
              <div className="jsa-buttons">
                <button onClick={() => setPlaying((p) => !p)} disabled={done} className="jsa-btn">
                  {playing ? <Pause size={15} /> : <Play size={15} />}
                  {playing ? "Pause" : done ? "Done" : "Play"}
                </button>
                <button onClick={stepOnce} disabled={done} className="jsa-btn jsa-btn-ghost">
                  <SkipForward size={15} /> Step
                </button>
                <button onClick={restart} className="jsa-btn jsa-btn-ghost">
                  <RotateCcw size={15} /> Restart
                </button>
                <button
                  onClick={() => setSpeed((s) => (s === 1 ? 2 : s === 2 ? 4 : 1))}
                  className="jsa-btn jsa-btn-ghost"
                >
                  {speed}×
                </button>
              </div>
            </div>
            <div className="jsa-progress">
              <div className="jsa-progress-bar" style={{ width: `${(cursor / steps.length) * 100}%` }} />
            </div>
            <div className="jsa-log" ref={logRef}>
              {cursor === 0 && (
                <p className="jsa-idle">Press play to start the run. The agent begins with one probe per attack class.</p>
              )}
              {steps.slice(0, cursor).map((s, i) => (
                <StepCard key={s.step} step={s} active={i === cursor - 1 && !done} />
              ))}
              {done && (
                <p className="jsa-complete">
                  Run complete — {run.steps_taken} steps, {run.findings.length} findings, {run.duration_s}s.
                </p>
              )}
            </div>
          </div>

          <aside className="jsa-findings">
            <div className="jsa-findings-head">
              <h2>Findings</h2>
              <span>
                {findingsSoFar.length} / {run.findings.length}
              </span>
            </div>
            {findingsSoFar.length === 0 ? (
              <p className="jsa-idle">Confirmed findings appear here as the agent proves them.</p>
            ) : (
              findingsSoFar.map((f, i) => <FindingRow key={f.id} finding={f} index={i} />)
            )}
            <p className="jsa-hint" aria-hidden={revealedFindingIds.size === 0}>
              Each finding is de-duplicated and backed by the request/response shown in the console.
            </p>
          </aside>
        </section>

        <section className="jsa-design" data-reveal>
          <p className="section-kicker">
            <span>How</span>
            The loop
          </p>
          <h2>
            Plan, probe, <em>observe, adapt.</em>
          </h2>
          <pre className="jsa-diagram">{`  plan ──▶ pick a probe ──▶ execute (HTTP) ──▶ analyze ──▶ log finding
   ▲                                                          │
   └──────────────── observe & adapt ◀────────────────────────┘`}</pre>
          <p className="jsa-design-lede">
            The agent is handed three tools — an HTTP client, a response analyzer, and a structured findings logger — and
            a bounded step budget. It starts with one probe per attack class, then adapts: a confirmed injection point is
            escalated into column-count discovery and credential exfiltration; a directory listing triggers targeted file
            downloads. The run you just watched did all of that on its own.
          </p>

          <div className="jsa-swarm">
            <h3>Scaling to a swarm</h3>
            <ul>
              <li>
                <strong>Work queue</strong> of (endpoint × attack class) leases, seeded by a crawl; adaptive follow-ups go
                back on the queue so any worker can take them.
              </li>
              <li>
                <strong>Coordinator</strong> owns the global budget and the one source of truth for scope — workers can
                only be narrowed, never widened.
              </li>
              <li>
                <strong>Shared findings store</strong> keyed by fingerprint for atomic dedupe and severity rollup.
              </li>
              <li>
                <strong>Per-agent token buckets</strong> so N workers never outrun a single target's rate limit.
              </li>
            </ul>
          </div>

          <div className="jsa-links">
            <a className="button button-primary" href="/files/juice-shop-agent-findings-report.md" download>
              <Download size={16} aria-hidden="true" /> Download the findings report
            </a>
            <a className="text-link" href="/blog/autonomous-juice-shop-pentest-agent/">
              Read the full case study <ArrowUpRight size={15} aria-hidden="true" />
            </a>
          </div>
        </section>
        <Footer />
      </main>
    </>
  );
}
