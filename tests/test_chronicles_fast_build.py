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
    ["data/chronicles/06-person.md","docs/chronicles/index.html",
     "docs/chronicles/person/index.html","docs/chronicles/en/index.html","docs/chronicles/en/person/index.html","docs/rss-en.xml","docs/404.html",
     "docs/robots.txt","docs/sitemap.xml","src/mengxi/chronicles-referrals.json",
     "docs/data/chronicles-index-v2-p2.json","docs/data/chronicles-index-v2-p10.json"],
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
    ["docs/chronicles/person/index.html","src/mengxi/chronicles-referrals.json"],
    ["data/chronicles/06-person.md","docs/chronicles/person/script.js"],
    ["data/chronicles/06-person.md","docs/chronicles/person/nested/index.html"],
    ["data/chronicles/06-person.md","docs/chronicles/en/person/nested/index.html"],
    ["data/chronicles/06-person.md","docs/data/chronicles-index-v2-p01.json"],
    ["data/chronicles/06-person.md","docs/assets/chronicles-og/new.jpg"],
    ["data/chronicles/06-person.md","docs/data/catalog-meta.json"],
    ["data/chronicles/06-person.md","data/generated/journey-questions.json"],
    ["data/chronicles/06-person.md","src/mengxi/chronicles.py"],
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


def test_manuscript_symlink_or_executable_cannot_take_fast_route(tmp_path):
    import os
    import subprocess

    def git(*args):
        return subprocess.run(["git",*args],cwd=tmp_path,check=True,capture_output=True,text=True).stdout.strip()
    git("init","-b","main")
    git("config","user.name","Chronicles gate test")
    git("config","user.email","test@example.invalid")
    git("config","core.filemode","true")
    (tmp_path/"README.md").write_text("base")
    git("add","README.md")
    git("commit","-m","base")
    base=git("rev-parse","HEAD")
    manuscript=tmp_path/"data/chronicles/06-person.md"
    manuscript.parent.mkdir(parents=True)
    manuscript.write_text("# Portrait")
    manuscript.chmod(0o755)
    git("add",str(manuscript))
    git("commit","-m","executable manuscript")
    executable=git("rev-parse","HEAD")
    # Windows may not support recording executable bits in its filesystem.
    if os.name!="nt":
        assert mod.classify("push","refs/heads/main",base,executable,tmp_path)=="full"
    manuscript.unlink()
    try:
        manuscript.symlink_to(tmp_path/"README.md")
    except OSError:
        pytest.skip("symlink creation unavailable")
    git("add",str(manuscript))
    git("commit","-m","symlink manuscript")
    symlink=git("rev-parse","HEAD")
    assert mod.classify("push","refs/heads/main",base,symlink,tmp_path)=="full"


def test_reproducible_output_checks_offline_paths_and_ignored_pages_files(tmp_path):
    import subprocess
    import sys

    checker=ROOT/"scripts/check_reproducible.py"
    def git(*args):
        return subprocess.run(["git",*args],cwd=tmp_path,check=True,capture_output=True,text=True).stdout.strip()
    def check():
        return subprocess.run([sys.executable,str(checker),"--root",str(tmp_path)],capture_output=True,text=True)
    git("init","-b","main")
    git("config","user.name","Chronicles gate test")
    git("config","user.email","test@example.invalid")
    (tmp_path/".gitignore").write_text("artifacts/\n")
    bank=tmp_path/"data/generated/journey-questions.json"
    bank.parent.mkdir(parents=True)
    bank.write_text("old bank")
    git("add",".")
    git("commit","-m","base")
    generated=tmp_path/"docs/chronicles/person/index.html"
    generated.parent.mkdir(parents=True)
    generated.write_text("new landing")
    assert check().returncode==0
    bank.write_text("bad regenerated bank")
    result=check()
    assert result.returncode!=0 and "data/generated/journey-questions.json" in result.stderr
    bank.write_text("old bank")
    stray=tmp_path/"docs/artifacts/ignored.txt"
    stray.parent.mkdir(parents=True)
    stray.write_text("not intended for Pages")
    result=check()
    assert result.returncode!=0 and "docs/artifacts/ignored.txt" in result.stderr
