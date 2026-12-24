from ci_profiles import core_case, widths


def test_unknown_and_independent_features_default_to_core():
    assert core_case("test_new.py", "test_new", {"width": 768})
    assert core_case("test_ink_atlas_browser.py", "test_every_directory_selection_does_not_reproject", {"lang": "en"})
    assert core_case("test_song_context_return_browser.py", "test_gallery_context_return_and_direct_history", {"width": 390})
    assert core_case("test_catalog.py", "test_full_corpus", {})
    assert core_case("test_catalog.py", "test_mcp_actual_stdio", {})
    assert core_case("test_labs_28_parity.py", "test_all_lab_boundary_contracts_batched", {})
    assert core_case("test_graph_timeline_browser.py", "test_edge_relationship_tooltip", {"touch": True, "lang": "en"})


def test_only_documented_repeats_are_deferred():
    for lang in ("zh", "en"):
        for w in (320, 1280):
            assert core_case("test_compact_timeline_browser.py", "test_dual_track_timeline", {"width": w, "lang": lang})
        assert not core_case("test_compact_timeline_browser.py", "test_dual_track_timeline", {"width": 768, "lang": lang})
    assert core_case("test_labs_28_parity.py", "test_invalid_params_both_runtimes", {"lab": {"id": "weiqi"}})
    assert not core_case("test_labs_28_parity.py", "test_invalid_params_both_runtimes", {"lab": {"id": "lever"}})


def test_width_profile_preserves_default_deep(monkeypatch):
    full=(320,390,768,1280,1920)
    monkeypatch.delenv("MENGXI_TEST_PROFILE", raising=False)
    assert widths(full,(390,1280)) == full
    monkeypatch.setenv("MENGXI_TEST_PROFILE","core")
    assert widths(full,(390,1280)) == (390,1280)
