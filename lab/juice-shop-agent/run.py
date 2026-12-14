#!/usr/bin/env python3
"""Entrypoint for the Juice Shop pentest agent.

Usage:
    python run.py                      # heuristic planner against localhost:3000
    JUICE_SHOP_TARGET=http://localhost:3000 python run.py
    AGENT_PLANNER=llm ANTHROPIC_API_KEY=sk-ant-... python run.py

Only runs against the local allow-list in agent/config.py. Educational use only.
"""

from agent.config import Config
from agent.loop import run

if __name__ == "__main__":
    run(Config())
