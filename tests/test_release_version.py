"""Release metadata changes must never alter transitive dependency pins."""
from pathlib import Path
import importlib.util
import json
import shutil

ROOT = Path(__file__).resolve().parents[1]

def test_release_bump_preserves_all_dependency_pins(tmp_path):
    spec = importlib.util.spec_from_file_location("bump_release", ROOT/"scripts/bump_release.py")
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    names = ("pyproject.toml","src/mengxi/__init__.py","web/package.json","web/package-lock.json","server.json")
    for name in names:
        path = tmp_path/name
        path.parent.mkdir(parents=True,exist_ok=True)
        shutil.copyfile(ROOT/name,path)
    lock_path=tmp_path/"web/package-lock.json"
    old=json.loads(lock_path.read_text())
    current = old["version"]
    # Reproduce the version-number collision that caused the CI failure.
    old["packages"]["node_modules/fake-same-version"]={
        "version":current,"resolved":f"https://example.invalid/fake-{current}.tgz",
        "integrity":"fake", "dependencies":{"same-version":f"^{current}"},
    }
    lock_path.write_text(json.dumps(old))
    module.bump(tmp_path,"9.8.7")
    new=json.loads(lock_path.read_text())
    old["version"]=old["packages"][""]["version"]="9.8.7"
    assert new==old
    assert json.loads((tmp_path/"web/package.json").read_text())["version"]=="9.8.7"
    assert json.loads((tmp_path/"server.json").read_text())["version"]=="9.8.7"
