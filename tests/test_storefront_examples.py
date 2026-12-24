"""The public README promises small, reproducible experiments; keep them true."""
import json
from pathlib import Path
import subprocess
import sys

ROOT = Path(__file__).resolve().parents[1]


def run(*args):
    return json.loads(subprocess.check_output([sys.executable, '-m', 'mengxi.cli', *args]))


def test_readme_examples_and_installation_anchor():
    # Both README examples run against the actual public CLI, rather than a
    # reimplementation of the arithmetic in the test.
    for language, filename in [('en', 'README.md'), ('zh', 'README_ZH.md')]:
        text = (ROOT / filename).read_text(encoding='utf-8')
        assert f'mengxi twelve-qi 2026-12-24 --language {language}' in text
        assert 'mengxi lab weiqi --params \'{"size":19}\'' in text
        assert 'mengxi lab printing --params \'{"setup":40,"copies":100,"print":0.5}\'' in text
        assert 'qi:2026-11-20' in text
        assert '173' in text
        assert '0.9' in text
        assert run('twelve-qi', '2026-12-24', '--language', language)['modelDate'] == 'qi:2026-11-20'
    result = run('lab', 'weiqi', '--params', '{"size":19}')['result']
    assert result['digits'] == len(str(3**361)) == 173
    result = run('lab', 'printing', '--params', '{"setup":40,"copies":100,"print":0.5}')['result']
    assert result == {'total': 90, 'per': 0.9}

    # Official MCP registry manual installation links to this stable section.
    assert '## CLI, SDK and MCP' in (ROOT / 'README.md').read_text(encoding='utf-8')
    assert json.loads((ROOT / 'server.json').read_text())['websiteUrl'].endswith('#cli-sdk-and-mcp')
