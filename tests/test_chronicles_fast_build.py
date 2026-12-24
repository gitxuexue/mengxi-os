"""Publication-only CI must never skip engineering changes."""
from pathlib import Path
from importlib.util import spec_from_file_location, module_from_spec
import pytest

ROOT=Path(__file__).resolve().parents[1]
spec=spec_from_file_location("classifier",ROOT/"scripts/classify_changes.py")
mod=module_from_spec(spec);spec.loader.exec_module(mod)

@pytest.mark.parametrize("paths",[
    ["data/chronicles/06-person.md","data/chronicles/06-person.en.md"],
    ["data/chronicles/06-person.md"],
    ["data/chronicles/11-another-person.md","docs/data/chronicles-index.json","docs/data/chronicles/another-person.json","docs/rss.xml"],
])
def test_fast_only_authored_markdown(paths):
    assert mod.mode_for_paths(paths)=="chronicles"

@pytest.mark.parametrize("paths",[
    [],["docs/rss.xml"],["README.md"],
    ["data/chronicles/06-person.md","web/src/journey/journey.js"],
    ["data/chronicles/06-person.md","scripts/build_chronicles.py"],
    ["data/chronicles/06-person.md","data/readings/MX001.md"],
    ["data/chronicles/06-person.md","docs/chronicles.js"],
    ["data/chronicles/06-person.md","docs/assets/illustrations/new.webp"],
    ["data/chronicles/06-person.md","data/chronicles/RIGHTS.md"],
    ["data/chronicles/06-person.md",".github/workflows/ci-pages.yml"],
    ["data/chronicles/06-person.md","data/chronicles/../original.json"],
])
def test_everything_else_is_full(paths):
    assert mod.mode_for_paths(paths)=="full"

def test_tags_and_uncertain_comparison_full():
    assert mod.classify("push","refs/tags/v5.2.0","1"*40,"2"*40)=="full"
    assert mod.classify("push","refs/heads/main","0"*40,"2"*40)=="full"
    assert mod.classify("push","refs/heads/main","1"*40,"2"*40)=="full"

def test_actual_git_comparison_without_full_history(tmp_path):
    import subprocess
    def git(*args):
        return subprocess.run(["git",*args],cwd=tmp_path,check=True,capture_output=True,text=True).stdout.strip()
    git("init","-b","main")
    git("config","user.name","Chronicles gate test")
    git("config","user.email","test@example.invalid")
    (tmp_path/"README.md").write_text("base")
    git("add","README.md");git("commit","-m","base")
    base=git("rev-parse","HEAD")
    p=tmp_path/"data/chronicles/06-person.md";p.parent.mkdir(parents=True);p.write_text("# Portrait")
    git("add",str(p));git("commit","-m","new manuscript")
    authored=git("rev-parse","HEAD")
    assert mod.classify("push","refs/heads/main",base,authored,tmp_path)=="chronicles"
    (tmp_path/"README.md").write_text("engineering update")
    git("add","README.md");git("commit","-m","other change")
    changed=git("rev-parse","HEAD")
    assert mod.classify("push","refs/heads/main",base,changed,tmp_path)=="full"
