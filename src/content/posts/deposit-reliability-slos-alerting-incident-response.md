---
title: "Deposit Reliability: SLOs, Alerting & Incident Response"
date: 2026-12-14
excerpt: "An independent case study on Square seller payouts and Cash App direct deposits: proposed SLOs, Datadog alerting, incident runbooks and a sample postmortem."
published: true
download: "/files/deposit-reliability-case-study.docx"
downloadLabel: "Download the Word document (.docx)"
---

_Prepared by Taahirah Denmark  |  December 14, 2026  |  v1.0_

> Independent design exercise. This document uses public product behavior, not internal Block architecture or production data. All targets, metric names, escalation roles, controls and incident details below are proposed or fictional.

## 1. Scope and customer expectations

The objective is timely access to funds, not merely a successful API call. Measure the two money flows separately: outbound seller payouts to a linked destination, and inbound payroll/ACH credits posted to a Cash App balance. A sent instruction is not proof that the recipient can spend the money.

| Flow | Published timing | Engineering interpretation |
| --- | --- | --- |
| Square standard | Before 5 p.m. PT: next business day. After cutoff: second business day; weekends and bank holidays affect timing. | Freeze the promised arrival date using the applicable schedule and calendar. |
| Square manual | Typically next business day after the manual transfer. | Start at the accepted transfer request; use the computed arrival date. |
| Square instant / same-day | Instant is on demand, including weekends. Same-day is sent 15 minutes after configured close; eligibility and bank availability matter. | Instant: minute-scale objective. Same-day dispatch and receipt are separate signals. |
| Square → Cash App | Standard transfers to Cash App can take up to four business days, excluding weekends/holidays. | Separate destination cohort; do not apply external-bank deadline. |
| Cash App direct deposit | Funds are made available on receipt, potentially up to two days earlier than many banks; first deposit may take longer depending on employer. | Start platform posting clock at verified receipt. Early payday is not guaranteed. |

Public references: [Square transfer options](https://squareup.com/help/us/en/article/3807-deposit-options-with-square); [Square close of day](https://squareup.com/help/us/en/article/5439-customize-your-close-of-day); [Cash App direct deposit overview](https://cash.app/spend). Accessed December 14, 2026.

Scope: US deposits, USD, eligible positive credits; not card authorizations, cash-out, paper money, reversals or chargebacks. Track those separately when relevant to diagnosis.

## 2. Proposed service-level indicators and objectives

All objectives use a rolling 30-day window, based on distinct deposits whose deadlines matured in that window. Dates are computed in the destination’s applicable time zone, then stored in UTC; standard Square cutoff logic uses America/Los_Angeles and the bank-business-day calendar. Use the displayed promised arrival date/time when trustworthy.

| Cohort / SLI | Good event and deadline | 30-day SLO |
| --- | --- | --- |
| SQ standard, manual, Square → Cash App (separate) | Eligible expected payout credited by the published or quoted arrival deadline. A date-only promise is operationalized as 23:59:59 destination-local time; sooner quoted times take precedence. | 99.5% each, 0.5% budget |
| SQ instant | Accepted eligible request credited within 5 elapsed minutes. This is a proposed measurable interpretation of instant. | 99.9%, 0.1% budget |
| SQ same-day | Eligible scheduled payout submitted within 1 minute of its scheduled dispatch time (close + 15 min). Separate credit SLI: by quoted arrival; if no quote, track against dispatch + 5 min as a proposed target. | 99.9% dispatch, 99.5% credit |
| CA received-to-available | Eligible inbound ACH credit becomes spendable in the app within 5 elapsed minutes of verified receipt / release eligibility. | 99.9%, 0.1% budget |
| CA expected-payday coverage | Among independently verified payroll expectations with a known payday, credit available by end of scheduled payday, regardless of sender delay. Diagnostic outcome, not a public guarantee. | 99.5% aspirational, 0.5% budget |

### Formula and error budget

SLI = good ÷ (good + bad) × 100%. Bad means a missed deadline, including unresolved or failed credits. Error budget = (1 − target) × matured eligible deposits. For 200,000 deposits and 99.9%, allow 200 late deposits. Do not average daily percentages or treat zero denominator as 100%.

Dashboard each cohort independently and by partner/rail; publish an additional amount-weighted on-time ratio (on-time cents ÷ due cents), overdue customer count, and latency p50/p95/p99. Amount and percentile metrics are diagnosis, not substitutes for the count SLO.

Targets are initial engineering choices; validate against observed volume, published terms, partner capabilities and actual user harm before adopting.

## 3. Measurement contract and telemetry

### End-to-end lifecycle

Expected obligation → eligible → scheduled / received → rail submission or ingestion → confirmed posting → spendable. Preserve failed, returned, canceled and held states with a reason, source and event time. For Cash App, distinguish receiving a file from receipt of a release-eligible individual credit.

**Deposit identity.** One immutable obligation ID per seller payout or inbound credit; reconcile multiple attempts to the same ID. Join quantities by currency and integer cents. Synthetic schema: obligation_id, product, rail, partner, flow, expected_at, eligible_at, due_at, sent_at, ack_at, available_at, state, reason, amount_cents, evidence_source, policy_version.

**Deadline evaluator.** Materialize expected Square obligations from the settlement ledger before dispatch (detects never-created payouts); ingest Cash App credits from a durable partner receipt manifest before posting. For payday coverage, require an independently confirmed payroll expectation. Evaluate each cohort once at due_at + 2 minutes for telemetry grace; judge actual event time against due_at, not grace time. Emit exactly one good or bad count via durable outbox and deduplicated aggregation; late recovery does not erase an outage.

**Evidence and coverage.** Square’s Payouts API provides arrival_date, status and end_to_end_id; SENT indicates dispatch and PAID indicates completion, not independently verified external spendability. Use bank confirmation/reconciliation as credit evidence; if unavailable, label a separate PAID proxy and report confirmation coverage. For Cash App use matched balance ledger and available-to-spend state. Unknown receipt before payroll arrival is not a posting failure; show missing expectation coverage separately.

**Exclusions.** Exclude only pre-deadline documented ineligible transactions, canceled obligations or legitimately restricted funds under approved policy. Report count/amount and reason; never remove valid failures, late partner posts or retries after the fact. If evidence is missing at deadline, classify as bad (unconfirmed) and review in a separate auditable correction report; do not silently backfill good counts.

Public references: [Square Payout object](https://developer.squareup.com/reference/square/objects/payout); [Payout status definitions](https://developer.squareup.com/reference/square/enums/PayoutStatus). Accessed December 14, 2026.

### Instrumentation and tags

Use proposed custom metrics: deposit.slo.good / bad (COUNT), deposit.overdue.count / oldest_seconds / amount_usd (GAUGE), deposit.stage.oldest_seconds (GAUGE), deposit.latency_seconds (DISTRIBUTION), deposit.evaluator.heartbeat (GAUGE). Emit zero gauges and heartbeat every minute even when no deposits are due. Tag env:prod, cohort, rail, partner, stage and region with bounded values. Keep IDs, trace details, amounts per customer and account details out of metric tags; store only access-controlled redacted logs and traces.

## 4. Datadog monitoring and alert thresholds

Create one metric-based, By Count SLO per objective. In Datadog, define good and bad event queries separately. Example cohort: ca_received.

**Good:** `sum:deposit.slo.good{env:prod,cohort:ca_received}.as_count()`  
**Bad:** `sum:deposit.slo.bad{env:prod,cohort:ca_received}.as_count()`

Set 30-day target to 99.9% (use 99.5% for the specified Square and payday cohorts). Set warning at 50% budget consumption and critical at 100%; route budget exhaustion to service owner and incident lead for active harm.

Burn = observed bad fraction ÷ (1 − objective). Configure native multi-window burn alerts: both windows must meet threshold. For a 99.9% target, 14.4× = 1.44% bad; for 99.5%, 14.4× = 7.2%.

| Monitor | Trigger (proposed) | Action |
| --- | --- | --- |
| Fast burn | ≥14.4× over 1 h AND 5 min (≈2% of 30-day budget in 1 h at steady rate). | Page on-call; P1 assessment |
| Sustained burn | ≥6× over 6 h AND 30 min (≈5% budget in 6 h at steady rate). | Page on-call; P2/P1 |
| Slow burn | ≥1× over 48 h AND 4 h; use a ticket for non-urgent trend. | Owner ticket |
| Overdue count / value | By cohort: ≥10 overdue or ≥$10k overdue for 5 min; ≥100 or ≥$100k for 5 min → P1 assessment. | Page; low-volume safeguard |
| Oldest overdue | Any instant / CA credit >15 min overdue for 5 min; standard / manual / same-day >60 min overdue for 5 min. | Page even if one deposit |
| Stage backlog | Oldest unposted eligible CA >180 s; instant unsent >180 s; scheduled Square batch not submitted within 5 min of expected dispatch, sustained 5 min. | Page early; investigate stage |
| Evaluator health | Heartbeat absent for 3 min or below 1 for 3 min; separate source-manifest freshness monitor vs expected delivery cadence. | Page monitoring owner |

Example threshold query: `min(last_5m):max:deposit.overdue.count{env:prod} by {cohort} >= 10`. Create analogous amount, age and stage gauge monitors. Clear at <5 deposits for 5 minutes for count monitor; set equivalent recovery hysteresis elsewhere. Use explicit zeros and notify on missing critical gauges/heartbeat. For burn alerts keep no-data distinct from healthy; use overdue/heartbeat monitors even if no SLO events exist.

Public references: [Datadog metric SLOs](https://docs.datadoghq.com/service_level_objectives/metric/); [Burn rate alerts](https://docs.datadoghq.com/service_level_objectives/burn_rate/); [Missing data handling](https://docs.datadoghq.com/monitors/guide/on_missing_data/). Accessed December 14, 2026.

## 5. Runbook: deposit missing or delayed

Trigger: deposit alert, support escalation, reconciliation gap, or partner notification. The first goal is to establish whether the customer’s deposit is truly overdue and whether money is missing, delayed or merely misreported.

| Severity | Criteria and initial response |
| --- | --- |
| P1 / major | Active fast-burn or large/widening cohort (≥100 overdue or ≥$100k for 5 min); any credible duplicate, missing ledger funds or integrity issue regardless of count. Acknowledge within 5 min; appoint incident commander; engage partner/ledger owners. |
| P2 / degraded | Sustained burn, ≥10 overdue or ≥$10k for 5 min, oldest-deposit page, or credible isolated late cases. Acknowledge within 15 min; investigate and escalate on worsening. |
| P3 / case | Within public timing window, first deposit/employer uncertainty, expected calendar delay or isolated support inquiry without measured service breach. Support follows up; escalate confirmed overdue. |

### First 15 minutes — verify, scope, classify

**1. Acknowledge and coordinate.** Open an incident record; assign incident commander (IC), money-movement engineer, ledger/reconciliation lead and communications owner. Record UTC time, alert, deployment IDs, affected cohort and current counts. Pause risky changes to affected path.

**2. Confirm deadlines.** Square: identify transfer type, seller schedule, timezone, cutoff, bank holiday, linked destination and payout status; verify payments settled and are eligible. Recompute due date with policy version, preserving original promise. Cash App: determine expected payday, employer submission and verified receiving manifest; confirm account eligibility and first-deposit setup. Do not promise an early paycheck.

**3. Bound impact.** Compare good/bad counts, overdue age and dollars by cohort, rail, partner and deployment version. Check whether the evaluator/manifest feed is fresh. Inspect a small set of redacted trace IDs for representative failures and successes. Check support volume and independent reconciliation totals.

**4. Find the first divergent stage.** Compare expected obligations to created payouts or incoming receipt manifest, then rail submissions, acknowledgments, returns, ledger postings and available balance. Determine whether delay is inside the platform, at an external institution, or an observability discrepancy. If unknown, maintain active investigation.

Public references: [Square missing-transfer troubleshooting](https://squareup.com/help/us/en/article/8328-troubleshoot-missing-transfers); [Square payout webhooks](https://developer.squareup.com/reference/square/payouts-api/webhooks); [Cash App status](https://status.cash.app/); [Square status history](https://www.issquareup.com/history). Accessed December 14, 2026.

## 6. Runbook: containment, recovery and communications

| Evidence | Next action / safeguard |
| --- | --- |
| No obligation or submission | Compare settlement eligibility and scheduler watermark; check job execution, retry backlog and deployment changes. Stop problematic rollout; restore scheduling or controlled replay after verifying no submission exists. |
| Sent, no acknowledgment / unknown outcome | Check rail/partner availability and trace correlation. Escalate to banking operations with counts, timing and securely transmitted trace references. Do not blindly re-send; reconcile until disposition is known. |
| ACK / confirmed receipt, not available | Check ledger write failures, lock contention, queue offsets, dedupe conflicts and visibility lag. Roll back faulty code or restore workers. Replay only verified unposted obligations using stable idempotency keys. |
| Failed, returned or held | Read partner reason codes and approved restriction state. Route to operations/risk; follow approved return or correction workflow. Do not bypass holds, alter balances manually or disclose sensitive details. |
| Posted, app shows missing | Compare available ledger balance versus read-model/cache version and customer-visible state. Repair stale projections; do not create a new credit. |

### Controlled recovery checklist

- Get ledger/operations approval. Verify each candidate’s state; dry-run counts and cents using existing obligation IDs and idempotency keys. Canary, observe and expand in waves. Stop on duplicates, mismatches or ambiguous acknowledgments.

- Reconcile expected count and cents = posted + unresolved + documented returns/holds (exclusive states). Verify available balances or bank confirmations, and absence of duplicates or unexplained ledger differences.

- Close after backlog clears or is dispositioned, 60 min of active traffic without new misses (or next standard batch verified), healthy monitoring and reconciliation sign-off. Preserve historical SLO misses.

### Communication cadence

IC updates every 15 min for P1, 30 min for P2: impact, facts, mitigation, uncertainty and next update. Support uses authenticated channels; never expose PII or promise an unverified ETA. Sample customer update:

> “We are investigating delays affecting some direct deposits and working to restore posting and verify balances. Please do not request a replacement payment solely because it is delayed. Our next update will be in 30 minutes.”

## 7. Sample postmortem — fictional incident

**INC-DEMO-001 | Cash App inbound ACH posting delay | December 8, 2026 | P1 | Closed**

Hypothetical, not an actual Cash App incident. All times UTC; metrics and service names are invented for illustration.

### Customer impact and SLO

A deployment caused 240 eligible direct deposits totaling $312,000 to miss the proposed 5-minute availability deadline. The affected cohort saw 240 misses out of 10,000 matured deposits in the alert hour (2.4% bad; 24× burn), including 120 of 5,000 in the final 5 minutes (2.4%; 24×). No duplicate credits or permanent loss was found after reconciliation.

Illustrative 30-day cohort: 200,000 matured deposits, 240 misses and no other misses. SLI = 99.88% versus 99.9% target; allowed misses = 200; 120% of budget consumed. Recovery restores future reliability, but does not erase these misses.

| UTC | Event |
| --- | --- |
| 09:00 | New posting worker version rolls out; some receipt records stall on transient ledger locks. |
| 09:10 | Affected eligible credits begin exceeding their 5-minute deadline; backlog grows. |
| 09:17 | Fast-burn and overdue alerts fire after evaluator grace; engineer acknowledges and IC declares P1. |
| 09:25 | Trace correlation identifies retry suppression on transient lock errors; halt rollout and page ledger team. |
| 09:33 | Rollback complete; reconcile manifest against ledger, verify absence of credits for replay candidate IDs. |
| 09:42 | Canary replay reconciles; proceed in bounded waves with stable idempotency keys. |
| 10:08 | All affected credits are available; totals match, no duplicates found. |
| 11:08 | 60 minutes without new misses during activity; IC closes after operations sign-off. |

### Root cause and contributing factors

The new worker incorrectly marked a retryable database lock as a terminal processing outcome, preventing automatic retries. A weak test suite omitted contention and post-commit acknowledgment loss; worker success metrics tracked queue acknowledgment rather than confirmed spendability. Deadline and backlog alerts exposed the customer impact.

## 8. Postmortem action plan and validation

| Action / owner | Due after incident; acceptance criterion |
| --- | --- |
| Retry classification / posting team | 7 days; distinguish transient vs permanent errors; inject locks and verify recovery without duplicate credits. |
| Durable outbox + idempotency / ledger | 14 days; simulate crash before/after commit, replay same obligation, assert one credit and exact cents. |
| Canary gate / SRE | 14 days; automatically pause rollout on oldest-stage or burn threshold; test synthetic payroll surge. |
| Independent receipt reconciliation / operations | 21 days; reconcile manifest vs available balances every 5 min; demonstrate detection of missing and duplicate credits. |

Review action status weekly until evidence is attached. Freeze risky rollout expansion until the spent SLO budget is addressed. The owner of the affected service accepts residual risk before re-enabling automated rollouts.

### Pre-production acceptance tests

| Scenario | Expected result |
| --- | --- |
| Standard payout before/after cutoff; Friday, holiday and DST boundaries | Deadline calculator matches published schedule and credited due date. Weekend gaps do not generate false pages. |
| Missing scheduled payout; duplicate or reordered events | Independent obligation inventory detects never-created payouts; evaluator counts each matured deposit once. |
| Valid ACH receipt held in posting queue; sender has not submitted | Only received eligible credit breaches posting SLO. Confirmed missing payday appears in diagnostic cohort; unverified expectation is unknown. |
| Delayed confirmation, stale status, unknown external disposition | Dashboard identifies absent evidence; no automated duplicate submission; bank confirmation coverage is visible. |
| Metric stream stopped; zero deposits due | Heartbeat pages for broken telemetry; empty cohort remains undefined, not 100% successful. |
| Replay after commit and before acknowledgment; partner outage | One credit per obligation, exact reconciliation totals; escalation fires and recovery query returns no unresolved mismatch. |

### Rollout checklist

Shadow-run the deadline evaluator against redacted historical and synthetic settlement/payroll cohorts. Compare expected vs observed deadlines with product and banking operations, assess late evidence rates, validate alert routing in a non-production Datadog project, and tune thresholds to avoid paging on normal partner schedules.
