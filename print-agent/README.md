# SheetLux Print Agent (Windows)

The agent runs on the shop computer, connects outbound to SheetLux, claims one print job at a
time, downloads the private document, and prints it.

It does not contain Supabase keys and opens no inbound ports.

## Install

```powershell
python -m pip install -r requirements.txt
```

`pywin32` is required for printer discovery and DPAPI token protection.

## Pair

In the partner desk: **Printer devices → Generate pairing code**.

```powershell
python -m sheetlux_agent pair --url https://sheetlux.in
```

Enter the device name when asked and the 8-character code. Recommended for real print
settings:

```powershell
python -m sheetlux_agent pair --url https://sheetlux.in --sumatra "C:\Program Files\SumatraPDF\SumatraPDF.exe"
```

## Run

```powershell
python -m sheetlux_agent run
```

Useful options:

```powershell
python -m sheetlux_agent printers      # list Windows printers
python -m sheetlux_agent status        # test the connection
python -m sheetlux_agent run --printer "Xerox WorkCentre 3025"
```

Run the agent as the Windows user that owns the printer queue. A Windows service runs as a
different account and may not see the user's printers.

## Build the EXE

```powershell
powershell -ExecutionPolicy Bypass -File build.ps1
```

Output: `dist\sheetlux-agent.exe`. The EXE is started for the logged-in user; keep the
console visible or wrap it with a scheduled task at logon.

## Token storage

The device token is protected with Windows DPAPI (`win32crypt.CryptProtectData`) and stored in
`%APPDATA%\SheetLux\agent.json`. If pywin32 is missing, the agent warns and stores the token
in a restricted file instead. The token is never printed to logs.

## Printing settings

- **SumatraPDF adapter**: copies, colour, duplex, pages per sheet and page ranges.
- **Shell adapter**: `startfile(..., "print")`. The driver decides the settings. The agent
  says so in its log and on the job.

See [../docs/AGENT_PROTOCOL.md](../docs/AGENT_PROTOCOL.md) for the HTTP protocol.

## Deploying separately

This folder is self-contained. Copy it to `Desktop\SheetLux-Print-Agent` (or its own
repository) and build there. The server only needs the URL and the pairing code.
