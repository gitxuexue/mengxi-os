"""Fail closed unless the exact main SHA has a successful deployment workflow."""
from __future__ import annotations
import argparse
import json
import re
import subprocess


def verified_main(repo: str, sha: str, runs: list[dict]) -> bool:
    if not re.fullmatch(r"[0-9a-f]{40,64}", sha) or not sha.strip("0"):
        return False
    return any(
        run.get("head_sha") == sha
        and run.get("head_branch") == "main"
        and run.get("event") == "push"
        and run.get("status") == "completed"
        and run.get("conclusion") == "success"
        and run.get("head_repository", {}).get("full_name") == repo
        and run.get("path") == ".github/workflows/ci-pages.yml"
        for run in runs
    )


def check(repo: str, sha: str) -> bool:
    try:
        result = subprocess.run(
            ["gh", "api", "-X", "GET", f"repos/{repo}/actions/workflows/ci-pages.yml/runs",
             "-f", f"head_sha={sha}", "-f", "branch=main", "-f", "event=push", "-f", "status=success"],
            check=True, capture_output=True, text=True, timeout=30,
        )
        runs = json.loads(result.stdout)["workflow_runs"]
        return isinstance(runs, list) and verified_main(repo, sha, runs)
    except (OSError, subprocess.SubprocessError, TypeError, ValueError, KeyError, AttributeError):
        return False


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("repo")
    parser.add_argument("sha")
    args = parser.parse_args()
    raise SystemExit(0 if check(args.repo, args.sha) else 1)
