"""The agent's tools: HTTP request, response analysis, findings logging.

These are deliberately small and composable — the three capabilities an LLM (or
the heuristic planner) is given to work with. Each tool call is recorded so the
whole run can be replayed as evidence later.
"""

from __future__ import annotations

import http.client
import json
import time
import urllib.error
import urllib.parse
import urllib.request
from dataclasses import dataclass, field
from typing import Any

from .config import Config


# --------------------------------------------------------------------------- #
# Tool 1: HTTP request                                                         #
# --------------------------------------------------------------------------- #
@dataclass
class HttpResponse:
    status: int
    headers: dict[str, str]
    body: str
    elapsed_ms: int
    request: dict[str, Any]
    error: str | None = None

    def json(self) -> Any:
        try:
            return json.loads(self.body)
        except Exception:
            return None


class _ScopedRedirectHandler(urllib.request.HTTPRedirectHandler):
    """Re-applies the scope gate to every redirect target.

    urllib follows 3xx responses automatically, which would otherwise let an
    in-scope host hand the client a ``Location`` pointing anywhere. We re-check
    each hop so the allow-list stays a hard boundary; an out-of-scope target
    raises ``ScopeError`` and the request is recorded as a failed hop, not
    followed.
    """

    def __init__(self, cfg: Config):
        super().__init__()
        self.cfg = cfg

    def redirect_request(self, req, fp, code, msg, headers, newurl):
        self.cfg.assert_in_scope(newurl)
        return super().redirect_request(req, fp, code, msg, headers, newurl)


class HttpTool:
    """A minimal HTTP client scoped to the allow-list.

    Uses an opener with proxies disabled so localhost traffic never leaves the
    box. Every request builds a self-contained evidence record (method, url,
    headers, body) that is safe to store and show.
    """

    name = "http_request"
    description = (
        "Send an HTTP request to the in-scope target and return status, headers "
        "and body. Args: method, path, query (dict), json_body (dict), headers (dict)."
    )

    def __init__(self, cfg: Config):
        self.cfg = cfg
        # Force "no proxy" so localhost is reached directly even when a global
        # HTTPS_PROXY is set in the environment, and re-check the scope gate on
        # every redirect so a redirect can never walk the agent off the
        # allow-list (an in-scope host redirecting to an out-of-scope one).
        self._opener = urllib.request.build_opener(
            urllib.request.ProxyHandler({}),
            _ScopedRedirectHandler(cfg),
        )

    def request(
        self,
        method: str = "GET",
        path: str = "/",
        query: dict | None = None,
        json_body: dict | None = None,
        headers: dict | None = None,
    ) -> HttpResponse:
        url = self.cfg.target.rstrip("/") + "/" + path.lstrip("/")
        if query:
            url += ("&" if "?" in url else "?") + urllib.parse.urlencode(query)

        self.cfg.assert_in_scope(url)  # hard scope gate

        hdrs = {"User-Agent": "juice-shop-agent/0.1 (local-security-lab)"}
        if headers:
            hdrs.update(headers)
        data = None
        if json_body is not None:
            data = json.dumps(json_body).encode()
            hdrs.setdefault("Content-Type", "application/json")

        req = urllib.request.Request(url, data=data, method=method.upper(), headers=hdrs)
        record = {
            "method": method.upper(),
            "url": url,
            "headers": hdrs,
            "body": json.dumps(json_body) if json_body is not None else None,
        }

        def _read(stream) -> bytes:
            # Some Juice Shop endpoints (e.g. the /ftp serve-index page) send a
            # Content-Length that is a few bytes off, which makes urllib raise
            # IncompleteRead. The bytes we got are still valid evidence.
            try:
                return stream.read()
            except http.client.IncompleteRead as e:
                return e.partial

        t0 = time.time()
        try:
            resp = self._opener.open(req, timeout=self.cfg.request_timeout)
            raw = _read(resp)
            status, resp_headers = resp.status, dict(resp.headers)
        except urllib.error.HTTPError as e:
            raw = _read(e)
            status, resp_headers = e.code, dict(e.headers or {})
        except Exception as e:  # network error, timeout, scope, etc.
            return HttpResponse(0, {}, "", int((time.time() - t0) * 1000), record, str(e))

        body = raw.decode("utf-8", "replace")
        return HttpResponse(
            status=status,
            headers=resp_headers,
            body=body,
            elapsed_ms=int((time.time() - t0) * 1000),
            request=record,
        )


# --------------------------------------------------------------------------- #
# Tool 2: Findings logger                                                      #
# --------------------------------------------------------------------------- #
@dataclass
class Finding:
    id: str
    title: str
    attack_class: str
    severity: str  # Critical | High | Medium | Low | Info
    cwe: str
    endpoint: str
    rationale: str
    evidence: dict[str, Any]
    confirmed: bool = True


class FindingsLogger:
    """Collects de-duplicated findings plus a full step-by-step run log."""

    name = "log_finding"
    description = "Record a structured, de-duplicated security finding with evidence."

    def __init__(self, cfg: Config):
        self.cfg = cfg
        self.findings: list[Finding] = []
        self.steps: list[dict] = []
        self._seen: set[str] = set()

    def _truncate(self, text: str) -> str:
        if text is None:
            return ""
        return text if len(text) <= self.cfg.evidence_cap else text[: self.cfg.evidence_cap] + " …[truncated]"

    def evidence_from(self, resp: HttpResponse, extra: dict | None = None) -> dict:
        ev = {
            "request": resp.request,
            "response": {
                "status": resp.status,
                "headers": {k: resp.headers.get(k) for k in list(resp.headers)[:12]},
                "body_excerpt": self._truncate(resp.body),
            },
            "elapsed_ms": resp.elapsed_ms,
        }
        if extra:
            ev.update(extra)
        return ev

    def add(self, finding: Finding) -> bool:
        if finding.id in self._seen:
            return False
        self._seen.add(finding.id)
        self.findings.append(finding)
        return True

    def record_step(self, step: dict) -> None:
        self.steps.append(step)

    def severity_counts(self) -> dict[str, int]:
        order = ["Critical", "High", "Medium", "Low", "Info"]
        counts = {s: 0 for s in order}
        for f in self.findings:
            counts[f.severity] = counts.get(f.severity, 0) + 1
        return counts
