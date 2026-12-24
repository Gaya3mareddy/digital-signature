"""Gradients and patterns for signatures (24 Dec 2026): served as pictures, with a plain colour underneath."""
from app import designer


def test_every_ornament_is_a_png(client):
    for kind in ("gradient", "vgradient", "diagonal", "stripes", "dots", "grid", "chevrons", "waves",
                 "circuit", "corner", "arcs", "hex", "bar"):
        r = client.get(f"/ornaments/{kind}/0b5cab/4f46e5/120x40.png")
        assert r.status_code == 200 and r.content[:8] == b"\x89PNG\r\n\x1a\n", kind


def test_bad_ornament_requests_are_refused(client):
    assert client.get("/ornaments/spiral/0b5cab/4f46e5/120x40.png").status_code == 404
    assert client.get("/ornaments/dots/zzzzzz/4f46e5/120x40.png").status_code == 404
    assert client.get("/ornaments/dots/0b5cab/4f46e5/5000x40.png").status_code == 404


def test_gradient_rows_keep_a_plain_colour_for_classic_outlook():
    d = {"settings": {"rows": [{"id": "r1", "background": "#0b5cab", "gradient": "#4f46e5", "columns": [{}, {}]}]},
         "blocks": [{"type": "name", "row": "r1", "col": 0, "props": {}}, {"type": "title", "row": "r1", "col": 1, "props": {}}]}
    html = designer.compile_design(d)
    assert 'bgcolor="#0b5cab"' in html and "background-color:#0b5cab" in html
    assert "/ornaments/diagonal/0b5cab/4f46e5/" in html


def test_unknown_patterns_are_ignored():
    d = {"settings": {"rows": [{"id": "r1", "background": "#0b5cab", "pattern": "javascript:x", "columns": [{}, {}]}]},
         "blocks": [{"type": "name", "row": "r1", "col": 0, "props": {}}, {"type": "title", "row": "r1", "col": 1, "props": {}}]}
    html = designer.compile_design(d)
    assert "/ornaments/" not in html and 'bgcolor="#0b5cab"' in html


def test_every_studio_design_compiles_with_the_brand_colour():
    studio = [k for k, _n, group, _d in designer.PREMIUM if group in (
        "Executive", "Minimal Premium", "Dark Corporate", "Modern Technology", "Split Panel", "Geometric",
        "Gradient Accent", "Digital Identity", "Client-Specific", "Colour Collection", "White Collection")]
    assert len(studio) >= 40
    for k in studio:
        html = designer.compile_design(designer.premium(k, {"primary_color": "#0b5cab"}))
        assert "{{name}}" in html, k


def test_freeform_shape_keeps_gradient_and_pattern():
    """A coloured design opened in the canvas keeps its gradient and pattern in the email (24 Dec 2026)."""
    from app import freeform
    design = {"mode": "freeform", "settings": {"width": 560, "font": "Arial", "font_size": 13, "text_color": "#11263f",
                                               "accent": "#0b5cab", "muted": "#6b7785", "background": "", "grid": 8},
              "nodes": [
                  {"id": "bg", "type": "shape", "x": 0, "y": 0, "w": 560, "h": 120, "rot": 0, "z": 0,
                   "props": {"shape": "rect", "background": "#0b5cab", "gradient": "#5b3fc0", "radius": 12}},
                  {"id": "p", "type": "shape", "x": 0, "y": 140, "w": 200, "h": 80, "rot": 0, "z": 1,
                   "props": {"shape": "rect", "background": "#0f2a4a", "pattern": "hex", "pattern_color": "#ffffff"}},
                  {"id": "n", "type": "name", "x": 20, "y": 20, "w": 300, "h": 30, "rot": 0, "z": 2, "props": {}},
              ]}
    html = freeform.compile_design(design)
    assert 'bgcolor="#0b5cab"' in html and "/ornaments/diagonal/0b5cab/5b3fc0/" in html
    assert 'bgcolor="#0f2a4a"' in html and "/ornaments/hex/0f2a4a/ffffff/" in html
