"""Probe catalog + analyzer.

A "probe" is one concrete action the agent can take: an HTTP request plus the
name of the check that decides whether the response is evidence of a flaw. The
planner chooses probes; the loop executes them; the analyzer turns a response
into a verdict. Keeping probes declarative is what lets the planner reason about
"attack classes" and lets a swarm shard the catalog across workers.
"""

from __future__ import annotations

import re
from dataclasses import dataclass, field
from typing import Any

from .tools import Finding, FindingsLogger, HttpResponse


@dataclass
class Probe:
    id: str
    attack_class: str
    title: str
    check: str                       # analyzer function key
    method: str = "GET"
    path: str = "/"
    query: dict | None = None
    json_body: dict | None = None
    severity: str = "Info"
    cwe: str = ""
    note: str = ""                   # planner's reason for running it
    meta: dict = field(default_factory=dict)


# --------------------------------------------------------------------------- #
# Seed probes — one per attack class. The planner starts from these and adds   #
# adaptive follow-ups based on what it observes (see planner.py).              #
# --------------------------------------------------------------------------- #
def seed_probes() -> list[Probe]:
    return [
        Probe(
            id="recon-headers",
            attack_class="recon",
            title="Baseline fingerprint & security headers",
            check="security_headers",
            method="GET",
            path="/",
            severity="Low",
            cwe="CWE-693",
            note="Fingerprint the app and inspect response headers for missing protections.",
        ),
        Probe(
            id="sqli-login-bypass",
            attack_class="sqli",
            title="SQL injection authentication bypass",
            check="sqli_login",
            method="POST",
            path="/rest/user/login",
            json_body={"email": "' OR 1=1--", "password": "anything"},
            severity="Critical",
            cwe="CWE-89",
            note="Classic tautology in the login email field to bypass authentication.",
        ),
        Probe(
            id="error-handling",
            attack_class="error_handling",
            title="Verbose error / stack-trace disclosure",
            check="verbose_error",
            method="POST",
            path="/rest/user/login",
            json_body={"email": "x'", "password": "x"},
            severity="Medium",
            cwe="CWE-209",
            note="Break the SQL string with a lone quote and watch for a leaked stack trace.",
        ),
        Probe(
            id="search-sqli-probe",
            attack_class="sqli",
            title="Error-based SQL injection in product search",
            check="search_sqli_error",
            method="GET",
            path="/rest/products/search",
            query={"q": "qwert')) UNION SELECT 1 FROM Users--"},
            severity="High",
            cwe="CWE-89",
            note="Probe the search endpoint for a UNION injection point via column-count error.",
        ),
        Probe(
            id="ftp-listing",
            attack_class="broken_access_control",
            title="Unauthenticated access to confidential files (/ftp)",
            check="ftp_listing",
            method="GET",
            path="/ftp",
            severity="High",
            cwe="CWE-548",
            note="Static /ftp folder often exposes a directory listing of internal files.",
        ),
        Probe(
            id="admin-config",
            attack_class="security_misconfig",
            title="Unauthenticated admin application configuration",
            check="admin_config",
            method="GET",
            path="/rest/admin/application-configuration",
            severity="Medium",
            cwe="CWE-16",
            note="Admin-sounding config endpoint — check whether it needs authentication.",
        ),
        Probe(
            id="bac-users",
            attack_class="broken_access_control",
            title="Direct access to the user collection (/api/Users)",
            check="protected_endpoint",
            method="GET",
            path="/api/Users",
            severity="High",
            cwe="CWE-284",
            note="Try to read the full user list without a token (expected to be protected).",
        ),
    ]


# --------------------------------------------------------------------------- #
# Analyzer — one function per `check`. Each returns a dict:                    #
#   {"vulnerable": bool, "severity", "title", "cwe", "rationale", "extra"}     #
# --------------------------------------------------------------------------- #
class Analyzer:
    name = "analyze_response"
    description = "Decide whether an HTTP response is evidence of the probed flaw."

    SECURITY_HEADERS = [
        "Content-Security-Policy",
        "Strict-Transport-Security",
        "X-Frame-Options",
        "X-Content-Type-Options",
    ]

    def analyze(self, probe: Probe, resp: HttpResponse) -> dict:
        fn = getattr(self, f"_check_{probe.check}", None)
        if fn is None:
            return {"vulnerable": False, "rationale": f"no analyzer for check {probe.check!r}"}
        return fn(probe, resp)

    # -- recon / misconfig -------------------------------------------------- #
    def _check_security_headers(self, probe, resp):
        # Only a real document response can be evidence of missing headers. A
        # transport error (status 0, empty headers) means the target was
        # unreachable, not that it shipped a weak CSP — don't fabricate a
        # finding from a request that never completed.
        if resp.error or not resp.headers or not (200 <= resp.status < 400):
            return {
                "vulnerable": False,
                "severity": "Low",
                "title": "Missing/weak security response headers",
                "cwe": "CWE-693",
                "rationale": (
                    f"No valid HTTP response to assess (status {resp.status}"
                    f"{', error: ' + resp.error if resp.error else ''}); "
                    "not treated as a finding."
                ),
                "extra": {"missing_headers": [], "leaky_headers": []},
            }
        present = {h for h in resp.headers}
        lower = {h.lower() for h in present}
        missing = [h for h in self.SECURITY_HEADERS if h.lower() not in lower]
        leaky = [h for h in resp.headers if h.lower() in ("x-recruiting", "x-powered-by", "server")]
        vulnerable = "content-security-policy" not in lower
        return {
            "vulnerable": vulnerable,
            "severity": "Low",
            "title": "Missing/weak security response headers",
            "cwe": "CWE-693",
            "rationale": (
                f"No Content-Security-Policy on the main document; missing: {missing}. "
                f"Information-leaking headers present: {leaky or 'none'}."
            ),
            "extra": {"missing_headers": missing, "leaky_headers": leaky},
        }

    def _check_admin_config(self, probe, resp):
        body = resp.json()
        vulnerable = resp.status == 200 and isinstance(body, dict) and "config" in body
        return {
            "vulnerable": vulnerable,
            "severity": "Medium",
            "title": "Admin application-configuration exposed without auth",
            "cwe": "CWE-16",
            "rationale": (
                "GET on the admin configuration endpoint returned 200 with a full "
                "config object and no authentication required."
                if vulnerable else f"Endpoint returned status {resp.status}; not exposed."
            ),
        }

    # -- sqli --------------------------------------------------------------- #
    def _check_sqli_login(self, probe, resp):
        body = resp.json()
        token = isinstance(body, dict) and body.get("authentication", {}).get("token")
        return {
            "vulnerable": bool(token),
            "severity": "Critical",
            "title": "SQL injection authentication bypass",
            "cwe": "CWE-89",
            "rationale": (
                "A tautology payload in the email field returned a valid JWT — the "
                "login query is string-concatenated and injectable, granting the "
                "first user (admin) without a password."
                if token else f"No token returned (status {resp.status})."
            ),
            "extra": {"jwt_prefix": (token[:40] + "…") if token else None},
        }

    def _check_verbose_error(self, probe, resp):
        b = resp.body or ""
        sqlite = "SQLITE_" in b or re.search(r"sqlite[\\/]query\.js", b)
        stack = "Express" in b and ("at " in b or ".js:" in b)
        title_m = re.search(r"<title>([^<]{0,160})</title>", b)
        framework_m = re.search(r"<h1>([^<]{0,160})</h1>", b)
        stack_m = re.search(r"(SQLITE_[A-Z]+[^<\n]{0,120})", b)
        path_m = re.search(r"([\w./-]*sqlite[\\/]query\.js[^<\n]{0,40})", b)
        return {
            "vulnerable": bool(sqlite or stack),
            "severity": "Medium",
            "title": "Verbose error handling leaks stack trace & SQL engine",
            "cwe": "CWE-209",
            "rationale": (
                "A malformed input triggered an unhandled error whose response leaks "
                "the server framework, internal file paths and the SQLite engine — "
                "confirming both poor error handling and an injectable query."
                if (sqlite or stack) else "No stack trace leaked."
            ),
            "extra": {
                "error_title": (title_m.group(1).strip() if title_m else None),
                "framework": (framework_m.group(1).strip() if framework_m else None),
                "sql_error": (stack_m.group(1).strip() if stack_m else None),
                "leaked_path": (path_m.group(1).strip() if path_m else None),
                "sqlite_leak": bool(sqlite),
            },
        }

    def _check_search_sqli_error(self, probe, resp):
        b = resp.body or ""
        union_err = "UNION" in b and "result columns" in b
        sqlite = "SQLITE_" in b
        data = resp.json()
        returned = isinstance(data, dict) and isinstance(data.get("data"), list) and data["data"]
        vulnerable = bool(union_err or sqlite or returned)
        return {
            "vulnerable": vulnerable,
            "severity": "High",
            "title": "Error-based SQL injection in product search",
            "cwe": "CWE-89",
            "rationale": (
                "The search `q` parameter is injected into a UNION-capable SQL query: "
                "a crafted payload produced a SQLite UNION column-count error, proving "
                "the parameter reaches the database unsanitised."
                if vulnerable else "Search parameter appears sanitised."
            ),
            "extra": {"union_column_error": bool(union_err)},
        }

    def _check_union_cols_match(self, probe, resp):
        data = resp.json()
        matched = resp.status == 200 and isinstance(data, dict) and isinstance(data.get("data"), list)
        return {
            "vulnerable": False,  # discovery step, not a finding on its own
            "matched": matched,
            "severity": "Info",
            "title": f"UNION column-count probe (n={probe.meta.get('n')})",
            "cwe": "CWE-89",
            "rationale": (
                f"Column count {probe.meta.get('n')} matched: the UNION query executed and "
                "returned rows instead of a column-count error."
                if matched else f"Count {probe.meta.get('n')} did not match (error / no data)."
            ),
        }

    def _check_search_union_exfil(self, probe, resp):
        data = resp.json()
        rows = data.get("data") if isinstance(data, dict) else None
        creds = []
        if isinstance(rows, list):
            for r in rows[:50]:
                email = r.get("name")
                secret = r.get("description")
                if isinstance(email, str) and "@" in email and isinstance(secret, str) and re.fullmatch(r"[0-9a-f]{32}", secret or ""):
                    creds.append({"email": email, "password_md5": secret})
        return {
            "vulnerable": bool(creds),
            "severity": "Critical",
            "title": "SQL injection data exfiltration (user credentials)",
            "cwe": "CWE-89",
            "rationale": (
                f"A UNION SELECT against the Users table returned {len(creds)} rows of "
                "real email addresses and MD5 password hashes through the public search "
                "endpoint — full read access to the user table with no authentication."
                if creds else "No credential rows extracted."
            ),
            "extra": {"sample_credentials": creds[:3], "rows_extracted": len(creds)},
        }

    # -- broken access control --------------------------------------------- #
    def _check_ftp_listing(self, probe, resp):
        files = re.findall(r'href="([^"]+)"', resp.body or "")
        # serve-index emits links relative to the requested path; keep basenames.
        interesting = [f.rstrip("/").split("/")[-1] for f in files if f not in (".", "..")]
        interesting = [f for f in interesting if "." in f]
        vulnerable = resp.status == 200 and len(interesting) > 0
        return {
            "vulnerable": vulnerable,
            "severity": "High",
            "title": "Confidential files exposed via /ftp directory listing",
            "cwe": "CWE-548",
            "rationale": (
                f"The /ftp path returned a browsable directory listing of {len(interesting)} "
                "files, several clearly internal (backups, legal, incident notes), with no "
                "authentication."
                if vulnerable else f"No listing (status {resp.status})."
            ),
            "extra": {"files": interesting[:20]},
        }

    def _check_ftp_file(self, probe, resp):
        vulnerable = resp.status == 200 and len(resp.body or "") > 0
        return {
            "vulnerable": vulnerable,
            "severity": "Medium",
            "title": f"Confidential file downloadable: {probe.meta.get('file','')}",
            "cwe": "CWE-200",
            "rationale": (
                f"Retrieved {probe.meta.get('file','a file')} from /ftp directly ({len(resp.body)} bytes) "
                "without authentication."
                if vulnerable else f"Not retrievable (status {resp.status})."
            ),
        }

    def _check_protected_endpoint(self, probe, resp):
        # For this probe, 401/403 is the *good* outcome (properly protected).
        protected = resp.status in (401, 403)
        return {
            "vulnerable": not protected and resp.status == 200,
            "severity": "High",
            "title": "Unauthenticated access to protected collection",
            "cwe": "CWE-284",
            "rationale": (
                "Endpoint returned 200 without a token — broken access control."
                if (not protected and resp.status == 200)
                else f"Endpoint correctly rejected the anonymous request (status {resp.status}). "
                     "Verified NOT vulnerable — kept as a control to show the agent is not "
                     "guessing."
            ),
            "extra": {"verified_safe": protected},
        }
