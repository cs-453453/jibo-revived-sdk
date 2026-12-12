"""Register the extracted app in the current user's Linux application menu."""

import os
from pathlib import Path
import sys


def desktop_value(value):
    return value.replace("\\", "\\\\").replace("\n", "\\n").replace("\r", "\\r")


def desktop_exec(value):
    escaped = value.replace("%", "%%")
    for character in ('\\', '"', '`', '$'):
        escaped = escaped.replace(character, "\\" + character)
    return desktop_value('"' + escaped + '"')


directory = Path(sys.argv[1]).resolve()
data_home = Path(os.environ.get("XDG_DATA_HOME") or Path.home() / ".local/share")
applications = data_home / "applications"
applications.mkdir(parents=True, exist_ok=True)
entry = applications / "dev.jibosdk.pulsar.desktop"
content = (
    "[Desktop Entry]\n"
    "Type=Application\n"
    "Name=Jibo SDK\n"
    f"Exec={desktop_exec(str(directory / 'Jibo SDK'))}\n"
    f"Icon={desktop_value(str(directory / 'jibo.png'))}\n"
    "Terminal=false\n"
    "Categories=Development;IDE;\n"
)
if not entry.exists() or entry.read_text(encoding="utf-8") != content:
    entry.write_text(content, encoding="utf-8")
