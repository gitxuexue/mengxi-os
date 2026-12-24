"""Set only project-owned release metadata, never dependency versions."""
from pathlib import Path
import argparse
import json
import re
import tomllib

ROOT = Path(__file__).resolve().parents[1]

def read_json(path):
    return json.loads(path.read_text())

def write_json(path, data):
    path.write_text(json.dumps(data, ensure_ascii=False, indent=2) + "\n")

def bump(root, version):
    if not re.fullmatch(r"\d+\.\d+\.\d+(?:[-+][\w.-]+)?", version):
        raise ValueError("Expected a semantic release version")
    project = root / "pyproject.toml"
    project_text = project.read_text()
    previous = tomllib.loads(project_text)["project"]["version"]
    init = root / "src/mengxi/__init__.py"
    manifest = root / "web/package.json"
    lock = root / "web/package-lock.json"
    mcp = root / "server.json"
    package, locked, server = map(read_json, (manifest, lock, mcp))
    assert package["version"] == locked["version"] == locked["packages"][""]["version"] == server["version"] == previous
    project_new, n = re.subn(r'(?m)^version = "'+re.escape(previous)+r'"$', f'version = "{version}"', project_text)
    assert n==1
    init_new, n = re.subn(r'(?m)^__version__ = "'+re.escape(previous)+r'"$', f'__version__ = "{version}"', init.read_text())
    assert n==1
    package["version"] = locked["version"] = locked["packages"][""]["version"] = server["version"] = version
    # Update only versioned project URLs, not arbitrary JSON text.
    server["websiteUrl"] = server["websiteUrl"].replace(f"/v{previous}#", f"/v{version}#")
    key = "io.modelcontextprotocol.registry/publisher-provided"
    server["_meta"][key]["installation"] = server["_meta"][key]["installation"].replace(f"/v{previous}", f"/v{version}")
    assert f"/v{version}#" in server["websiteUrl"]
    assert server["_meta"][key]["installation"].endswith(f"/v{version}")
    # The README quick-start points to a GitHub release wheel until PyPI
    # distribution is configured. Rotate only the exact project-owned URLs.
    old_wheel = f"/releases/download/v{previous}/mengxi_os-{previous}-py3-none-any.whl"
    new_wheel = f"/releases/download/v{version}/mengxi_os-{version}-py3-none-any.whl"
    for name in ("README.md", "README_ZH.md"):
        readme = root / name
        if readme.exists():
            body = readme.read_text(encoding="utf-8")
            assert body.count(old_wheel) == 2, f"Expected two MCP installation links in {name}"
            readme.write_text(body.replace(old_wheel, new_wheel), encoding="utf-8")
    project.write_text(project_new)
    init.write_text(init_new)
    for path, data in ((manifest, package), (lock, locked), (mcp, server)):
        write_json(path, data)
    print(f"Project {previous} -> {version}; dependency pins remain unchanged.")

if __name__ == "__main__":
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument("version")
    bump(ROOT, parser.parse_args().version)
