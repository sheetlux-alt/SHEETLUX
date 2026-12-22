"""Local agent configuration.

The device token is a secret. On Windows it is protected with DPAPI
(win32crypt) so another user account cannot read it. If pywin32 is not
available the token is stored in a 0600 file and the agent warns loudly.
"""
from __future__ import annotations

import base64
import json
import os
from dataclasses import asdict, dataclass, field
from pathlib import Path

try:  # pywin32 is only present on Windows
    import win32crypt  # type: ignore
except Exception:  # pragma: no cover - non Windows
    win32crypt = None


APP_DIR = Path(os.environ.get("APPDATA", Path.home())) / "SheetLux"
CONFIG_PATH = APP_DIR / "agent.json"


@dataclass
class AgentConfig:
    site_url: str = ""
    token: str = ""
    device_id: str = ""
    device_name: str = ""
    shop_name: str = ""
    printer_name: str = ""
    sumatra_path: str = ""
    poll_seconds: int = 5
    heartbeat_seconds: int = 30
    extra: dict = field(default_factory=dict)

    def public_dict(self) -> dict:
        data = asdict(self)
        data.pop("token", None)
        return data


def _protect(value: str) -> str:
    if not value:
        return ""
    raw = value.encode("utf-8")
    if win32crypt is not None:
        blob = win32crypt.CryptProtectData(raw, "SheetLux agent token", None, None, None, 0)
        return "dpapi:" + base64.b64encode(blob).decode("ascii")
    return "plain:" + base64.b64encode(raw).decode("ascii")


def _unprotect(value: str) -> str:
    if not value:
        return ""
    if value.startswith("dpapi:"):
        if win32crypt is None:
            raise RuntimeError("This token was protected with Windows DPAPI and cannot be read here.")
        blob = base64.b64decode(value[6:])
        _desc, raw = win32crypt.CryptUnprotectData(blob, None, None, None, 0)
        return raw.decode("utf-8")
    if value.startswith("plain:"):
        return base64.b64decode(value[6:]).decode("utf-8")
    return value


def load_config() -> AgentConfig | None:
    if not CONFIG_PATH.exists():
        return None
    try:
        data = json.loads(CONFIG_PATH.read_text(encoding="utf-8"))
    except (OSError, ValueError):
        return None
    token = _unprotect(data.pop("token", ""))
    config = AgentConfig(**{k: v for k, v in data.items() if k in AgentConfig.__annotations__})
    config.token = token
    return config


def save_config(config: AgentConfig) -> None:
    APP_DIR.mkdir(parents=True, exist_ok=True)
    data = asdict(config)
    data["token"] = _protect(config.token)
    CONFIG_PATH.write_text(json.dumps(data, indent=2), encoding="utf-8")
    try:
        os.chmod(CONFIG_PATH, 0o600)
    except OSError:
        pass


def token_is_protected() -> bool:
    if not CONFIG_PATH.exists():
        return False
    try:
        data = json.loads(CONFIG_PATH.read_text(encoding="utf-8"))
        return str(data.get("token", "")).startswith("dpapi:")
    except (OSError, ValueError):
        return False
