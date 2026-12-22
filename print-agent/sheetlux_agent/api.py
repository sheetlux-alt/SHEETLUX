"""SheetLux agent API client. Outbound HTTPS only."""
from __future__ import annotations

import platform
import socket
import uuid

import requests

AGENT_VERSION = "0.1.0"
TIMEOUT = 30


class ApiError(RuntimeError):
    pass


def device_uid() -> str:
    """Stable per-machine id. Not a secret."""
    host = socket.gethostname()
    return f"{host}-{uuid.getnode():012x}"


def default_device_name() -> str:
    return f"{socket.gethostname()} ({platform.system()})"


class AgentApi:
    def __init__(self, base_url: str, token: str = ""):
        self.base_url = base_url.rstrip("/")
        self.token = token
        self.session = requests.Session()
        self.session.headers.update({"User-Agent": f"SheetLuxAgent/{AGENT_VERSION}"})

    def _headers(self) -> dict:
        headers = {"Content-Type": "application/json"}
        if self.token:
            headers["Authorization"] = f"Bearer {self.token}"
        return headers

    def _post(self, path: str, payload: dict) -> dict:
        try:
            res = self.session.post(f"{self.base_url}{path}", json=payload, headers=self._headers(), timeout=TIMEOUT)
        except requests.RequestException as exc:
            raise ApiError(f"Network error: {exc}") from exc
        if res.status_code >= 400:
            detail = ""
            try:
                detail = res.json().get("error", "")
            except ValueError:
                detail = res.text[:200]
            raise ApiError(f"{res.status_code}: {detail}")
        return res.json() if res.content else {}

    def _get(self, path: str) -> dict:
        try:
            res = self.session.get(f"{self.base_url}{path}", headers=self._headers(), timeout=TIMEOUT)
        except requests.RequestException as exc:
            raise ApiError(f"Network error: {exc}") from exc
        if res.status_code >= 400:
            raise ApiError(f"{res.status_code}: {res.text[:200]}")
        return res.json() if res.content else {}

    def pair(self, code: str, device_name: str, printers: list[dict]) -> dict:
        return self._post(
            "/api/agent/pair",
            {
                "code": code,
                "device_name": device_name,
                "device_uid": device_uid(),
                "agent_version": AGENT_VERSION,
                "printers": printers,
            },
        )

    def heartbeat(self, printers: list[dict]) -> dict:
        return self._post(
            "/api/agent/heartbeat",
            {"agent_version": AGENT_VERSION, "printers": printers},
        )

    def claim_job(self) -> dict | None:
        data = self._get("/api/agent/jobs")
        return data.get("job")

    def report(self, job_id: str, status: str, error: str = "") -> None:
        self._post(f"/api/agent/jobs/{job_id}/status", {"status": status, "error": error})


def download(url: str, target_path) -> None:
    with requests.get(url, stream=True, timeout=120) as res:
        res.raise_for_status()
        with open(target_path, "wb") as handle:
            for chunk in res.iter_content(chunk_size=65536):
                handle.write(chunk)
