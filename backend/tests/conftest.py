import os
from pathlib import Path

import pytest
import requests
from dotenv import dotenv_values


def _resolve_base_url() -> str:
    env_url = os.environ.get("EXPO_BACKEND_URL") or os.environ.get("EXPO_PUBLIC_BACKEND_URL")
    if env_url:
        return env_url.rstrip("/")

    frontend_env = Path("/app/frontend/.env")
    values = dotenv_values(frontend_env)
    file_url = values.get("EXPO_BACKEND_URL") or values.get("EXPO_PUBLIC_BACKEND_URL")
    if not file_url:
        pytest.fail("Missing EXPO_BACKEND_URL/EXPO_PUBLIC_BACKEND_URL for API tests")
    return str(file_url).rstrip("/")


@pytest.fixture(scope="session")
def base_url() -> str:
    return _resolve_base_url()


@pytest.fixture(scope="session")
def api_client():
    session = requests.Session()
    session.headers.update({"Content-Type": "application/json"})
    return session
