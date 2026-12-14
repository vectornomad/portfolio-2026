"""Optional LLM planner — lets Claude drive the probe loop.

This is the "full autonomy" path. It is OFF by default because the recorded run
in this repo was produced with the heuristic planner (no API key was available
in the build environment). To enable it:

    export ANTHROPIC_API_KEY=sk-ant-...
    export AGENT_PLANNER=llm
    # optional, for a gateway/proxy:
    export ANTHROPIC_BASE_URL=https://api.anthropic.com

The model is given the tool catalog and the running observation log, and returns
the next probe as a JSON action. The loop still enforces the step budget and the
host allow-list, so the model can explore but cannot leave the local target.
"""

from __future__ import annotations

import json
import os
import urllib.request

from .probes import Probe, seed_probes

SYSTEM = """You are an autonomous web-application security agent running INSIDE a
sandbox against a single, intentionally vulnerable, LOCAL training app (OWASP
Juice Shop) that the operator owns. This is authorized. You may only use the
http_request tool against the in-scope local target.

Your job each turn: given the observations so far, pick the single most useful
next probe. Prefer confirming a flaw with concrete request/response evidence,
then escalating (e.g. a confirmed injection point -> extract data). Cover
distinct attack classes: sqli, broken_access_control, security_misconfig,
error_handling, recon. Do not repeat a probe that already produced a clear
verdict. Reply with ONLY a JSON object:
{"id","attack_class","title","check","method","path","query":{},"json_body":{},
 "severity","cwe","note"}
where "check" is one of: security_headers, sqli_login, verbose_error,
search_sqli_error, union_cols_match, search_union_exfil, ftp_listing, ftp_file,
admin_config, protected_endpoint. Return {"done": true} when further probing adds
little."""


class LLMPlanner:
    name = "llm"

    def __init__(self, model: str | None = None):
        self.model = model or os.environ.get("AGENT_MODEL", "claude-sonnet-4-5")
        self.base = os.environ.get("ANTHROPIC_BASE_URL", "https://api.anthropic.com").rstrip("/")
        self.key = os.environ.get("ANTHROPIC_API_KEY")
        if not self.key:
            raise RuntimeError(
                "AGENT_PLANNER=llm requires ANTHROPIC_API_KEY. "
                "Unset it to fall back to the heuristic planner."
            )
        self._bootstrap = seed_probes()
        self._opener = urllib.request.build_opener()

    def observe(self, probe, verdict, resp) -> None:  # LLM sees history in next_action
        return None

    def next_action(self, history: list[dict]) -> Probe | None:
        # Seed the first few turns deterministically so a run always has coverage,
        # then hand control to the model.
        if len(history) < len(self._bootstrap):
            return self._bootstrap[len(history)]

        prompt = {
            "model": self.model,
            "max_tokens": 600,
            "system": SYSTEM,
            "messages": [{
                "role": "user",
                "content": "Observations so far (JSON):\n" + json.dumps(history, indent=2)[:12000]
                + "\n\nReturn the next probe as JSON, or {\"done\": true}.",
            }],
        }
        req = urllib.request.Request(
            self.base + "/v1/messages",
            data=json.dumps(prompt).encode(),
            method="POST",
            headers={
                "content-type": "application/json",
                "anthropic-version": "2023-06-01",
                "x-api-key": self.key,
            },
        )
        resp = self._opener.open(req, timeout=60)
        payload = json.loads(resp.read())
        text = "".join(b.get("text", "") for b in payload.get("content", []) if b.get("type") == "text")
        try:
            start, end = text.index("{"), text.rindex("}") + 1
            action = json.loads(text[start:end])
        except Exception:
            return None
        if action.get("done"):
            return None
        return Probe(
            id=action.get("id", f"llm-{len(history)}"),
            attack_class=action.get("attack_class", "recon"),
            title=action.get("title", "LLM-chosen probe"),
            check=action.get("check", "security_headers"),
            method=action.get("method", "GET"),
            path=action.get("path", "/"),
            query=action.get("query") or None,
            json_body=action.get("json_body") or None,
            severity=action.get("severity", "Info"),
            cwe=action.get("cwe", ""),
            note=action.get("note", "Chosen by the LLM planner."),
        )
