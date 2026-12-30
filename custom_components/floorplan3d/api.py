from http import HTTPStatus
from typing import Any

from aiohttp import web
import voluptuous as vol

from homeassistant.components import websocket_api
from homeassistant.components.http import KEY_HASS, KEY_HASS_USER, HomeAssistantView
from homeassistant.core import HomeAssistant, callback
from homeassistant.exceptions import Unauthorized
from homeassistant.helpers.dispatcher import async_dispatcher_connect

from .const import DOMAIN, SIGNAL_SAVED
from .store import IMAGES, Conflict, HouseStore

CHANGED = (
    "Plik domu zmienił się poza tym oknem, odśwież stronę"
    " / The house file changed outside this window, reload the page"
)


@callback
def async_register(hass: HomeAssistant) -> None:
    for view in (HouseView, StampView, BackupView, PlansView, PlanView):
        hass.http.register_view(view())
    websocket_api.async_register_command(hass, ws_house)
    websocket_api.async_register_command(hass, ws_subscribe)


class CreatorView(HomeAssistantView):
    def store(self, request: web.Request) -> HouseStore:
        if not request[KEY_HASS_USER].is_admin:
            raise Unauthorized
        return request.app[KEY_HASS].data[DOMAIN]


class HouseView(CreatorView):
    url = "/api/floorplan3d/house"
    name = "api:floorplan3d:house"

    async def get(self, request: web.Request) -> web.Response:
        return self.json(await self.store(request).async_all())

    async def put(self, request: web.Request) -> web.Response:
        store = self.store(request)
        try:
            body = await request.json()
            stamp = await store.async_save(
                body.get("house"), body.get("extra"), body.get("stamp") or ""
            )
        except Conflict:
            return web.Response(text=CHANGED, status=HTTPStatus.CONFLICT)
        except (AttributeError, ValueError) as error:
            return web.Response(text=str(error), status=HTTPStatus.BAD_REQUEST)
        return self.json({"stamp": stamp})


class StampView(CreatorView):
    url = "/api/floorplan3d/stamp"
    name = "api:floorplan3d:stamp"

    async def get(self, request: web.Request) -> web.Response:
        return self.json({"stamp": await self.store(request).async_stamp()})


class BackupView(CreatorView):
    url = "/api/floorplan3d/backup"
    name = "api:floorplan3d:backup"

    async def post(self, request: web.Request) -> web.Response:
        return self.json({"stamp": await self.store(request).async_backup()})


class PlansView(CreatorView):
    url = "/api/floorplan3d/plan"
    name = "api:floorplan3d:plans"

    async def post(self, request: web.Request) -> web.Response:
        store = self.store(request)
        if request.content_type not in IMAGES:
            return web.Response(text="JPG, PNG, WebP", status=HTTPStatus.BAD_REQUEST)
        try:
            data = await request.read()
        except web.HTTPRequestEntityTooLarge:
            return web.Response(
                text="Obrazek może mieć najwyżej 16 MB / The image can be up to 16 MB",
                status=HTTPStatus.REQUEST_ENTITY_TOO_LARGE,
            )
        return self.json({"file": await store.async_add_plan(request.content_type, data)})


class PlanView(CreatorView):
    url = "/api/floorplan3d/plan/{name}"
    name = "api:floorplan3d:plan"

    async def get(self, request: web.Request, name: str) -> web.Response:
        if (found := await self.store(request).async_plan(name)) is None:
            return web.Response(status=HTTPStatus.NOT_FOUND)
        return web.Response(body=found[0], content_type=found[1])


@websocket_api.websocket_command({vol.Required("type"): "floorplan3d/house"})
@websocket_api.async_response
async def ws_house(
    hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]
) -> None:
    connection.send_result(msg["id"], await hass.data[DOMAIN].async_card())


@websocket_api.websocket_command({vol.Required("type"): "floorplan3d/subscribe"})
@websocket_api.async_response
async def ws_subscribe(
    hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]
) -> None:
    @callback
    def saved(stamp: str) -> None:
        connection.send_event(
            msg["id"], {"stamp": stamp, "files": hass.data[f"{DOMAIN}_base"]}
        )

    connection.subscriptions[msg["id"]] = async_dispatcher_connect(
        hass, SIGNAL_SAVED, saved
    )
    connection.send_result(msg["id"])
    saved(await hass.data[DOMAIN].async_stamp())
