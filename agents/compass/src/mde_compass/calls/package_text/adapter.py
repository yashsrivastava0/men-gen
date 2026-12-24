"""``cmp.package_text`` behind the engine's ``WireCall`` port (D-285)."""

from __future__ import annotations

from mde_compass.calls.package_text.schema import TextInput, TextOutput
from mde_compass.calls.package_text.spec import SPEC
from mde_compass.calls.wire_adapter import WireAdapter


class PackageTextAdapter(WireAdapter[TextInput, TextOutput]):
    spec = SPEC


__all__ = ["PackageTextAdapter"]
