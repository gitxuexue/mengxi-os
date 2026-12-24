"""Engineering gate profiles; default behavior is always the complete suite."""
from __future__ import annotations
import os

# These are explicitly repeated viewport matrices, not independent feature tests.
_MATRIX = {
    "test_compact_timeline_browser.py": "test_dual_track_timeline",
    "test_ink_atlas_browser.py": "test_ink_atlas_browser",
    "test_panorama_navigation_browser.py": "test_panorama_contents_ribbon",
    "test_song_galleries_browser.py": "test_new_song_galleries",
}
_DESKTOP = {
    "test_panorama_navigation_browser.py": 1460,
    "test_song_galleries_browser.py": 1460,
}
_LAB_SENTINELS = {"printing", "layers", "waterlock", "weiqi", "junliang", "twelve_qi_cal", "water_clock"}


def core_case(filename: str, function: str, params: dict) -> bool:
    # Everything not explicitly identified as repeated stress coverage remains
    # in core, including new tests and all editorial/data-negative contracts.
    if _MATRIX.get(filename) == function and "width" in params:
        return params["width"] in (320 if filename != "test_song_galleries_browser.py" else 390,
                                   _DESKTOP.get(filename, 1280))
    if filename == "test_graph_timeline_browser.py" and function == "test_graph_labels_fixed_across_wide_font_fallbacks":
        # Keep a deliberately broad fallback in both languages, rather than
        # replacing the cross-platform regression with a default font.
        return "DejaVu Sans Mono" in params.get("family", "")
    if filename == "test_catalog.py" and function == "test_lab_bounds_and_parity":
        # Superseded in core by the batched all-28 default/min/max test.
        return False
    if filename == "test_labs_28_parity.py" and function in {
        "test_python_js_default_extrema_edges_and_seeded_parity",
        "test_invalid_params_both_runtimes",
    }:
        return params.get("lab", {}).get("id") in _LAB_SENTINELS
    if filename == "test_mcp_v4.py" and function == "test_all_21_mcp_tools_and_seven_resource_definitions":
        # Keep real stdio discovery and representative calls in test_catalog.
        return False
    return True


def widths(full: tuple[int, ...], core: tuple[int, ...]) -> tuple[int, ...]:
    """Retain both mobile and desktop; direct/manual tests default to deep."""
    assert set(core) <= set(full) and min(core) < 500 and max(core) >= 1024
    return core if os.environ.get("MENGXI_TEST_PROFILE") == "core" else full
