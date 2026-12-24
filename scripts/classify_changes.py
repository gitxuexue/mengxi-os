"""Fail-closed classifier: only publication-source changes may skip full CI."""
from __future__ import annotations

import argparse
import re
import subprocess
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
SOURCE = re.compile(r"data/chronicles/[0-9]{2,}-[a-z0-9]+(?:-[a-z0-9]+)*(?:\.en)?\.md\Z")
MIRROR = re.compile(r"docs/data/chronicles/[a-z0-9]+(?:-[a-z0-9]+)*\.json\Z")
EXACT_MIRRORS = {
    "docs/data/chronicles-index.json",
    "docs/data/chronicles-by-figure.json",
    "docs/rss.xml",
}
COMMIT = re.compile(r"[0-9a-f]{40,64}\Z")


def mode_for_paths(paths: list[str]) -> str:
    """Generated-only changes and everything outside author files use full CI."""
    if not paths or not any(SOURCE.fullmatch(p) for p in paths):
        return "full"
    if all(SOURCE.fullmatch(p) or MIRROR.fullmatch(p) or p in EXACT_MIRRORS for p in paths):
        return "chronicles"
    return "full"


def classify(event: str, ref: str, base: str, head: str, root: Path = ROOT) -> str:
    # Tags, initial pushes, unknown events/refs, unavailable comparison and
    # malformed metadata require the entire engineering gate.
    if event not in {"push", "pull_request"} or ref.startswith("refs/tags/"):
        return "full"
    if event == "push" and ref != "refs/heads/main":
        return "full"
    if not all(COMMIT.fullmatch(v or "") and any(c != "0" for c in v) for v in (base, head)):
        return "full"
    try:
        out = subprocess.run(
            ["git", "diff", "--name-only", "-z", "--no-renames", base, head, "--"],
            cwd=root, check=True, capture_output=True, timeout=30,
        ).stdout
        paths = [p.decode("utf-8") for p in out.split(b"\0") if p]
    except (OSError, subprocess.SubprocessError, UnicodeError):
        return "full"
    return mode_for_paths(paths)


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    for field in ("event", "ref", "base", "head"):
        parser.add_argument("--" + field, required=True)
    parser.add_argument("--root", type=Path, default=Path.cwd())
    args = parser.parse_args()
    print(classify(args.event, args.ref, args.base, args.head, args.root))
