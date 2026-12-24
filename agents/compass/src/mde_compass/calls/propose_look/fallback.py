"""The floor of ``cmp.propose_look`` (hard rule 4): checked palettes and styles from ``catalog/look.yaml`` and a sketch
made only of the person's own feature names. It invents nothing about their business. The order of the palettes depends on
the idea, so that two ideas do not get the same four."""

from __future__ import annotations

import hashlib

from mde_compass.calls.propose_look.schema import (
    LookInput,
    LookOutput,
    LookQuestion,
    MainScreenRow,
    PaletteRow,
    SketchOut,
    StyleRow,
)
from mde_compass.catalog.loader import load_catalog
from mde_compass.catalog.look import FloorPalette, look_data


def feature_names(features: list[str]) -> list[str]:
    """``FTR-001/first: Name`` -> ``Name``."""
    names = (f.split(": ", 1)[-1].strip() for f in features)
    return [n for n in names if n]


def rotated_palettes(idea: str) -> list[FloorPalette]:
    palettes = look_data().palettes
    start = int(hashlib.sha256(idea.encode("utf-8")).hexdigest(), 16) % len(palettes)
    return [*palettes[start:], *palettes[:start]]


def floor_sketch(inp: LookInput) -> SketchOut:
    t = load_catalog().t
    lang = inp.language
    items = [n[:40] for n in feature_names(inp.features)[:4]]
    items += [t(f"look.sketch.item{i}", lang) for i in range(len(items) + 1, 4)]
    return SketchOut(
        title=t("look.sketch.title", lang),
        items=items,
        details=[],
        action=t("look.sketch.action", lang),
        places=[t(f"look.sketch.place{i}", lang) for i in (1, 2, 3)],
    )


def floor_styles(language: str) -> list[StyleRow]:
    t = load_catalog().t
    return [
        StyleRow(
            name=t(f"look.style.{s.id}.name", language),
            sentence=t(f"look.style.{s.id}.sentence", language),
            round=s.round,
            density=s.density,
            dark=s.dark,
            recommended=i == 0,
        )
        for i, s in enumerate(look_data().styles)
    ]


def palette_row(palette: FloorPalette, language: str) -> PaletteRow:
    t = load_catalog().t
    name = t(f"look.palette.{palette.id}.name", language)
    sentence = t(f"look.palette.{palette.id}.sentence", language)
    return PaletteRow.model_validate({"name": name, "sentence": sentence, **palette.roles})


def floor_main_screens(language: str) -> list[MainScreenRow]:
    t = load_catalog().t
    return [
        MainScreenRow(
            name=t(f"look.layout.{key}.name", language),
            sentence=t(f"look.layout.{key}.sentence", language),
            layout=key,
            recommended=i == 0,
        )
        for i, key in enumerate(look_data().default_layouts)
    ]


def wire_fallback(inp: LookInput) -> LookOutput:
    t = load_catalog().t
    # light and dark both among the first ones: the caller keeps only very different palettes
    palettes = [palette_row(p, inp.language) for p in rotated_palettes(inp.project_card)]
    palettes[0] = palettes[0].model_copy(update={"recommended": True})
    return LookOutput(
        sketch=floor_sketch(inp),
        questions=[
            LookQuestion(
                part=part,
                question=t(f"look.q.{part}", inp.language),
                why=t(f"look.why.{part}", inp.language),
            )
            for part in inp.parts
        ],
        styles=floor_styles(inp.language),
        palettes=palettes,
        main_screens=floor_main_screens(inp.language),
    )
