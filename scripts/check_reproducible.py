"""Reject unexpected generator output before packaging a verified static site."""
from __future__ import annotations

import argparse
import subprocess
from pathlib import Path

from classify_changes import is_mirror


ROOT = Path(__file__).resolve().parents[1]


def changed_files(root: Path) -> set[str]:
    def git_paths(*args: str) -> set[str]:
        raw = subprocess.run(
            ["git", *args], cwd=root, check=True, capture_output=True, timeout=30
        ).stdout
        return {name.decode("utf-8") for name in raw.split(b"\0") if name}

    return (
        git_paths("diff", "--name-only", "-z", "--no-renames", "HEAD", "--")
        | git_paths("ls-files", "--others", "--exclude-standard", "-z")
        # Even ignored files under the published root would be uploaded by
        # Pages, so do not let .gitignore hide a stray asset.
        | git_paths("ls-files", "--others", "-z", "--", "docs", "data/generated")
    )


def unexpected_outputs(root: Path) -> list[str]:
    """The editorial compiler already checks its mirrors byte-for-byte.

    This complementary check applies to everything else, including the
    browser shards, the offline catalog and question bank, and source mirrors.
    """
    unexpected = {name for name in changed_files(root) if not is_mirror(name)}
    docs = root / "docs"
    if docs.is_symlink():
        unexpected.add("docs (symbolic link)")
    else:
        for path in docs.rglob("*"):
            if path.is_symlink():
                unexpected.add(f"{path.relative_to(root)} (symbolic link)")
    # Any mirrors that are symbolic links are also disallowed. The build
    # output must be wholly self-contained when archived.
    referral = root / "src/mengxi/chronicles-referrals.json"
    if referral.is_symlink():
        unexpected.add("src/mengxi/chronicles-referrals.json (symbolic link)")
    return sorted(unexpected)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--root", type=Path, default=ROOT)
    args = parser.parse_args()
    try:
        unexpected = unexpected_outputs(args.root)
    except (OSError, subprocess.SubprocessError, UnicodeError) as error:
        parser.error(f"unable to verify reproducible output: {error}")
    if unexpected:
        parser.error("unexpected non-editorial output:\n" + "\n".join(unexpected))
