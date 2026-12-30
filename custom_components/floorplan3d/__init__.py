from pathlib import Path

from homeassistant.components import frontend, panel_custom
from homeassistant.components.http import StaticPathConfig
from homeassistant.config_entries import ConfigEntry
from homeassistant.core import HomeAssistant
from homeassistant.helpers import config_validation as cv
from homeassistant.helpers.typing import ConfigType
from homeassistant.loader import async_get_integration

from .api import async_register
from .const import DOMAIN, PANEL_ELEMENT
from .store import HouseStore

CONFIG_SCHEMA = cv.config_entry_only_config_schema(DOMAIN)
FRONTEND = Path(__file__).parent / "frontend"


async def async_setup(hass: HomeAssistant, config: ConfigType) -> bool:
    def built() -> int:
        return int((FRONTEND / "floorplan3d.js").stat().st_mtime)

    version = (await async_get_integration(hass, DOMAIN)).version
    base = f"/{DOMAIN}_files/{version}-{await hass.async_add_executor_job(built)}"
    await hass.http.async_register_static_paths(
        [StaticPathConfig(base, str(FRONTEND), True)]
    )
    hass.data[DOMAIN] = HouseStore(
        hass, Path(hass.config.path(DOMAIN)), FRONTEND, str(version)
    )
    await hass.data[DOMAIN].async_keep_old()
    hass.data[f"{DOMAIN}_base"] = base
    async_register(hass)
    return True


async def async_setup_entry(hass: HomeAssistant, entry: ConfigEntry) -> bool:
    base = hass.data[f"{DOMAIN}_base"]
    frontend.add_extra_js_url(hass, f"{base}/floorplan3d.js")
    await panel_custom.async_register_panel(
        hass,
        frontend_url_path=DOMAIN,
        webcomponent_name=PANEL_ELEMENT,
        sidebar_title="FloorPlan3D",
        sidebar_icon="mdi:floor-plan",
        module_url=f"{base}/panel.js",
        require_admin=True,
    )
    return True


async def async_unload_entry(hass: HomeAssistant, entry: ConfigEntry) -> bool:
    frontend.remove_extra_js_url(hass, f"{hass.data[f'{DOMAIN}_base']}/floorplan3d.js")
    frontend.async_remove_panel(hass, DOMAIN)
    return True
