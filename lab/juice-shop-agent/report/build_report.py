#!/usr/bin/env python3
"""Render runs/latest.json into a human-readable Markdown findings report.

Usage: python report/build_report.py  (run from the project root)
"""

import json
import os

SEV_ORDER = {"Critical": 0, "High": 1, "Medium": 2, "Low": 3, "Info": 4}
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))


def fmt_evidence(ev: dict) -> str:
    req = ev.get("request", {})
    resp = ev.get("response", {})
    lines = ["```http"]
    body = f"\n\n{req.get('body')}" if req.get("body") else ""
    lines.append(f"{req.get('method','GET')} {req.get('url','')}{body}")
    lines.append("```")
    lines.append("")
    lines.append(f"**Response:** `{resp.get('status')}` · {ev.get('elapsed_ms','?')} ms")
    excerpt = (resp.get("body_excerpt") or "").strip()
    if excerpt:
        excerpt = excerpt[:600]
        lines.append("")
        lines.append("```")
        lines.append(excerpt)
        lines.append("```")
    extra = {k: v for k, v in ev.items() if k not in ("request", "response", "elapsed_ms")}
    if extra:
        lines.append("")
        lines.append("```json")
        lines.append(json.dumps(extra, indent=2)[:900])
        lines.append("```")
    return "\n".join(lines)


def main():
    run = json.load(open(os.path.join(ROOT, "runs", "latest.json")))
    sc = run["severity_counts"]
    findings = sorted(run["findings"], key=lambda f: SEV_ORDER.get(f["severity"], 9))

    out = []
    out.append("# Juice Shop Agent — Findings Report\n")
    out.append(f"- **Target:** `{run['target']}` (local, authorized training instance)")
    out.append(f"- **Planner:** {run['planner']}")
    out.append(f"- **Run:** {run['started_at']} → {run['finished_at']} ({run['duration_s']} s)")
    out.append(f"- **Steps:** {run['steps_taken']} / {run['step_budget']} budget")
    out.append(
        f"- **Findings:** {len(findings)} — "
        + ", ".join(f"{sc[s]} {s}" for s in ['Critical','High','Medium','Low'] if sc.get(s))
    )
    out.append("\n> Every item below is backed by a real request/response captured during the run.\n")
    out.append("## Summary\n")
    out.append("| # | Severity | Finding | CWE | Endpoint |")
    out.append("| - | -------- | ------- | --- | -------- |")
    for i, f in enumerate(findings, 1):
        out.append(f"| {i} | {f['severity']} | {f['title']} | {f['cwe']} | `{f['endpoint']}` |")
    out.append("\n---\n")

    for i, f in enumerate(findings, 1):
        out.append(f"## {i}. {f['title']}  \n")
        out.append(f"**Severity:** {f['severity']}  ·  **{f['cwe']}**  ·  **Endpoint:** `{f['endpoint']}`\n")
        out.append(f"{f['rationale']}\n")
        out.append("**Evidence**\n")
        out.append(fmt_evidence(f["evidence"]))
        out.append("\n")

    out.append("---\n")
    out.append("## Remediation themes\n")
    out.append(
        "- **Parameterize every query.** The login bypass and the search exfiltration "
        "are the same root cause: user input concatenated into SQL. Use bound parameters / an ORM query builder.\n"
        "- **Fail closed, quietly.** Return generic errors; never ship stack traces, file paths or the DB engine to clients.\n"
        "- **Authenticate and authorize server-side.** Admin config and user collections must check a role on the server, not hide a link.\n"
        "- **Don't serve the filesystem.** Remove static directory listings; keep backups and secrets out of the web root.\n"
        "- **Set security headers.** Add a strict Content-Security-Policy and HSTS; drop information-leaking headers.\n"
    )
    report = "\n".join(out) + "\n"
    dest = os.path.join(ROOT, "report", "findings-report.md")
    with open(dest, "w") as fh:
        fh.write(report)
    print(f"wrote {dest} ({len(report)} bytes)")


if __name__ == "__main__":
    main()
