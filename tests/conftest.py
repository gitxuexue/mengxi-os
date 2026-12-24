"""Explicit opt-in core selection; unclassified tests always remain in core."""
import os
from ci_profiles import core_case


def pytest_addoption(parser):
    parser.addoption("--core", action="store_true", help="fast engineering gate; default runs all regression tests")


def pytest_configure(config):
    if config.getoption("--core"):
        os.environ["MENGXI_TEST_PROFILE"] = "core"
    else:
        os.environ.pop("MENGXI_TEST_PROFILE", None)


def pytest_collection_modifyitems(config, items):
    if not config.getoption("--core"):
        return
    selected, deferred = [], []
    for item in items:
        params = getattr(getattr(item, "callspec", None), "params", {})
        original = getattr(item, "originalname", None) or item.name
        (selected if core_case(item.path.name, original, params) else deferred).append(item)
    config.hook.pytest_deselected(items=deferred)
    items[:] = selected
