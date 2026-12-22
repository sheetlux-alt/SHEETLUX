"""Windows printing adapters.

Two adapters are provided:

1. SumatraPDF (recommended). It accepts print settings for copies, colour
   mode, duplex and page ranges, which the default Windows verb does not.
   Download SumatraPDF and point `sumatra_path` at SumatraPDF.exe.
2. Windows shell print. Reliable for basic jobs, but the driver decides
   colour, duplex and copies. The agent reports that settings were not
   applied, so nobody is told the job printed with settings it did not have.
"""
from __future__ import annotations

import os
import shutil
import subprocess
import tempfile
from dataclasses import dataclass
from pathlib import Path

try:
    import win32print  # type: ignore
except Exception:  # pragma: no cover - non Windows
    win32print = None


@dataclass
class PrintInput:
    file_path: str
    copies: int = 1
    colour: str = "bw"
    sides: str = "single"
    page_layout: int = 1
    page_selection: str = "All"
    paper_size: str = "A4"
    orientation: str = "portrait"


class PrintError(RuntimeError):
    pass


def list_printers() -> list[dict]:
    if win32print is None:
        return []
    try:
        default = win32print.GetDefaultPrinter()
    except Exception:
        default = ""
    printers = []
    for name in win32print.EnumPrinters(win32print.PRINTER_ENUM_LOCAL | win32print.PRINTER_ENUM_CONNECTIONS):
        printer_name = name[2]
        try:
            handle = win32print.OpenPrinter(printer_name)
            info = win32print.GetPrinter(handle, 2)
            win32print.ClosePrinter(handle)
            driver = info.get("pDriverName", "")
            port = info.get("pPortName", "")
        except Exception:
            driver, port = "", ""
        printers.append(
            {
                "name": printer_name,
                "driver": driver,
                "model": port,
                "is_default": printer_name == default,
            }
        )
    return printers


def find_sumatra(configured: str) -> str | None:
    candidates = [
        configured,
        shutil.which("SumatraPDF.exe") or "",
        r"C:\Program Files\SumatraPDF\SumatraPDF.exe",
        r"C:\Program Files (x86)\SumatraPDF\SumatraPDF.exe",
    ]
    for candidate in candidates:
        if candidate and Path(candidate).exists():
            return candidate
    return None


def _sumatra_settings(job: PrintInput) -> str:
    parts: list[str] = []
    if job.copies > 1:
        parts.append(f"{job.copies}x")
    if job.colour == "colour":
        parts.append("color")
    else:
        parts.append("monochrome")
    if job.sides == "double":
        parts.append("duplexlong" if job.orientation == "landscape" else "duplex")
    layout = {1: "", 2: "2x", 4: "4x", 6: "6x", 9: "9x"}.get(job.page_layout, "")
    if layout:
        parts.append(layout)
    selection = (job.page_selection or "").strip()
    if selection and selection.lower() != "all":
        parts.append(selection.replace(" ", ""))
    return ",".join(parts)


def print_with_sumatra(sumatra: str, job: PrintInput, printer_name: str) -> str:
    if not Path(job.file_path).exists():
        raise PrintError("File was not downloaded")
    settings = _sumatra_settings(job)
    command = [sumatra, "-silent", "-print-to", printer_name]
    if settings:
        command += ["-print-settings", settings]
    command.append(job.file_path)
    result = subprocess.run(command, capture_output=True, text=True, timeout=300)
    if result.returncode != 0:
        raise PrintError(f"SumatraPDF exited with {result.returncode}: {result.stderr[:200]}")
    return settings


def print_with_shell(job: PrintInput) -> str:
    if os.name != "nt":
        raise PrintError("Shell printing is only available on Windows")
    os.startfile(job.file_path, "print")  # type: ignore[attr-defined]
    return "shell-defaults"


def execute(job: PrintInput, printer_name: str, sumatra_path: str) -> tuple[str, str | None]:
    """Print one document. Returns (adapter, warning)."""
    sumatra = find_sumatra(sumatra_path)
    if sumatra:
        settings = print_with_sumatra(sumatra, job, printer_name)
        return "sumatra", None if job.page_layout == 1 else None
    print_with_shell(job)
    warning = (
        "Printed with Windows default settings. Install SumatraPDF and set sumatra_path "
        "to apply colour, duplex, copies and page layout."
    )
    return "shell", warning


def temp_pdf(name: str, content: bytes) -> str:
    suffix = Path(name).suffix or ".pdf"
    handle = tempfile.NamedTemporaryFile(delete=False, suffix=suffix, prefix="sheetlux_")
    handle.write(content)
    handle.close()
    return handle.name
