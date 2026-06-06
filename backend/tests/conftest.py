"""Shared fixtures for iTBS backend tests."""
import os
import subprocess
import sys
from pathlib import Path

import pytest
import requests
from dotenv import load_dotenv

# Load backend .env so EXPO_BACKEND_URL or fallback is loaded if exported
load_dotenv(Path(__file__).resolve().parent.parent / ".env")

BACKEND_URL = (
    os.environ.get("EXPO_BACKEND_URL")
    or os.environ.get("EXPO_PUBLIC_BACKEND_URL")
    or "https://itbs-transport.preview.emergentagent.com"
).rstrip("/")

API = f"{BACKEND_URL}/api"
TEST_TOKEN = "itbs_test_token_admin_0001"
TEST_USER_ID = "user_testadmin0001"
TEST_EMAIL = "test_admin@itbs.local"


@pytest.fixture(scope="session", autouse=True)
def _seed_test_user():
    """Ensure seed user/session exists before any test runs."""
    seed_script = Path(__file__).resolve().parent.parent / "seed_test_user.py"
    try:
        subprocess.run([sys.executable, str(seed_script)], check=True, capture_output=True, timeout=30)
    except Exception as e:  # noqa
        print(f"WARN: re-seed failed: {e}")
    yield


@pytest.fixture(scope="session")
def base_url():
    return BACKEND_URL


@pytest.fixture(scope="session")
def api_url():
    return API


@pytest.fixture(scope="session")
def auth_headers():
    return {
        "Authorization": f"Bearer {TEST_TOKEN}",
        "Content-Type": "application/json",
    }


@pytest.fixture(scope="session")
def client(auth_headers):
    s = requests.Session()
    s.headers.update(auth_headers)
    return s


@pytest.fixture(scope="session")
def anon_client():
    s = requests.Session()
    s.headers.update({"Content-Type": "application/json"})
    return s
