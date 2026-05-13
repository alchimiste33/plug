"""Backend tests for NEW advanced admin endpoints (iteration 2).

Covers:
- GET /api/admin/stats/extended
- GET /api/admin/users?q=
- GET /api/admin/users/{id}/detail
- PUT /api/admin/users/{id}
- POST /api/admin/users/{id}/reset-password
- GET /api/admin/reviews?q=
- PUT /api/admin/reviews/{id}
- POST /api/admin/reviews/bulk-delete
- GET /api/admin/plugs?q=
- PUT /api/admin/plugs/{id}
- GET /api/admin/audit
- GET /api/admin/export/{kind}
- Auth gating (401/403) for the new routes
"""
import uuid
import pytest
import requests


# ============================================================
# Stats extended
# ============================================================
class TestStatsExtended:
    def test_stats_extended_keys(self, api_url, admin_headers):
        r = requests.get(f"{api_url}/admin/stats/extended", headers=admin_headers)
        assert r.status_code == 200, r.text
        data = r.json()
        for key in [
            "by_category", "top_contributors",
            "new_users_week", "new_reviews_week", "new_plugs_week",
            "admins_count", "avg_global_rating",
        ]:
            assert key in data, f"missing {key}"
        assert isinstance(data["by_category"], list)
        assert isinstance(data["top_contributors"], list)
        assert isinstance(data["new_users_week"], int)
        assert isinstance(data["new_reviews_week"], int)
        assert isinstance(data["new_plugs_week"], int)
        assert isinstance(data["admins_count"], int)
        assert data["admins_count"] >= 1
        # by_category entries shape
        for c in data["by_category"]:
            assert "category" in c and "count" in c and "avg_rating" in c

    def test_stats_extended_blocked_user(self, api_url, user_headers):
        r = requests.get(f"{api_url}/admin/stats/extended", headers=user_headers)
        assert r.status_code == 403

    def test_stats_extended_blocked_unauth(self, api_url, session):
        r = session.get(f"{api_url}/admin/stats/extended")
        assert r.status_code == 401


# ============================================================
# Users search + detail + update + reset-password
# ============================================================
class TestAdminUsersAdvanced:
    def test_users_search_by_admin_pseudo(self, api_url, admin_headers):
        r = requests.get(f"{api_url}/admin/users",
                         params={"q": "admin"}, headers=admin_headers)
        assert r.status_code == 200
        users = r.json()
        assert len(users) >= 1
        # at least the admin matches (pseudo or email)
        assert any("admin" in (u.get("pseudo", "") + u.get("email", "")).lower() for u in users)
        for u in users:
            assert "password" not in u

    def test_users_search_returns_empty_for_nonexistent(self, api_url, admin_headers):
        r = requests.get(f"{api_url}/admin/users",
                         params={"q": f"zz_no_match_{uuid.uuid4().hex[:6]}"},
                         headers=admin_headers)
        assert r.status_code == 200
        assert r.json() == []

    def test_user_detail_full_shape(self, api_url, admin_headers, user_id, user_headers, session):
        # ensure user has at least 1 review and 1 favorite via APIs
        plugs = session.get(f"{api_url}/plugs").json()
        pid = plugs[0]["id"]
        requests.post(f"{api_url}/favorites/{pid}", headers=user_headers)

        r = requests.get(f"{api_url}/admin/users/{user_id}/detail", headers=admin_headers)
        assert r.status_code == 200, r.text
        data = r.json()
        for k in ["user", "reviews", "plugs_created", "favorites", "stats"]:
            assert k in data
        assert "password" not in data["user"]
        st = data["stats"]
        for k in ["total_reviews", "total_plugs_created", "total_favorites", "reported_reviews"]:
            assert k in st
        assert isinstance(data["reviews"], list)
        assert isinstance(data["favorites"], list)

    def test_user_detail_404(self, api_url, admin_headers):
        r = requests.get(f"{api_url}/admin/users/nope-xyz/detail", headers=admin_headers)
        assert r.status_code == 404

    def test_user_detail_blocked_user(self, api_url, user_headers, user_id):
        r = requests.get(f"{api_url}/admin/users/{user_id}/detail", headers=user_headers)
        assert r.status_code == 403

    def test_admin_update_user_and_audit(self, api_url, admin_headers, session):
        # create disposable
        uid = uuid.uuid4().hex[:8]
        creds = {"email": f"TEST_upd_{uid}@example.com",
                 "password": "Pwd12345!", "pseudo": f"TEST_upd_{uid}",
                 "phone": f"+33615{uid[:7]}",
                 "photo": "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII="}
        reg = session.post(f"{api_url}/auth/register", json=creds).json()
        target_id = reg["user"]["id"]

        new_pseudo = f"TEST_upd_renamed_{uid}"
        r = requests.put(f"{api_url}/admin/users/{target_id}",
                         json={"pseudo": new_pseudo, "reputation": 42},
                         headers=admin_headers)
        assert r.status_code == 200, r.text
        body = r.json()
        assert body["pseudo"] == new_pseudo
        assert body["reputation"] == 42

        # verify GET reflects change
        users = requests.get(f"{api_url}/admin/users", params={"q": new_pseudo},
                             headers=admin_headers).json()
        assert any(u["id"] == target_id and u["pseudo"] == new_pseudo for u in users)

        # verify audit log entry was created
        audit = requests.get(f"{api_url}/admin/audit", headers=admin_headers).json()
        assert any(a.get("target_id") == target_id and a.get("action") == "update"
                   for a in audit), "audit entry missing for user update"

        # cleanup
        requests.delete(f"{api_url}/admin/users/{target_id}", headers=admin_headers)

    def test_admin_update_user_404(self, api_url, admin_headers):
        r = requests.put(f"{api_url}/admin/users/nope-xyz",
                         json={"pseudo": "x"}, headers=admin_headers)
        assert r.status_code == 404

    def test_admin_update_user_blocked_user(self, api_url, user_headers, user_id):
        r = requests.put(f"{api_url}/admin/users/{user_id}",
                         json={"pseudo": "hacker"}, headers=user_headers)
        assert r.status_code == 403

    def test_admin_reset_password_and_login(self, api_url, admin_headers, session):
        uid = uuid.uuid4().hex[:8]
        creds = {"email": f"TEST_rst_{uid}@example.com",
                 "password": "Pwd12345!", "pseudo": f"TEST_rst_{uid}",
                 "phone": f"+33616{uid[:7]}",
                 "photo": "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII="}
        reg = session.post(f"{api_url}/auth/register", json=creds).json()
        target_id = reg["user"]["id"]

        r = requests.post(f"{api_url}/admin/users/{target_id}/reset-password",
                          headers=admin_headers)
        assert r.status_code == 200, r.text
        new_pwd = r.json().get("new_password")
        assert new_pwd and isinstance(new_pwd, str) and len(new_pwd) >= 6

        # old password fails
        lr_old = session.post(f"{api_url}/auth/login",
                              json={"email": creds["email"], "password": creds["password"]})
        assert lr_old.status_code == 401

        # new password works
        lr_new = session.post(f"{api_url}/auth/login",
                              json={"email": creds["email"], "password": new_pwd})
        assert lr_new.status_code == 200, lr_new.text
        assert "token" in lr_new.json()

        # audit recorded
        audit = requests.get(f"{api_url}/admin/audit", headers=admin_headers).json()
        assert any(a.get("target_id") == target_id and a.get("action") == "reset_password"
                   for a in audit)

        # cleanup
        requests.delete(f"{api_url}/admin/users/{target_id}", headers=admin_headers)

    def test_admin_reset_password_404(self, api_url, admin_headers):
        r = requests.post(f"{api_url}/admin/users/nope-xyz/reset-password",
                          headers=admin_headers)
        assert r.status_code == 404

    def test_admin_reset_password_blocked_user(self, api_url, user_headers, user_id):
        r = requests.post(f"{api_url}/admin/users/{user_id}/reset-password",
                         headers=user_headers)
        assert r.status_code == 403


# ============================================================
# Reviews search + update + bulk-delete
# ============================================================
class TestAdminReviewsAdvanced:
    def test_reviews_search_q(self, api_url, admin_headers, user_headers, session):
        # create a unique review to search for
        marker = f"TEST_unique_marker_{uuid.uuid4().hex[:8]}"
        plugs = session.get(f"{api_url}/plugs").json()
        pid = plugs[0]["id"]
        requests.post(f"{api_url}/reviews", json={
            "plug_id": pid, "note": 4, "commentaire": marker, "photos": [],
            "rapidite": 4, "qualite": 4, "prix": 4, "fiabilite": 4,
        }, headers=user_headers)

        r = requests.get(f"{api_url}/admin/reviews",
                         params={"q": marker}, headers=admin_headers)
        assert r.status_code == 200
        reviews = r.json()
        assert len(reviews) >= 1
        assert all(marker in rv.get("commentaire", "") for rv in reviews)

    def test_admin_update_review_note_recomputes_stats(self, api_url, admin_headers, user_headers, session):
        # create plug + review
        plug = requests.post(f"{api_url}/plugs", json={
            "nom": f"TEST_rvupd_{uuid.uuid4().hex[:6]}", "description": "x",
            "latitude": 48.85, "longitude": 2.35, "categorie": "other"
        }, headers=user_headers).json()
        rev = requests.post(f"{api_url}/reviews", json={
            "plug_id": plug["id"], "note": 5, "commentaire": "init", "photos": [],
            "rapidite": 5, "qualite": 5, "prix": 5, "fiabilite": 5,
        }, headers=user_headers).json()

        p1 = session.get(f"{api_url}/plugs/{plug['id']}").json()
        assert p1["note_moyenne"] == 5.0

        # update note to 2 as admin
        r = requests.put(f"{api_url}/admin/reviews/{rev['id']}",
                         json={"note": 2, "commentaire": "edited by admin"},
                         headers=admin_headers)
        assert r.status_code == 200, r.text
        body = r.json()
        assert body["note"] == 2
        assert body["commentaire"] == "edited by admin"

        # plug stats recomputed
        p2 = session.get(f"{api_url}/plugs/{plug['id']}").json()
        assert p2["note_moyenne"] == 2.0

        # cleanup
        requests.delete(f"{api_url}/admin/plugs/{plug['id']}", headers=admin_headers)

    def test_admin_update_review_404(self, api_url, admin_headers):
        r = requests.put(f"{api_url}/admin/reviews/nope-xyz",
                         json={"note": 3}, headers=admin_headers)
        assert r.status_code == 404

    def test_admin_update_review_invalid_note(self, api_url, admin_headers, user_headers, session):
        # invalid note (>5) should fail validation
        plugs = session.get(f"{api_url}/plugs").json()
        rev = requests.post(f"{api_url}/reviews", json={
            "plug_id": plugs[0]["id"], "note": 3, "commentaire": "tmp", "photos": [],
            "rapidite": 3, "qualite": 3, "prix": 3, "fiabilite": 3,
        }, headers=user_headers).json()
        r = requests.put(f"{api_url}/admin/reviews/{rev['id']}",
                         json={"note": 7}, headers=admin_headers)
        assert r.status_code == 422
        # cleanup the review
        requests.delete(f"{api_url}/admin/reviews/{rev['id']}", headers=admin_headers)

    def test_admin_bulk_delete_reviews(self, api_url, admin_headers, user_headers, session):
        # create a plug and 3 reviews, then bulk-delete them
        plug = requests.post(f"{api_url}/plugs", json={
            "nom": f"TEST_bulk_{uuid.uuid4().hex[:6]}", "description": "x",
            "latitude": 48.85, "longitude": 2.35, "categorie": "other"
        }, headers=user_headers).json()
        ids = []
        # Note: same user, but the API allows multiple reviews per plug.
        for note in [3, 4, 5]:
            rv = requests.post(f"{api_url}/reviews", json={
                "plug_id": plug["id"], "note": note, "commentaire": f"bulk {note}", "photos": [],
                "rapidite": note, "qualite": note, "prix": note, "fiabilite": note,
            }, headers=user_headers).json()
            if "id" in rv:
                ids.append(rv["id"])
        # at least one review must exist
        assert len(ids) >= 1
        r = requests.post(f"{api_url}/admin/reviews/bulk-delete",
                          json=ids, headers=admin_headers)
        assert r.status_code == 200, r.text
        body = r.json()
        assert body.get("ok") is True
        assert body.get("deleted") == len(ids)
        # plug stats recomputed -> 0
        p2 = session.get(f"{api_url}/plugs/{plug['id']}").json()
        assert p2["nb_avis"] == 0
        assert p2["note_moyenne"] == 0.0
        # cleanup
        requests.delete(f"{api_url}/admin/plugs/{plug['id']}", headers=admin_headers)

    def test_admin_bulk_delete_empty_list(self, api_url, admin_headers):
        r = requests.post(f"{api_url}/admin/reviews/bulk-delete",
                          json=[], headers=admin_headers)
        assert r.status_code == 400

    def test_admin_review_routes_blocked_user(self, api_url, user_headers):
        r1 = requests.put(f"{api_url}/admin/reviews/x", json={"note": 1}, headers=user_headers)
        r2 = requests.post(f"{api_url}/admin/reviews/bulk-delete", json=["x"], headers=user_headers)
        assert r1.status_code == 403
        assert r2.status_code == 403


# ============================================================
# Plugs search + update
# ============================================================
class TestAdminPlugsAdvanced:
    def test_plugs_search_q(self, api_url, admin_headers):
        # streetwear is one of seeded categories with addresses
        r = requests.get(f"{api_url}/admin/plugs",
                         params={"q": "Paris"}, headers=admin_headers)
        assert r.status_code == 200
        plugs = r.json()
        # at least 1 plug has 'Paris' in nom or adresse from seed
        assert len(plugs) >= 1
        for p in plugs:
            blob = (p.get("nom", "") + " " + (p.get("adresse") or "")).lower()
            assert "paris" in blob

    def test_admin_update_plug(self, api_url, admin_headers, user_headers):
        plug = requests.post(f"{api_url}/plugs", json={
            "nom": f"TEST_pupd_{uuid.uuid4().hex[:6]}", "description": "desc",
            "latitude": 48.85, "longitude": 2.35, "categorie": "tech",
            "adresse": "Old address",
        }, headers=user_headers).json()
        new_nom = f"TEST_pupd_renamed_{uuid.uuid4().hex[:6]}"
        r = requests.put(f"{api_url}/admin/plugs/{plug['id']}", json={
            "nom": new_nom, "categorie": "food",
            "adresse": "New address", "latitude": 50.0, "longitude": 3.0,
        }, headers=admin_headers)
        assert r.status_code == 200, r.text
        body = r.json()
        assert body["nom"] == new_nom
        assert body["categorie"] == "food"
        assert body["adresse"] == "New address"
        assert body["latitude"] == 50.0
        # verify persistence
        g = requests.get(f"{api_url}/plugs/{plug['id']}").json()
        assert g["nom"] == new_nom
        assert g["categorie"] == "food"
        # cleanup
        requests.delete(f"{api_url}/admin/plugs/{plug['id']}", headers=admin_headers)

    def test_admin_update_plug_404(self, api_url, admin_headers):
        r = requests.put(f"{api_url}/admin/plugs/nope-xyz",
                         json={"nom": "x"}, headers=admin_headers)
        assert r.status_code == 404

    def test_admin_update_plug_blocked_user(self, api_url, user_headers):
        r = requests.put(f"{api_url}/admin/plugs/x",
                         json={"nom": "x"}, headers=user_headers)
        assert r.status_code == 403


# ============================================================
# Audit log
# ============================================================
class TestAdminAudit:
    def test_audit_log_entries_exist_and_sorted(self, api_url, admin_headers):
        # trigger an audit entry first (a no-op user update)
        # Get any non-admin user
        users = requests.get(f"{api_url}/admin/users", headers=admin_headers).json()
        non_admin = next((u for u in users if not u.get("is_admin")), None)
        if non_admin:
            requests.put(f"{api_url}/admin/users/{non_admin['id']}",
                         json={"reputation": (non_admin.get("reputation") or 0)},
                         headers=admin_headers)
        r = requests.get(f"{api_url}/admin/audit", headers=admin_headers)
        assert r.status_code == 200
        logs = r.json()
        assert isinstance(logs, list)
        assert len(logs) >= 1
        # required fields
        for L in logs:
            for k in ["action", "target_type", "target_id", "admin_pseudo"]:
                assert k in L, f"audit missing {k}"
        # sorted desc by date
        dates = [L.get("date") for L in logs]
        assert dates == sorted(dates, reverse=True)

    def test_audit_log_blocked_user(self, api_url, user_headers):
        r = requests.get(f"{api_url}/admin/audit", headers=user_headers)
        assert r.status_code == 403

    def test_audit_log_blocked_unauth(self, api_url, session):
        r = session.get(f"{api_url}/admin/audit")
        assert r.status_code == 401


# ============================================================
# Export
# ============================================================
class TestAdminExport:
    @pytest.mark.parametrize("kind", ["users", "plugs", "reviews", "reports", "audit"])
    def test_export_valid_kinds(self, api_url, admin_headers, kind):
        r = requests.get(f"{api_url}/admin/export/{kind}", headers=admin_headers)
        assert r.status_code == 200, r.text
        data = r.json()
        assert data.get("kind") == kind
        assert "count" in data
        assert "data" in data
        assert isinstance(data["data"], list)
        assert data["count"] == len(data["data"])

    def test_export_users_excludes_password(self, api_url, admin_headers):
        r = requests.get(f"{api_url}/admin/export/users", headers=admin_headers)
        assert r.status_code == 200
        data = r.json()
        for u in data["data"]:
            assert "password" not in u

    def test_export_bad_kind_returns_400(self, api_url, admin_headers):
        r = requests.get(f"{api_url}/admin/export/garbage", headers=admin_headers)
        assert r.status_code == 400

    def test_export_blocked_user(self, api_url, user_headers):
        r = requests.get(f"{api_url}/admin/export/users", headers=user_headers)
        assert r.status_code == 403

    def test_export_blocked_unauth(self, api_url, session):
        r = session.get(f"{api_url}/admin/export/users")
        assert r.status_code == 401


# ============================================================
# Regression: existing admin routes still alive
# ============================================================
class TestExistingAdminRoutesRegression:
    def test_admin_stats_basic(self, api_url, admin_headers):
        r = requests.get(f"{api_url}/admin/stats", headers=admin_headers)
        assert r.status_code == 200
        for k in ["users", "plugs", "reviews", "reports"]:
            assert k in r.json()

    def test_admin_reports_list(self, api_url, admin_headers):
        r = requests.get(f"{api_url}/admin/reports", headers=admin_headers)
        assert r.status_code == 200
        assert isinstance(r.json(), list)
