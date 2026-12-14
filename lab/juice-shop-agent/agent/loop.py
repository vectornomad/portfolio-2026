"""The agent loop: plan -> execute -> observe -> log -> repeat (bounded).

This is the orchestrator a swarm would run many copies of. It is deliberately
small: the intelligence is in the planner and analyzer, the safety is in the
config scope gate, and the output is a fully replayable JSON run.
"""

from __future__ import annotations

import json
import os
import time
from dataclasses import asdict
from datetime import datetime, timezone

from .config import Config
from .planner import HeuristicPlanner
from .probes import Analyzer, Finding
from .tools import FindingsLogger, HttpTool


def _make_planner(cfg: Config):
    if cfg.planner == "llm":
        from .llm import LLMPlanner
        return LLMPlanner()
    return HeuristicPlanner()


def run(cfg: Config | None = None) -> dict:
    cfg = cfg or Config()
    http = HttpTool(cfg)
    analyzer = Analyzer()
    logger = FindingsLogger(cfg)
    planner = _make_planner(cfg)

    started = datetime.now(timezone.utc)
    print(f"[agent] target={cfg.target} planner={planner.name} budget={cfg.max_steps}")

    step = 0
    while step < cfg.max_steps:
        probe = planner.next_action(logger.steps)
        if probe is None:
            break
        step += 1

        resp = http.request(
            method=probe.method,
            path=probe.path,
            query=probe.query,
            json_body=probe.json_body,
        )
        verdict = analyzer.analyze(probe, resp)

        vulnerable = bool(verdict.get("vulnerable"))
        # The finding's id is the stable key that ties this step to the finding
        # it produced, so a replay can match them without guessing from titles.
        finding_id = f"{probe.attack_class}:{probe.check}:{probe.path}"

        body_excerpt = (resp.body or "")[:360]
        step_record = {
            "step": step,
            "probe_id": probe.id,
            "attack_class": probe.attack_class,
            "title": probe.title,
            "severity": probe.severity,
            "cwe": probe.cwe,
            "plan_note": probe.note,
            "request": {
                "method": probe.method,
                "path": probe.path,
                "query": probe.query,
                "json_body": probe.json_body,
                "url": resp.request.get("url"),
            },
            "response": {
                "status": resp.status,
                "elapsed_ms": resp.elapsed_ms,
                "excerpt": body_excerpt,
            },
            "verdict": {
                "vulnerable": vulnerable,
                "matched": bool(verdict.get("matched")),
                "severity": verdict.get("severity", probe.severity),
                "rationale": verdict.get("rationale"),
                "extra": verdict.get("extra"),
            },
            "finding_ids": [finding_id] if vulnerable else [],
        }
        logger.record_step(step_record)

        flag = "VULN" if vulnerable else ("match" if verdict.get("matched") else "ok ")
        print(f"[{step:02d}] {flag:5} {probe.attack_class:22} {probe.title}")

        if vulnerable:
            logger.add(Finding(
                id=finding_id,
                title=verdict.get("title", probe.title),
                attack_class=probe.attack_class,
                severity=verdict.get("severity", probe.severity),
                cwe=verdict.get("cwe", probe.cwe),
                endpoint=f"{probe.method} {probe.path}",
                rationale=verdict.get("rationale", ""),
                evidence=logger.evidence_from(resp, verdict.get("extra")),
            ))

        if hasattr(planner, "observe"):
            planner.observe(probe, verdict, resp)

        time.sleep(cfg.delay_s)

    finished = datetime.now(timezone.utc)
    result = {
        "target": cfg.target,
        "planner": planner.name,
        "started_at": started.isoformat(),
        "finished_at": finished.isoformat(),
        "duration_s": round((finished - started).total_seconds(), 2),
        "steps_taken": step,
        "step_budget": cfg.max_steps,
        "severity_counts": logger.severity_counts(),
        "findings": [asdict(f) for f in logger.findings],
        "trace": logger.steps,
    }

    os.makedirs(cfg.run_dir, exist_ok=True)
    stamp = started.strftime("%Y%m%dT%H%M%SZ")
    out = os.path.join(cfg.run_dir, f"run-{stamp}.json")
    latest = os.path.join(cfg.run_dir, "latest.json")
    with open(out, "w") as fh:
        json.dump(result, fh, indent=2)
    with open(latest, "w") as fh:
        json.dump(result, fh, indent=2)

    print(f"\n[agent] {len(logger.findings)} findings in {step} steps -> {out}")
    for f in logger.findings:
        print(f"   - [{f.severity}] {f.title} ({f.cwe})")
    return result
