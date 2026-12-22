"""SheetLux Windows print agent.

Commands:
    python -m sheetlux_agent pair  --url https://sheetlux.in
    python -m sheetlux_agent run
    python -m sheetlux_agent printers
    python -m sheetlux_agent status
"""
from __future__ import annotations

import argparse
import getpass
import sys
import time
from pathlib import Path

from .api import AGENT_VERSION, AgentApi, ApiError, default_device_name, download
from .config import AgentConfig, load_config, save_config, token_is_protected
from .printer import PrintInput, PrintError, execute, list_printers, temp_pdf


def pause(seconds: int) -> None:
    time.sleep(max(1, seconds))


def cmd_pair(args: argparse.Namespace) -> int:
    url = (args.url or "").rstrip("/")
    if not url:
        print("Pass the site URL: pair --url https://sheetlux.in")
        return 2
    code = args.code or input("Pairing code from Partner Desk > Printer devices: ").strip()
    name = args.name or default_device_name()

    printers = list_printers()
    if not printers:
        print("Warning: no Windows printer was found. The agent can still pair.")
    api = AgentApi(url)
    try:
        result = api.pair(code, name, printers)
    except ApiError as exc:
        print(f"Pairing failed: {exc}")
        return 1

    config = AgentConfig(
        site_url=url,
        token=result["token"],
        device_id=result["device_id"],
        device_name=name,
        shop_name=result.get("shop_id", ""),
        printer_name=next((p["name"] for p in printers if p["is_default"]), ""),
        sumatra_path=args.sumatra or "",
    )
    save_config(config)
    print(f"Paired as {name}.")
    print(f"Token stored at {Path.home() / 'AppData/Roaming/SheetLux/agent.json'}")
    if not token_is_protected():
        print("Warning: pywin32 is missing, so the token is not DPAPI protected. Install pywin32.")
    print("Start the agent with: python -m sheetlux_agent run")
    return 0


def cmd_printers(_: argparse.Namespace) -> int:
    printers = list_printers()
    if not printers:
        print("No printers found.")
        return 1
    for printer in printers:
        marker = "*" if printer["is_default"] else " "
        print(f"{marker} {printer['name']}  [{printer.get('driver', '')}]")
    return 0


def cmd_status(_: argparse.Namespace) -> int:
    config = load_config()
    if not config:
        print("Not paired yet. Run: python -m sheetlux_agent pair --url <site>")
        return 1
    api = AgentApi(config.site_url, config.token)
    printers = list_printers()
    try:
        data = api.heartbeat(printers)
    except ApiError as exc:
        print(f"Connection failed: {exc}")
        return 1
    print(f"Connected to {config.site_url}")
    print(f"Shop: {data.get('shop')} | device: {config.device_name}")
    print(f"Queued jobs: {data.get('queued_jobs', 0)}")
    print(f"Token protected by DPAPI: {token_is_protected()}")
    return 0


def print_job(api: AgentApi, config: AgentConfig, job: dict) -> None:
    job_id = job["id"]
    api.report(job_id, "downloading")
    temporary_files: list[str] = []
    try:
        documents = job.get("documents") or []
        items = job.get("items") or []
        if not documents:
            raise PrintError("The job has no documents")

        for index, document in enumerate(documents):
            url = document.get("download_url")
            if not url:
                raise PrintError("Document link could not be created")
            target = temp_pdf(document.get("file_name", "document.pdf"), b"")
            temporary_files.append(target)
            download(url, target)

            item = items[index] if index < len(items) else {}
            job_input = PrintInput(
                file_path=target,
                copies=int(item.get("copies") or 1),
                colour=item.get("colour") or "bw",
                sides=item.get("sides") or "single",
                page_layout=int(item.get("page_layout") or 1),
                page_selection=_pages(item, document),
                paper_size=item.get("paper_size") or "A4",
                orientation=item.get("orientation") or "portrait",
            )
            api.report(job_id, "rendered")
            adapter, warning = execute(job_input, config.printer_name, config.sumatra_path)
            if warning:
                print(f"Warning: {warning}")
            api.report(job_id, "spooled")
            print(f"Sent {document.get('file_name')} to {config.printer_name or 'default printer'} via {adapter}")

        api.report(job_id, "completed")
        print(f"Job {job_id} completed")
    except (PrintError, ApiError, OSError) as exc:
        message = str(exc)[:400]
        print(f"Job {job_id} failed: {message}")
        try:
            api.report(job_id, "failed", message)
        except ApiError:
            pass
    finally:
        for path in temporary_files:
            try:
                Path(path).unlink(missing_ok=True)
            except OSError:
                pass


def _pages(item: dict, document: dict) -> str:
    """The item stores a count, not a range string, so full ranges are not known here.

    Printing all selected pages exactly needs the original range. The server
    sends the count; the agent prints all pages when the count equals the
    document page count, otherwise it prints from page 1 up to the count.
    """
    selected = item.get("selected_pages")
    total = document.get("page_count") or item.get("page_count")
    if not selected or not total or int(selected) >= int(total):
        return "All"
    return f"1-{int(selected)}"


def cmd_run(args: argparse.Namespace) -> int:
    config = load_config()
    if not config:
        print("Not paired yet. Run: python -m sheetlux_agent pair --url <site>")
        return 1
    if args.printer:
        config.printer_name = args.printer
        save_config(config)

    api = AgentApi(config.site_url, config.token)
    print(f"SheetLux agent {AGENT_VERSION}")
    print(f"Shop: {config.shop_name or 'linked shop'} | printer: {config.printer_name or 'default'}")
    if not token_is_protected():
        print("Warning: token is not DPAPI protected. Install pywin32.")

    printers = list_printers()
    last_heartbeat = 0.0
    while True:
        now = time.time()
        if now - last_heartbeat >= config.heartbeat_seconds:
            try:
                data = api.heartbeat(printers)
                last_heartbeat = now
                if data.get("shop"):
                    config.shop_name = data["shop"]
                    save_config(config)
            except ApiError as exc:
                print(f"Heartbeat failed: {exc}")
            except OSError as exc:
                print(f"Heartbeat network error: {exc}")
        try:
            job = api.claim_job()
        except ApiError as exc:
            print(f"Poll failed: {exc}")
            job = None
        except OSError as exc:
            print(f"Poll network error: {exc}")
            job = None
        if job:
            print(f"Claimed job for order {job.get('order_number')}")
            print_job(api, config, job)
            continue
        pause(config.poll_seconds)


def build_parser() -> argparse.ArgumentParser:
    parser = argparse.ArgumentParser(prog="sheetlux-agent", description="SheetLux Windows print agent")
    sub = parser.add_subparsers(dest="command", required=True)

    pair = sub.add_parser("pair", help="Pair this computer with a shop")
    pair.add_argument("--url", help="SheetLux site URL, for example https://sheetlux.in")
    pair.add_argument("--code", help="Pairing code from the partner desk")
    pair.add_argument("--name", help="Device name")
    pair.add_argument("--sumatra", help="Path to SumatraPDF.exe for full print settings")
    pair.set_defaults(func=cmd_pair)

    run = sub.add_parser("run", help="Start the agent loop")
    run.add_argument("--printer", help="Windows printer name to use")
    run.set_defaults(func=cmd_run)

    printers = sub.add_parser("printers", help="List Windows printers")
    printers.set_defaults(func=cmd_printers)

    status = sub.add_parser("status", help="Check the connection")
    status.set_defaults(func=cmd_status)
    return parser


def main(argv: list[str] | None = None) -> int:
    if not getpass.getuser():
        print("Could not determine the Windows user")
        return 1
    args = build_parser().parse_args(argv)
    try:
        return args.func(args)
    except KeyboardInterrupt:
        print("Stopped")
        return 0


if __name__ == "__main__":
    sys.exit(main())
