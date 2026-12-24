"""The look without a model (hard rule 4): see ``engine/look_fallback``."""

from __future__ import annotations

from mde_compass.calls.propose_look.schema import (
    LayoutOut,
    LookInput,
    LookOutput,
    PaletteOut,
    SketchItemOut,
    SketchOut,
    StyleOut,
)
from mde_compass.engine import look_fallback as lf


def wire_fallback(inp: LookInput) -> LookOutput:
    words = "\n".join([inp.project, *inp.features])
    title = inp.project.split("\n")[0] if inp.project else ""
    sketch = lf.sketch(title, inp.features, inp.language)
    line = inp.shown[-1] if inp.shown else ""
    return LookOutput(
        sketch=SketchOut(
            title=sketch.title,
            items=[SketchItemOut(title=i.title, line="", badge="") for i in sketch.items],
            main_action=sketch.main_action,
            places=sketch.places,
        ),
        styles=[
            StyleOut(name=n, line=text, **look.model_dump())
            for n, text, look in lf.styles(inp.language)
        ],
        # another seed for "show me others": the last palette shown is part of the words
        palettes=[
            PaletteOut(line="", **p.model_dump()) for p in lf.palettes(words + line, inp.language)
        ],
        layouts=[
            LayoutOut(layout=name, label=label, line=text)
            for name, label, text in lf.layouts(inp.language)
        ],
        recommended_style=0,
        style_reason="",
        recommended_palette=0,
        palette_reason="",
        recommended_layout=0,
        layout_reason="",
    )
