"""Configuration and target scoping.

The single most important safety control in this project lives here: the agent
will only ever send traffic to an explicitly allow-listed local target. Any probe
whose URL resolves to a host outside the allow-list is refused before a socket is
opened. This is what keeps an "autonomous attacker" safe to run.
"""

from __future__ import annotations

import os
from dataclasses import dataclass, field
from urllib.parse import urlparse

# Hosts the agent is permitted to touch. Local only, by design.
ALLOWED_HOSTS = {"localhost", "127.0.0.1", "::1"}


@dataclass
class Config:
    target: str = os.environ.get("JUICE_SHOP_TARGET", "http://localhost:3000")
    max_steps: int = int(os.environ.get("AGENT_MAX_STEPS", "40"))
    request_timeout: int = int(os.environ.get("AGENT_HTTP_TIMEOUT", "15"))
    # Politeness delay between requests (seconds). Keeps a single local instance happy.
    delay_s: float = float(os.environ.get("AGENT_DELAY_S", "0.15"))
    # "heuristic" (default, no API key needed) or "llm".
    planner: str = os.environ.get("AGENT_PLANNER", "heuristic")
    run_dir: str = os.environ.get("AGENT_RUN_DIR", "runs")
    # Max characters of a response body kept as evidence (truncated for logs).
    evidence_cap: int = 1200
    allowed_hosts: set = field(default_factory=lambda: set(ALLOWED_HOSTS))

    def assert_in_scope(self, url: str) -> None:
        host = (urlparse(url).hostname or "").lower()
        if host not in self.allowed_hosts:
            raise ScopeError(
                f"Refusing out-of-scope request to {host!r}. "
                f"Allowed hosts: {sorted(self.allowed_hosts)}"
            )


class ScopeError(RuntimeError):
    """Raised when a probe would leave the local allow-list."""
