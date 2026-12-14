import runData from "./juice-shop-run.json";

export type Severity = "Critical" | "High" | "Medium" | "Low" | "Info";

export type Evidence = {
  request?: { method?: string; url?: string; headers?: Record<string, string>; body?: string | null };
  response?: { status?: number; headers?: Record<string, string>; body_excerpt?: string };
  elapsed_ms?: number;
  [key: string]: unknown;
};

export type Finding = {
  id: string;
  title: string;
  attack_class: string;
  severity: Severity;
  cwe: string;
  endpoint: string;
  rationale: string;
  evidence: Evidence;
  confirmed: boolean;
};

export type TraceStep = {
  step: number;
  probe_id: string;
  attack_class: string;
  title: string;
  severity: Severity;
  cwe: string;
  plan_note: string;
  request: { method: string; path: string; query: Record<string, string> | null; json_body: Record<string, unknown> | null; url: string };
  response: { status: number; elapsed_ms: number; excerpt: string };
  verdict: { vulnerable: boolean; matched: boolean; severity: Severity; rationale: string; extra: Record<string, unknown> | null };
  finding_ids: string[];
};

export type AgentRun = {
  target: string;
  planner: string;
  started_at: string;
  finished_at: string;
  duration_s: number;
  steps_taken: number;
  step_budget: number;
  severity_counts: Record<Severity, number>;
  findings: Finding[];
  trace: TraceStep[];
};

export const run = runData as unknown as AgentRun;
