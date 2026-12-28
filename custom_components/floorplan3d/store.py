import asyncio
from collections.abc import Callable
from datetime import datetime, timedelta
import hashlib
import json
from pathlib import Path
import re
import shutil
from typing import Any

from homeassistant.core import HomeAssistant
from homeassistant.helpers.dispatcher import async_dispatcher_send
from homeassistant.util.file import write_utf8_file_atomic

from .const import SIGNAL_SAVED

IMAGES = {"image/png": "png", "image/jpeg": "jpg", "image/webp": "webp"}
PLAN_NAME = re.compile(r"plan-\d+\.(png|jpg|webp)")
BACKUPS_KEPT = 20
BACKUP_EVERY = timedelta(days=1)
STAMP_FORMAT = "%Y-%m-%dT%H-%M-%S"
NEWER = (
    "Dom zapisała nowsza wersja, odśwież stronę"
    " / The house was saved by a newer version, reload the page"
)


class Conflict(Exception):
    pass


def _read(path: Path) -> Any:
    return json.loads(path.read_text("utf-8")) if path.is_file() else None


class HouseStore:
    def __init__(self, hass: HomeAssistant, folder: Path, frontend: Path) -> None:
        self._hass = hass
        self._folder = folder
        self._frontend = frontend
        self._lock = asyncio.Lock()

    async def _run[T](self, job: Callable[..., T], *args: Any) -> T:
        async with self._lock:
            return await self._hass.async_add_executor_job(job, *args)

    async def async_card(self) -> dict[str, Any]:
        return await self._run(self._card)

    def _card(self) -> dict[str, Any]:
        house = _read(self._folder / "house.json")
        if house:
            placed = [*(house.get("items") or []), *(house.get("furniture") or [])]
            used = {one.get("item") for one in placed} | {"recuperator"}
            house["library"] = {
                name: item for name, item in self._items(house).items() if name in used
            }
        return {"house": house, "stamp": self._stamp()}

    async def async_all(self) -> dict[str, Any]:
        return await self._run(self._all)

    def _all(self) -> dict[str, Any]:
        house = _read(self._folder / "house.json")
        return {
            "stamp": self._stamp(),
            "house": house,
            "extra": _read(self._folder / "creator.json"),
            "library": self._items(house),
            "examples": _read(self._frontend / "examples.json"),
        }

    async def async_stamp(self) -> str:
        return await self._run(self._stamp)

    async def async_save(self, house: Any, extra: Any, known: str) -> str:
        if (
            not isinstance(house, dict)
            or not isinstance(house.get("version"), int)
            or not isinstance(house.get("levels"), list)
        ):
            raise ValueError("To nie jest dom / Not a house")
        stamp = await self._run(self._save, house, extra, known)
        async_dispatcher_send(self._hass, SIGNAL_SAVED, stamp)
        return stamp

    def _save(self, house: dict[str, Any], extra: Any, known: str) -> str:
        if self._stamp() != known:
            raise Conflict
        before = (_read(self._folder / "house.json") or house).get("version")
        if before > house["version"]:
            raise ValueError(NEWER)
        self._folder.mkdir(exist_ok=True)
        last = max(self._backups(), default=None)
        if before != house["version"] or last is None or datetime.now() - last > BACKUP_EVERY:
            self._backup()
        for name, value in (("house.json", house), ("creator.json", extra)):
            write_utf8_file_atomic(
                str(self._folder / name),
                json.dumps(value, ensure_ascii=False, separators=(",", ":")),
            )
        return self._stamp()

    async def async_backup(self) -> str:
        await self._run(self._backup)
        return await self.async_stamp()

    async def async_add_plan(self, kind: str, data: bytes) -> str:
        name = f"plan-{int(datetime.now().timestamp() * 1000)}.{IMAGES[kind]}"
        await self._run(self._write_plan, name, data)
        return name

    async def async_plan(self, name: str) -> tuple[bytes, str] | None:
        if not (match := PLAN_NAME.fullmatch(name)):
            return None
        path = self._folder / "plans" / name
        data = await self._run(lambda: path.read_bytes() if path.is_file() else None)
        kind = next(kind for kind, end in IMAGES.items() if end == match[1])
        return None if data is None else (data, kind)

    def _stamp(self) -> str:
        path = self._folder / "house.json"
        return hashlib.sha1(path.read_bytes()).hexdigest() if path.is_file() else ""

    def _items(self, house: dict[str, Any] | None) -> dict[str, Any]:
        shelf = {
            path.parent.name: _read(path)
            for path in sorted((self._folder / "library").glob("*/item.json"))
        }
        return {
            **((house or {}).get("library") or {}),
            **_read(self._frontend / "library.json"),
            **shelf,
        }

    def _write_plan(self, name: str, data: bytes) -> None:
        folder = self._folder / "plans"
        folder.mkdir(parents=True, exist_ok=True)
        (folder / name).write_bytes(data)

    def _backups(self) -> dict[datetime, Path]:
        found = {}
        for path in (self._folder / "backup").glob("*"):
            try:
                found[datetime.strptime(path.name, STAMP_FORMAT)] = path
            except ValueError:
                continue
        return found

    def _backup(self) -> None:
        if not (self._folder / "house.json").is_file():
            return
        target = self._folder / "backup" / datetime.now().strftime(STAMP_FORMAT)
        target.mkdir(parents=True, exist_ok=True)
        for name in ("house.json", "creator.json"):
            if (self._folder / name).is_file():
                shutil.copy2(self._folder / name, target / name)
        made = self._backups()
        for when in sorted(made)[:-BACKUPS_KEPT]:
            shutil.rmtree(made[when])
