# Juice Shop Pentest Agent

A small, scoped, autonomous security agent that probes a **local** OWASP Juice
Shop instance, confirms real vulnerabilities with request/response evidence, and
writes a structured findings report — plus a design for scaling one agent into a
coordinated **swarm**.

> **Educational / authorized use only.** Juice Shop is an intentionally
> vulnerable training app. This agent only ever talks to a local allow-list
> (`localhost`), enforced in `agent/config.py` before any socket is opened.
> Don't point it at anything you don't own.

---

## What it does

The agent runs a real decision loop with a bounded step budget:

```
  plan ──▶ pick a probe ──▶ execute (HTTP) ──▶ analyze response ──▶ log finding
   ▲                                                                   │
   └───────────────────── observe & adapt ◀───────────────────────────┘
```

It starts with one probe per **attack class** (recon, SQLi, broken access
control, security misconfig, error handling) and *adapts*: a confirmed injection
point is escalated into column-count discovery and then credential
exfiltration; a directory listing triggers targeted file downloads. Every step
is recorded to JSON so the whole run can be replayed as evidence.

### The three tools
The planner (heuristic or LLM) is given exactly three capabilities:

| Tool | File | Purpose |
| --- | --- | --- |
| `http_request` | `agent/tools.py` | Scoped HTTP client; captures a self-contained request/response evidence record. |
| `analyze_response` | `agent/probes.py` | Turns a response into a verdict (`vulnerable`, severity, CWE, rationale, evidence). |
| `log_finding` | `agent/tools.py` | De-duplicated, structured findings store + full step trace. |

## Quick start

```bash
# 1. Run Juice Shop locally
docker run --rm -p 3000:3000 bkimminich/juice-shop
#   (or: git clone the repo and `npm start`)

# 2. Run the agent (stdlib only — no pip install needed)
cd juice-shop-agent
python3 run.py
```

Output lands in `runs/` (`latest.json` + a timestamped copy). Render a report:

```bash
python3 report/build_report.py   # -> report/findings-report.md
```

### Configuration (env vars)

| Var | Default | Meaning |
| --- | --- | --- |
| `JUICE_SHOP_TARGET` | `http://localhost:3000` | Target (must resolve to the local allow-list). |
| `AGENT_MAX_STEPS` | `40` | Step budget. |
| `AGENT_PLANNER` | `heuristic` | `heuristic` or `llm`. |
| `AGENT_DELAY_S` | `0.15` | Politeness delay between requests. |

## Full LLM autonomy (optional)

The recorded run in this repo used the **heuristic planner** because the build
environment had no API key. To let Claude drive the loop instead:

```bash
export ANTHROPIC_API_KEY=sk-ant-...
export AGENT_PLANNER=llm
# optional gateway/proxy:
export ANTHROPIC_BASE_URL=https://api.anthropic.com
export AGENT_MODEL=claude-sonnet-4-5
python3 run.py
```

In `llm` mode (`agent/llm.py`) the model is handed the tool catalog and the
running observation log and returns the next probe as a JSON action. The loop
still enforces the **step budget** and the **host allow-list**, so the model can
explore freely but cannot leave the local target. The heuristic planner remains
the deterministic fallback and the reference for what "good coverage" looks like.

---

## Scaling into a swarm

One agent is sequential and bounded. Real coverage comes from running many
scoped workers in parallel behind a coordinator. The design below keeps the same
safety guarantees while fanning out.

```
                         ┌───────────────────────────┐
                         │        Coordinator          │
                         │  - seeds the work queue      │
                         │  - enforces global budget    │
                         │  - owns the scope allow-list │
                         └───────────┬─────────────────┘
                                     │  leases work items
             ┌───────────────────────┼───────────────────────┐
             ▼                       ▼                       ▼
     ┌──────────────┐        ┌──────────────┐        ┌──────────────┐
     │  Worker A     │        │  Worker B     │        │  Worker C     │
     │ attack class: │        │ attack class: │        │ attack class: │
     │ sqli          │        │ access-control│        │ misconfig     │
     │ (own token    │        │ (own token    │        │ (own token    │
     │  bucket)      │        │  bucket)      │        │  bucket)      │
     └──────┬───────┘        └──────┬───────┘        └──────┬───────┘
            │ findings + new leads   │                       │
            └───────────────┬────────┴───────────────────────┘
                            ▼
                 ┌─────────────────────────┐
                 │   Shared findings store   │
                 │  - dedupe by fingerprint  │
                 │  - severity rollup        │
                 │  - feeds new leads back    │
                 └─────────────────────────┘
```

**1. Work queue of (endpoint × attack class).**
The unit of work is a *lease*: "probe attack-class X against surface Y." The
coordinator seeds it from a crawl (routes, API endpoints, parameters) crossed
with the attack-class catalog. Workers pull leases; adaptive follow-ups (a
confirmed injection → exfil) are pushed back as new leases rather than run
inline, so any worker can pick them up.

**2. Orchestrator / coordinator.**
Holds the global step/time budget, the single source of truth for scope, and the
run manifest. It hands out leases, collects results, and decides when to stop
(budget exhausted, queue drained, or a severity threshold met).

**3. Per-agent scoping.**
Every worker inherits the same `assert_in_scope` allow-list. A worker can only
ever be *narrowed* (one host, one attack class), never widened. Scope lives with
the coordinator and is passed down immutably — a worker cannot grant itself a new
target.

**4. Finding dedupe + shared store.**
Findings are keyed by a stable fingerprint (`attack_class : check : normalized-endpoint`).
The shared store accepts the first, drops repeats, and rolls up severity counts.
This is already how `FindingsLogger` de-duplicates in-process; the swarm version
is the same idea behind a small service (SQLite/Redis/Postgres) with an atomic
"insert if new."

**5. Rate limiting.**
Each worker owns a **token bucket**; the coordinator caps the *aggregate* request
rate so N workers don't DoS a single target. Leases carry a cost; a worker blocks
until it has tokens. Per-host concurrency limits prevent thundering herds on one
endpoint.

**6. Backpressure & idempotency.**
Leases are idempotent (safe to retry) and time-boxed. A crashed worker's lease
expires and returns to the queue. Findings are append-only with dedupe, so a
re-run never double-reports.

### A pragmatic first implementation
- Queue: Redis list / stream (or `asyncio.Queue` for a single-box swarm).
- Store: SQLite with a `UNIQUE(fingerprint)` index — dedupe for free.
- Workers: `N` copies of this loop, each constructed with a narrowed `Config`
  (one `attack_class`, one shared token bucket, the coordinator's allow-list).
- Coordinator: seeds leases, tails the store, enforces the global budget, renders
  the merged report.

The single-agent loop here is already the worker; the swarm is mostly queue,
store and a rate budget around it.

---

## Repo layout

```
juice-shop-agent/
├── run.py                  # entrypoint
├── agent/
│   ├── config.py           # target + the host allow-list (safety gate)
│   ├── tools.py            # http_request, FindingsLogger (evidence capture)
│   ├── probes.py           # probe catalog + Analyzer (per-check verdicts)
│   ├── planner.py          # HeuristicPlanner (adaptive, default)
│   ├── llm.py              # LLMPlanner (optional, Claude-driven)
│   └── loop.py             # plan→execute→observe→log orchestrator
├── report/build_report.py  # runs/latest.json -> Markdown report
├── report/findings-report.md
└── runs/latest.json        # last recorded run (replayable evidence)
```
