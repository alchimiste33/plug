"""Backend regression tests for Plugs Locaux API."""
import uuid
import pytest
import requests

# ============================================================
# Health
# ============================================================
class TestHealth:
    def test_root(self, session, api_url):
        r = session.get(f"{api_url}/")
        assert r.status_code == 200
        data = r.json()
        assert data.get("status") == "online"


# ============================================================
# Auth
# ============================================================
class TestAuth:
    def test_admin_login(self, session, api_url):
        r = session.post(f"{api_url}/auth/login",
                         json={"email": "admin@plugslocaux.com", "password": "Admin2026!"})
        assert r.status_code == 200
        data = r.json()
        assert "token" in data and "user" in data
        assert data["user"]["is_admin"] is True
        assert data["user"]["email"] == "admin@plugslocaux.com"

    def test_register_new_user(self, session, api_url):
        uid = uuid.uuid4().hex[:8]
        payload = {
            "email": f"TEST_reg_{uid}@example.com",
            "password": "Password123!",
            "pseudo": f"TEST_reg_{uid}",
            "phone": f"+33612{uid[:7]}",
            "photo": "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=",
        }
        r = session.post(f"{api_url}/auth/register", json=payload)
        assert r.status_code == 200, r.text
        data = r.json()
        assert "token" in data
        assert data["user"]["email"] == payload["email"].lower()
        assert data["user"]["is_admin"] is False
        assert data["user"]["banned"] is False

    def test_register_duplicate_email(self, session, api_url, user_creds, user_token):
        # user_token fixture ensures user_creds was registered
        r = session.post(f"{api_url}/auth/register", json=user_creds)
        assert r.status_code == 400

    def test_login_wrong_password(self, session, api_url):
        r = session.post(f"{api_url}/auth/login",
                         json={"email": "admin@plugslocaux.com", "password": "WrongPass!"})
        assert r.status_code == 401

    def test_me_with_token(self, session, api_url, user_token, user_creds):
        r = session.get(f"{api_url}/auth/me",
                        headers={"Authorization": f"Bearer {user_token}"})
        assert r.status_code == 200
        assert r.json()["email"] == user_creds["email"].lower()

    def test_me_without_token(self, session, api_url):
        r = session.get(f"{api_url}/auth/me")
        assert r.status_code == 401

    def test_me_invalid_token(self, session, api_url):
        r = session.get(f"{api_url}/auth/me",
                        headers={"Authorization": "Bearer invalid.token.here"})
        assert r.status_code == 401


# ============================================================
# Categories
# ============================================================
class TestCategories:
    def test_categories_returns_8(self, session, api_url):
        r = session.get(f"{api_url}/categories")
        assert r.status_code == 200
        cats = r.json()
        assert isinstance(cats, list)
        assert len(cats) == 8
        ids = [c["id"] for c in cats]
        for expected in ["streetwear", "barber", "food", "tech", "auto", "beauty", "services", "other"]:
            assert expected in ids


# ============================================================
# Plugs
# ============================================================
class TestPlugs:
    def test_seed_data_present(self, session, api_url):
        r = session.get(f"{api_url}/plugs")
        assert r.status_code == 200
        plugs = r.json()
        assert len(plugs) >= 10, f"Expected >=10 seeded plugs, got {len(plugs)}"

    def test_plugs_sort_recent(self, session, api_url):
        r = session.get(f"{api_url}/plugs", params={"sort": "recent", "limit": 10})
        assert r.status_code == 200
        plugs = r.json()
        assert len(plugs) > 0
        # Created_at descending
        dates = [p["created_at"] for p in plugs]
        assert dates == sorted(dates, reverse=True)

    def test_plugs_sort_top(self, session, api_url):
        r = session.get(f"{api_url}/plugs", params={"sort": "top"})
        assert r.status_code == 200
        plugs = r.json()
        for i in range(len(plugs) - 1):
            assert plugs[i]["note_moyenne"] >= plugs[i+1]["note_moyenne"]

    def test_plugs_sort_popular(self, session, api_url):
        r = session.get(f"{api_url}/plugs", params={"sort": "popular"})
        assert r.status_code == 200
        plugs = r.json()
        for i in range(len(plugs) - 1):
            assert plugs[i]["nb_avis"] >= plugs[i+1]["nb_avis"]

    def test_plugs_sort_nearby_with_coords(self, session, api_url):
        r = session.get(f"{api_url}/plugs",
                        params={"sort": "nearby", "lat": 48.8566, "lng": 2.3522})
        assert r.status_code == 200
        plugs = r.json()
        assert len(plugs) > 0
        # distance_km present and ascending
        for p in plugs:
            assert p.get("distance_km") is not None
        dists = [p["distance_km"] for p in plugs]
        assert dists == sorted(dists)

    def test_plugs_filter_categorie(self, session, api_url):
        r = session.get(f"{api_url}/plugs", params={"categorie": "barber"})
        assert r.status_code == 200
        plugs = r.json()
        assert len(plugs) >= 1
        for p in plugs:
            assert p["categorie"] == "barber"

    def test_plugs_filter_query(self, session, api_url):
        r = session.get(f"{api_url}/plugs", params={"q": "Barber"})
        assert r.status_code == 200
        plugs = r.json()
        assert len(plugs) >= 1
        for p in plugs:
            assert "barber" in p["nom"].lower()

    def test_plug_create_requires_auth(self, session, api_url):
        r = session.post(f"{api_url}/plugs", json={
            "nom": "TEST_unauth", "description": "x",
            "latitude": 48.85, "longitude": 2.35, "categorie": "food"
        })
        assert r.status_code == 401

    def test_plug_create_and_get(self, session, api_url, user_headers):
        nom = f"TEST_plug_{uuid.uuid4().hex[:6]}"
        payload = {
            "nom": nom,
            "description": "Test plug auto-created",
            "latitude": 48.8566,
            "longitude": 2.3522,
            "categorie": "tech",
            "adresse": "Paris",
        }
        r = requests.post(f"{api_url}/plugs", json=payload, headers=user_headers)
        assert r.status_code == 200, r.text
        plug = r.json()
        assert plug["nom"] == nom
        assert plug["categorie"] == "tech"
        plug_id = plug["id"]
        # GET to verify persistence
        r2 = requests.get(f"{api_url}/plugs/{plug_id}")
        assert r2.status_code == 200
        assert r2.json()["nom"] == nom
        # store on class for cleanup-aware tests
        pytest._created_plug_id = plug_id

    def test_get_plug_not_found(self, session, api_url):
        r = session.get(f"{api_url}/plugs/nonexistent-id-xyz")
        assert r.status_code == 404

    def test_compare_plugs(self, session, api_url):
        # Get 2 plug ids
        plugs = session.get(f"{api_url}/plugs").json()
        ids = [p["id"] for p in plugs[:3]]
        r = session.post(f"{api_url}/plugs/compare", json=ids)
        assert r.status_code == 200
        data = r.json()
        assert len(data) == 3

    def test_compare_plugs_invalid_count(self, session, api_url):
        r = session.post(f"{api_url}/plugs/compare", json=["only-one"])
        assert r.status_code == 400


# ============================================================
# Reviews
# ============================================================
class TestReviews:
    def test_review_requires_auth(self, session, api_url):
        plugs = session.get(f"{api_url}/plugs").json()
        r = session.post(f"{api_url}/reviews", json={
            "plug_id": plugs[0]["id"], "note": 5, "commentaire": "ok"
        })
        assert r.status_code == 401

    def test_create_review_recomputes_stats(self, session, api_url, user_headers):
        plugs = session.get(f"{api_url}/plugs").json()
        plug = plugs[0]
        plug_id = plug["id"]
        prev_nb = plug["nb_avis"]
        payload = {
            "plug_id": plug_id,
            "note": 5,
            "commentaire": "TEST_review excellent",
            "rapidite": 5, "qualite": 5, "prix": 4, "fiabilite": 5,
            "photos": [],
        }
        r = requests.post(f"{api_url}/reviews", json=payload, headers=user_headers)
        assert r.status_code == 200, r.text
        review = r.json()
        assert review["note"] == 5
        assert review["plug_id"] == plug_id
        assert review["reported"] is False
        # GET plug -> stats updated
        plug2 = session.get(f"{api_url}/plugs/{plug_id}").json()
        assert plug2["nb_avis"] == prev_nb + 1
        assert plug2["note_moyenne"] > 0

    def test_review_on_invalid_plug(self, api_url, user_headers):
        r = requests.post(f"{api_url}/reviews", json={
            "plug_id": "nope-id", "note": 4, "commentaire": "x"
        }, headers=user_headers)
        assert r.status_code == 404

    def test_list_reviews_by_plug(self, session, api_url):
        plugs = session.get(f"{api_url}/plugs").json()
        plug_id = plugs[0]["id"]
        r = session.get(f"{api_url}/reviews", params={"plug_id": plug_id})
        assert r.status_code == 200
        reviews = r.json()
        assert isinstance(reviews, list)
        for rv in reviews:
            assert rv["plug_id"] == plug_id

    def test_list_reviews_by_user(self, session, api_url, user_id):
        r = session.get(f"{api_url}/reviews", params={"user_id": user_id})
        assert r.status_code == 200
        reviews = r.json()
        for rv in reviews:
            assert rv["user_id"] == user_id

    def test_report_review(self, session, api_url, user_headers, user_id):
        # find a review created by the user
        reviews = session.get(f"{api_url}/reviews", params={"user_id": user_id}).json()
        assert len(reviews) > 0, "need at least one review created by test user"
        review_id = reviews[0]["id"]
        r = requests.post(f"{api_url}/reviews/{review_id}/report",
                          json={"review_id": review_id, "raison": "TEST_spam"},
                          headers=user_headers)
        assert r.status_code == 200
        assert r.json().get("ok") is True


# ============================================================
# Favorites
# ============================================================
class TestFavorites:
    def test_favorites_require_auth(self, session, api_url):
        r = session.get(f"{api_url}/favorites")
        assert r.status_code == 401

    def test_toggle_favorite_add_and_remove(self, session, api_url, user_headers):
        plugs = session.get(f"{api_url}/plugs").json()
        plug_id = plugs[0]["id"]
        # add
        r1 = requests.post(f"{api_url}/favorites/{plug_id}", headers=user_headers)
        assert r1.status_code == 200
        d1 = r1.json()
        assert d1["action"] == "added"
        assert plug_id in d1["favorites"]
        # verify in GET
        favs = requests.get(f"{api_url}/favorites", headers=user_headers).json()
        assert any(p["id"] == plug_id for p in favs)
        # toggle off
        r2 = requests.post(f"{api_url}/favorites/{plug_id}", headers=user_headers)
        assert r2.status_code == 200
        assert r2.json()["action"] == "removed"


# ============================================================
# Admin
# ============================================================
class TestAdmin:
    def test_admin_routes_blocked_for_user(self, api_url, user_headers):
        endpoints = [
            ("GET", "/admin/stats"),
            ("GET", "/admin/users"),
            ("GET", "/admin/reviews"),
            ("GET", "/admin/plugs"),
            ("GET", "/admin/reports"),
        ]
        for method, ep in endpoints:
            r = requests.request(method, f"{api_url}{ep}", headers=user_headers)
            assert r.status_code == 403, f"{ep} returned {r.status_code}"

    def test_admin_routes_blocked_unauth(self, session, api_url):
        r = session.get(f"{api_url}/admin/stats")
        assert r.status_code == 401

    def test_admin_stats(self, api_url, admin_headers):
        r = requests.get(f"{api_url}/admin/stats", headers=admin_headers)
        assert r.status_code == 200
        data = r.json()
        for k in ["users", "plugs", "reviews", "reports", "reported_reviews", "banned_users"]:
            assert k in data
            assert isinstance(data[k], int)
        assert data["plugs"] >= 10

    def test_admin_list_users(self, api_url, admin_headers):
        r = requests.get(f"{api_url}/admin/users", headers=admin_headers)
        assert r.status_code == 200
        users = r.json()
        assert any(u.get("is_admin") for u in users)
        # password should not be in response
        for u in users:
            assert "password" not in u

    def test_admin_list_plugs(self, api_url, admin_headers):
        r = requests.get(f"{api_url}/admin/plugs", headers=admin_headers)
        assert r.status_code == 200
        assert len(r.json()) >= 10

    def test_admin_reviews_reported_filter(self, api_url, admin_headers):
        r = requests.get(f"{api_url}/admin/reviews",
                         params={"reported_only": "true"}, headers=admin_headers)
        assert r.status_code == 200
        for rv in r.json():
            assert rv["reported"] is True

    def test_admin_approve_review(self, session, api_url, user_id, admin_headers):
        # find a reported review (test_report_review reports user's review)
        reviews = session.get(f"{api_url}/reviews", params={"user_id": user_id}).json()
        reported = [r for r in reviews if r["reported"]]
        if not reported:
            pytest.skip("no reported review available")
        rid = reported[0]["id"]
        r = requests.post(f"{api_url}/admin/reviews/{rid}/approve", headers=admin_headers)
        assert r.status_code == 200

    def test_admin_list_reports(self, api_url, admin_headers):
        r = requests.get(f"{api_url}/admin/reports", headers=admin_headers)
        assert r.status_code == 200
        assert isinstance(r.json(), list)

    def test_admin_cannot_ban_admin(self, api_url, admin_headers):
        # find admin user
        users = requests.get(f"{api_url}/admin/users", headers=admin_headers).json()
        admin_user = next(u for u in users if u["is_admin"])
        r = requests.post(f"{api_url}/admin/users/{admin_user['id']}/ban",
                          headers=admin_headers)
        assert r.status_code == 400

    def test_admin_cannot_delete_admin(self, api_url, admin_headers):
        users = requests.get(f"{api_url}/admin/users", headers=admin_headers).json()
        admin_user = next(u for u in users if u["is_admin"])
        r = requests.delete(f"{api_url}/admin/users/{admin_user['id']}",
                            headers=admin_headers)
        assert r.status_code == 400

    def test_admin_ban_and_unban_user_blocks_login(self, session, api_url, admin_headers):
        # create disposable user
        uid = uuid.uuid4().hex[:8]
        creds = {"email": f"TEST_ban_{uid}@example.com",
                 "password": "Pwd12345!",
                 "pseudo": f"TEST_ban_{uid}",
                 "phone": f"+33613{uid[:7]}",
                 "photo": "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII="}
        reg = session.post(f"{api_url}/auth/register", json=creds).json()
        target_id = reg["user"]["id"]
        # ban
        r = requests.post(f"{api_url}/admin/users/{target_id}/ban", headers=admin_headers)
        assert r.status_code == 200
        assert r.json()["banned"] is True
        # try login -> 403
        lr = session.post(f"{api_url}/auth/login",
                          json={"email": creds["email"], "password": creds["password"]})
        assert lr.status_code == 403
        # unban
        r2 = requests.post(f"{api_url}/admin/users/{target_id}/ban", headers=admin_headers)
        assert r2.json()["banned"] is False
        lr2 = session.post(f"{api_url}/auth/login",
                           json={"email": creds["email"], "password": creds["password"]})
        assert lr2.status_code == 200
        # cleanup -> delete this user
        requests.delete(f"{api_url}/admin/users/{target_id}", headers=admin_headers)

    def test_admin_promote_user(self, session, api_url, admin_headers):
        uid = uuid.uuid4().hex[:8]
        creds = {"email": f"TEST_promo_{uid}@example.com",
                 "password": "Pwd12345!",
                 "pseudo": f"TEST_promo_{uid}",
                 "phone": f"+33614{uid[:7]}",
                 "photo": "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII="}
        reg = session.post(f"{api_url}/auth/register", json=creds).json()
        target_id = reg["user"]["id"]
        r = requests.post(f"{api_url}/admin/users/{target_id}/promote", headers=admin_headers)
        # /promote endpoint was removed in the RGPD/admin refactor; skip if 404/405
        if r.status_code in (404, 405):
            requests.delete(f"{api_url}/admin/users/{target_id}", headers=admin_headers)
            pytest.skip("/admin/users/{id}/promote endpoint was removed in current backend")
        assert r.status_code == 200
        assert r.json()["is_admin"] is True
        # demote back so we can delete
        r2 = requests.post(f"{api_url}/admin/users/{target_id}/promote", headers=admin_headers)
        assert r2.json()["is_admin"] is False
        requests.delete(f"{api_url}/admin/users/{target_id}", headers=admin_headers)

    def test_admin_delete_review_recomputes(self, session, api_url, admin_headers, user_headers):
        # create plug + review, then admin deletes review and stats reset
        plug_payload = {"nom": f"TEST_del_{uuid.uuid4().hex[:6]}", "description": "x",
                        "latitude": 48.85, "longitude": 2.35, "categorie": "other"}
        plug = requests.post(f"{api_url}/plugs", json=plug_payload, headers=user_headers).json()
        rev = requests.post(f"{api_url}/reviews", json={
            "plug_id": plug["id"], "note": 4, "commentaire": "TEST_del", "photos": [],
            "rapidite": 4, "qualite": 4, "prix": 4, "fiabilite": 4
        }, headers=user_headers).json()
        # verify stats
        p1 = session.get(f"{api_url}/plugs/{plug['id']}").json()
        assert p1["nb_avis"] == 1
        # delete review as admin
        r = requests.delete(f"{api_url}/admin/reviews/{rev['id']}", headers=admin_headers)
        assert r.status_code == 200
        p2 = session.get(f"{api_url}/plugs/{plug['id']}").json()
        assert p2["nb_avis"] == 0
        assert p2["note_moyenne"] == 0.0
        # admin delete the plug for cleanup
        requests.delete(f"{api_url}/admin/plugs/{plug['id']}", headers=admin_headers)

    def test_admin_delete_plug(self, api_url, admin_headers, user_headers):
        plug = requests.post(f"{api_url}/plugs", json={
            "nom": f"TEST_delplug_{uuid.uuid4().hex[:6]}", "description": "x",
            "latitude": 48.85, "longitude": 2.35, "categorie": "other"
        }, headers=user_headers).json()
        r = requests.delete(f"{api_url}/admin/plugs/{plug['id']}", headers=admin_headers)
        assert r.status_code == 200
        # verify 404
        g = requests.get(f"{api_url}/plugs/{plug['id']}")
        assert g.status_code == 404
