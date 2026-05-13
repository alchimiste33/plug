import os
import pytest
import requests
import uuid
from pathlib import Path
from dotenv import load_dotenv

# Load frontend env to get public backend URL
FRONTEND_ENV = Path("/app/frontend/.env")
load_dotenv(FRONTEND_ENV)

BASE_URL = os.environ.get("EXPO_PUBLIC_BACKEND_URL", "").rstrip("/")
if not BASE_URL:
    raise RuntimeError("EXPO_PUBLIC_BACKEND_URL not set")

API = f"{BASE_URL}/api"

ADMIN_EMAIL = "admin@plugslocaux.com"
ADMIN_PASSWORD = "Admin2026!"


@pytest.fixture(scope="session")
def api_url():
    return API


@pytest.fixture(scope="session")
def session():
    s = requests.Session()
    s.headers.update({"Content-Type": "application/json"})
    return s


@pytest.fixture(scope="session")
def admin_token(session):
    r = session.post(f"{API}/auth/login", json={"email": ADMIN_EMAIL, "password": ADMIN_PASSWORD})
    assert r.status_code == 200, f"Admin login failed: {r.status_code} {r.text}"
    data = r.json()
    assert data["user"]["is_admin"] is True
    return data["token"]


@pytest.fixture(scope="session")
def admin_headers(admin_token):
    return {"Authorization": f"Bearer {admin_token}", "Content-Type": "application/json"}


@pytest.fixture(scope="session")
def user_creds():
    # unique test user for the whole session
    uid = uuid.uuid4().hex[:8]
    return {
        "email": f"test_user_{uid}@example.com",
        "password": "TestPass123!",
        "pseudo": f"test_{uid}",
        "phone": f"+331{uid[:8]}",
        "photo": "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=",
    }


@pytest.fixture(scope="session")
def user_token(session, user_creds):
    r = session.post(f"{API}/auth/register", json=user_creds)
    if r.status_code == 400:
        # already registered in a previous run; login instead
        r = session.post(f"{API}/auth/login",
                         json={"email": user_creds["email"], "password": user_creds["password"]})
    assert r.status_code == 200, f"Register/login failed: {r.status_code} {r.text}"
    return r.json()["token"]


@pytest.fixture(scope="session")
def user_headers(user_token):
    return {"Authorization": f"Bearer {user_token}", "Content-Type": "application/json"}


@pytest.fixture(scope="session")
def user_id(session, user_token):
    r = session.get(f"{API}/auth/me", headers={"Authorization": f"Bearer {user_token}"})
    assert r.status_code == 200
    return r.json()["id"]
