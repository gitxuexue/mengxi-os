"""Fail-closed classifier: only publication-source changes may skip full CI."""
from __future__ import annotations

import argparse
import re
import subprocess
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
SOURCE = re.compile(r"data/chronicles/[0-9]{2,}-[a-z0-9]+(?:-[a-z0-9]+)*(?:\.en)?\.md\Z")
MIRROR = re.compile(r"docs/data/chronicles/[a-z0-9]+(?:-[a-z0-9]+)*\.json\Z")
LANDING = re.compile(r"docs/chronicles/(?:en/)?[a-z0-9]+(?:-[a-z0-9]+)*/index\.html\Z")
INDEX_CONTINUATION = re.compile(r"docs/data/chronicles-index-v2-p(?:[2-9]|[1-9][0-9]+)\.json\Z")
EXACT_MIRRORS = {
    "docs/data/chronicles-index.json",
    "docs/data/chronicles-by-figure.json",
    "docs/rss.xml",
    "docs/rss-en.xml",
    "docs/robots.txt",
    "docs/sitemap.xml",
    "docs/404.html",
    "docs/chronicles/index.html",
    "docs/chronicles/en/index.html",
    "src/mengxi/chronicles-referrals.json",
}
COMMIT = re.compile(r"[0-9a-f]{40,64}\Z")


def is_mirror(path: str) -> bool:
    """Only deterministic, compiler-owned editorial outputs qualify."""
    return path in EXACT_MIRRORS or bool(
        MIRROR.fullmatch(path) or LANDING.fullmatch(path) or INDEX_CONTINUATION.fullmatch(path)
    )


def mode_for_paths(paths: list[str]) -> str:
    """Generated-only changes and everything outside author files use full CI."""
    if not paths or not any(SOURCE.fullmatch(p) for p in paths):
        return "full"
    if all(SOURCE.fullmatch(p) or is_mirror(p) for p in paths):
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
            ["git", "diff", "--raw", "-z", "--no-renames", "--no-ext-diff", base, head, "--"],
            cwd=root, check=True, capture_output=True, timeout=30,
        ).stdout
        # The textual path alone is not sufficient: a symlink or submodule
        # named like a manuscript could otherwise be interpreted by the
        # trusted compiler as a file outside the checkout. Only ordinary,
        # non-executable blobs (or their deletion/addition) qualify.
        pairs = out.rstrip(b"\0").split(b"\0") if out else []
        if len(pairs) % 2:
            return "full"
        paths = []
        for raw, path in zip(pairs[::2], pairs[1::2]):
            fields = raw.decode("ascii").split()
            if (len(fields) != 5 or fields[0] not in {":000000", ":100644"}
                    or fields[1] not in {"000000", "100644"}
                    or fields[4] not in {"A", "M", "D"}):
                return "full"
            paths.append(path.decode("utf-8"))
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
