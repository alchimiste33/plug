"""
Iteration 3 tests: RGPD consent, mandatory phone+photo registration,
action logging, presence, admin user detail/force-logout/messages/banned-words/ban cascade.
"""
import os
import uuid
import requests
import pytest
from pathlib import Path
from dotenv import load_dotenv

load_dotenv(Path("/app/frontend/.env"))
BASE_URL = os.environ.get("EXPO_PUBLIC_BACKEND_URL", "").rstrip("/")
API = f"{BASE_URL}/api"

PNG_B64 = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII="


def _mk_user_payload(suffix=None):
    uid = suffix or uuid.uuid4().hex[:8]
    return {
        "email": f"TEST_rgpd_{uid}@example.com",
        "password": "TestPass123!",
        "pseudo": f"TEST_rg_{uid}",
        "phone": f"+33611{uid[:7]}",
        "photo": PNG_B64,
        "device": {"os": "iOS", "os_version": "17.2", "device_model": "iPhone15", "app_version": "1.0.0"},
    }


# ----------- AUTH REGISTER VALIDATION -----------
class TestRegisterValidation:
    def test_register_missing_phone_returns_422(self):
        payload = _mk_user_payload()
        payload.pop("phone")
        r = requests.post(f"{API}/auth/register", json=payload)
        assert r.status_code == 422, r.text

    def test_register_missing_photo_returns_422(self):
        payload = _mk_user_payload()
        payload.pop("photo")
        r = requests.post(f"{API}/auth/register", json=payload)
        assert r.status_code == 422, r.text

    def test_register_success_returns_consent_false(self):
        payload = _mk_user_payload()
        r = requests.post(f"{API}/auth/register", json=payload)
        assert r.status_code == 200, r.text
        body = r.json()
        assert body["user"]["consent_given"] is False
        assert body["user"]["is_admin"] is False
        assert body["user"]["phone"] == payload["phone"]
        assert "token" in body

    def test_register_duplicate_phone_returns_400(self):
        p1 = _mk_user_payload()
        r1 = requests.post(f"{API}/auth/register", json=p1)
        assert r1.status_code == 200
        p2 = _mk_user_payload()
        p2["phone"] = p1["phone"]  # duplicate phone
        r2 = requests.post(f"{API}/auth/register", json=p2)
        assert r2.status_code == 400
        assert "uméro" in r2.json()["detail"] or "phone" in r2.json()["detail"].lower()


# ----------- CONSENT -----------
class TestConsentFlow:
    def setup_method(self):
        self.payload = _mk_user_payload()
        r = requests.post(f"{API}/auth/register", json=self.payload)
        assert r.status_code == 200
        self.token = r.json()["token"]
        self.user_id = r.json()["user"]["id"]
        self.h = {"Authorization": f"Bearer {self.token}"}

    def test_consent_refused_returns_400(self):
        r = requests.post(f"{API}/auth/consent", json={"accepted": False}, headers=self.h)
        assert r.status_code == 400

    def test_consent_accept_sets_consent_given_true(self):
        r = requests.post(f"{API}/auth/consent", json={"accepted": True}, headers=self.h)
        assert r.status_code == 200
        me = requests.get(f"{API}/auth/me", headers=self.h)
        assert me.status_code == 200
        body = me.json()
        assert body["consent_given"] is True
        assert body["consent_version"] >= 1
        assert body["is_admin"] is False

    def test_login_response_includes_consent_flag(self):
        r = requests.post(f"{API}/auth/login", json={
            "email": self.payload["email"], "password": self.payload["password"],
            "device": self.payload["device"],
        })
        assert r.status_code == 200
        assert "consent_given" in r.json()["user"]


# ----------- ACTION LOG, PRESENCE, MESSAGES -----------
class TestActionAndPresence:
    def setup_method(self):
        payload = _mk_user_payload()
        r = requests.post(f"{API}/auth/register", json=payload)
        assert r.status_code == 200
        self.h = {"Authorization": f"Bearer {r.json()['token']}"}
        self.user_id = r.json()["user"]["id"]

    def test_log_action_search(self):
        r = requests.post(f"{API}/log/action",
                          json={"action_type": "search", "detail": "tacos"}, headers=self.h)
        assert r.status_code == 200
        assert r.json()["ok"] is True

    def test_presence_ping_upsert(self):
        r = requests.post(f"{API}/presence/ping",
                          json={"latitude": 48.85, "longitude": 2.35}, headers=self.h)
        assert r.status_code == 200
        # second ping = update
        r2 = requests.post(f"{API}/presence/ping",
                           json={"latitude": 48.86, "longitude": 2.36}, headers=self.h)
        assert r2.status_code == 200

    def test_messages_empty_for_new_user(self):
        r = requests.get(f"{API}/messages", headers=self.h)
        assert r.status_code == 200
        assert r.json() == []


# ----------- ADMIN FIXTURE -----------
@pytest.fixture(scope="module")
def admin_h():
    r = requests.post(f"{API}/auth/login", json={
        "email": "admin@plugslocaux.com", "password": "Admin2026!",
        "device": {"os": "AdminCLI", "app_version": "test"},
    })
    assert r.status_code == 200
    return {"Authorization": f"Bearer {r.json()['token']}"}


@pytest.fixture
def fresh_user():
    payload = _mk_user_payload()
    r = requests.post(f"{API}/auth/register", json=payload)
    assert r.status_code == 200
    body = r.json()
    return {
        "payload": payload,
        "token": body["token"],
        "id": body["user"]["id"],
        "headers": {"Authorization": f"Bearer {body['token']}"},
    }


# ----------- ADMIN STATS / PRESENCE -----------
class TestAdminStatsPresence:
    def test_admin_stats_has_new_fields(self, admin_h):
        r = requests.get(f"{API}/admin/stats", headers=admin_h)
        assert r.status_code == 200
        data = r.json()
        assert "online_now" in data
        assert "consenting_users" in data
        assert isinstance(data["online_now"], int)
        assert isinstance(data["consenting_users"], int)

    def test_admin_presence_lists_recent_user(self, admin_h, fresh_user):
        # ping
        requests.post(f"{API}/presence/ping",
                      json={"latitude": 48.85, "longitude": 2.35}, headers=fresh_user["headers"])
        r = requests.get(f"{API}/admin/presence", headers=admin_h)
        assert r.status_code == 200
        user_ids = [p["user_id"] for p in r.json()]
        assert fresh_user["id"] in user_ids

    def test_admin_stats_unauth_403(self, fresh_user):
        r = requests.get(f"{API}/admin/stats", headers=fresh_user["headers"])
        assert r.status_code == 403


# ----------- ADMIN USER DETAIL -----------
class TestAdminUserDetail:
    def test_user_detail_returns_full_payload(self, admin_h, fresh_user):
        # generate activity
        requests.post(f"{API}/log/action",
                      json={"action_type": "search", "detail": "tacos"}, headers=fresh_user["headers"])
        requests.post(f"{API}/presence/ping",
                      json={"latitude": 48.85, "longitude": 2.35}, headers=fresh_user["headers"])
        r = requests.get(f"{API}/admin/users/{fresh_user['id']}/detail", headers=admin_h)
        assert r.status_code == 200, r.text
        d = r.json()
        assert d["user"]["id"] == fresh_user["id"]
        assert "device_info" in d
        assert "login_history" in d and len(d["login_history"]) >= 1
        first = d["login_history"][0]
        assert "ip" in first and "os" in first and "app_version" in first
        assert "action_log" in d
        assert any(a["action_type"] == "search" for a in d["action_log"])
        assert "messages" in d
        assert "presence" in d and d["presence"] is not None
        assert "stats" in d


# ----------- BANNED WORDS -----------
class TestBannedWords:
    def test_banned_word_lifecycle_and_rejects_review(self, admin_h, fresh_user):
        word = f"TESTBADWORD{uuid.uuid4().hex[:6]}"
        # add
        r = requests.post(f"{API}/admin/banned-words", json={"word": word}, headers=admin_h)
        assert r.status_code == 200, r.text
        word_id = r.json()["id"]

        # list
        r = requests.get(f"{API}/admin/banned-words", headers=admin_h)
        assert r.status_code == 200
        words = [w["word"] for w in r.json()]
        assert word.lower() in words

        # plug for review target
        plugs = requests.get(f"{API}/plugs").json()
        assert plugs, "no plugs to attach review to"
        plug_id = plugs[0]["id"]

        # ensure consent given so we can post review (not required, but realistic)
        requests.post(f"{API}/auth/consent", json={"accepted": True}, headers=fresh_user["headers"])

        # rejected review with banned word
        r = requests.post(f"{API}/reviews",
                          json={"plug_id": plug_id, "note": 5,
                                "commentaire": f"super mais {word} dedans"},
                          headers=fresh_user["headers"])
        assert r.status_code == 400
        assert "interdit" in r.json()["detail"].lower()

        # clean
        r = requests.delete(f"{API}/admin/banned-words/{word_id}", headers=admin_h)
        assert r.status_code == 200

        # delete non-existent => 404
        r = requests.delete(f"{API}/admin/banned-words/nonexistent-id", headers=admin_h)
        assert r.status_code == 404

    def test_arnaque_banned_word_review_rejected(self, admin_h, fresh_user):
        word = "arnaque"
        # add (ignore if already)
        add = requests.post(f"{API}/admin/banned-words", json={"word": word}, headers=admin_h)
        word_id = None
        if add.status_code == 200:
            word_id = add.json()["id"]
        else:
            # already present – fetch its id
            for w in requests.get(f"{API}/admin/banned-words", headers=admin_h).json():
                if w["word"] == word:
                    word_id = w["id"]; break

        plug_id = requests.get(f"{API}/plugs").json()[0]["id"]
        requests.post(f"{API}/auth/consent", json={"accepted": True}, headers=fresh_user["headers"])
        r = requests.post(f"{API}/reviews",
                          json={"plug_id": plug_id, "note": 1, "commentaire": "c'est une arnaque totale"},
                          headers=fresh_user["headers"])
        assert r.status_code == 400
        assert "interdit" in r.json()["detail"].lower()

        if word_id:
            requests.delete(f"{API}/admin/banned-words/{word_id}", headers=admin_h)


# ----------- FORCE LOGOUT -----------
class TestForceLogout:
    def test_force_logout_invalidates_old_token(self, admin_h, fresh_user):
        # token works
        r = requests.get(f"{API}/auth/me", headers=fresh_user["headers"])
        assert r.status_code == 200
        # force logout
        r = requests.post(f"{API}/admin/users/{fresh_user['id']}/force-logout", headers=admin_h)
        assert r.status_code == 200
        # old token now 401 with proper message
        r = requests.get(f"{API}/auth/me", headers=fresh_user["headers"])
        assert r.status_code == 401
        assert "révoquée" in r.json()["detail"].lower() or "session" in r.json()["detail"].lower()


# ----------- ADMIN MESSAGE -----------
class TestAdminMessage:
    def test_admin_send_message_visible_to_user(self, admin_h, fresh_user):
        r = requests.post(f"{API}/admin/users/{fresh_user['id']}/message",
                          json={"title": "Attention", "body": "Comportement signalé",
                                "severity": "warning"}, headers=admin_h)
        assert r.status_code == 200, r.text
        msg = r.json()
        assert msg["severity"] == "warning"
        assert msg["user_id"] == fresh_user["id"]

        # user fetches messages
        r = requests.get(f"{API}/messages", headers=fresh_user["headers"])
        assert r.status_code == 200
        msgs = r.json()
        assert any(m["title"] == "Attention" and m["severity"] == "warning" for m in msgs)


# ----------- BAN CASCADE TOKEN INVALIDATION -----------
class TestBanInvalidatesToken:
    def test_ban_regular_user_invalidates_token(self, admin_h, fresh_user):
        # works first
        assert requests.get(f"{API}/auth/me", headers=fresh_user["headers"]).status_code == 200
        # ban
        r = requests.post(f"{API}/admin/users/{fresh_user['id']}/ban", headers=admin_h)
        assert r.status_code == 200
        assert r.json()["banned"] is True
        # token rejected (either 401 session revoked or 403 banni)
        r = requests.get(f"{API}/auth/me", headers=fresh_user["headers"])
        assert r.status_code in (401, 403)


# ----------- DELETE CASCADE -----------
class TestDeleteUserCascade:
    def test_delete_user_cascades(self, admin_h, fresh_user):
        # add activity in each collection
        requests.post(f"{API}/log/action",
                      json={"action_type": "view_plug", "target_id": "x"}, headers=fresh_user["headers"])
        requests.post(f"{API}/presence/ping",
                      json={"latitude": 48.85, "longitude": 2.35}, headers=fresh_user["headers"])
        requests.post(f"{API}/admin/users/{fresh_user['id']}/message",
                      json={"title": "t", "body": "b"}, headers=admin_h)
        plug_id = requests.get(f"{API}/plugs").json()[0]["id"]
        requests.post(f"{API}/auth/consent", json={"accepted": True}, headers=fresh_user["headers"])
        requests.post(f"{API}/reviews",
                      json={"plug_id": plug_id, "note": 4, "commentaire": "ok"},
                      headers=fresh_user["headers"])

        # delete
        r = requests.delete(f"{API}/admin/users/{fresh_user['id']}", headers=admin_h)
        assert r.status_code == 200

        # detail now 404
        r = requests.get(f"{API}/admin/users/{fresh_user['id']}/detail", headers=admin_h)
        assert r.status_code == 404

        # reviews for that user are gone
        r = requests.get(f"{API}/reviews", params={"user_id": fresh_user["id"]})
        assert r.status_code == 200
        assert r.json() == []
