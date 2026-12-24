"""Fast/daily publication cannot treat a failed, unrelated or unverified SHA as safe."""
import importlib.util
import json
from pathlib import Path
from types import SimpleNamespace
import subprocess
import pytest

spec=importlib.util.spec_from_file_location("verified_main",Path(__file__).resolve().parents[1]/"scripts/check_verified_main.py")
v=importlib.util.module_from_spec(spec)
spec.loader.exec_module(v)
REPO="gitxuexue/mengxi-os"
SHA="a"*40
GOOD={"head_sha":SHA,"head_branch":"main","event":"push","status":"completed","conclusion":"success","head_repository":{"full_name":REPO},"path":".github/workflows/ci-pages.yml"}


@pytest.mark.parametrize("field,value",[
 ("head_sha","b"*40),("head_branch","topic"),("event","pull_request"),("status","in_progress"),
 ("conclusion","failure"),("conclusion","cancelled"),("head_repository",{"full_name":"other/repo"}),
 ("path",".github/workflows/daily-badges.yml"),
])
def test_only_exact_verified_main_matches(field,value):
    assert v.verified_main(REPO,SHA,[GOOD])
    assert not v.verified_main(REPO,SHA,[{**GOOD,field:value}])


def test_api_failure_or_missing_base_fails_closed(monkeypatch):
    for body in ({}, {"workflow_runs":[]}, {"workflow_runs":"invalid"}, {"workflow_runs":[None]}):
        monkeypatch.setattr(v.subprocess,"run",lambda *a,**k:SimpleNamespace(stdout=json.dumps(body)))
        assert not v.check(REPO,SHA)
    def failed(*a,**k):
        raise subprocess.CalledProcessError(1,a[0])
    monkeypatch.setattr(v.subprocess,"run",failed)
    assert not v.check(REPO,SHA)
