from fastapi import FastAPI, APIRouter, HTTPException, Depends, status
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from dotenv import load_dotenv
from starlette.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient
import os
import logging
import math
import uuid
import jwt
import bcrypt
from pathlib import Path
from pydantic import BaseModel, Field, EmailStr
from typing import List, Optional
from datetime import datetime, timezone, timedelta


ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / '.env')

# MongoDB
mongo_url = os.environ['MONGO_URL']
client = AsyncIOMotorClient(mongo_url)
db = client[os.environ['DB_NAME']]

# JWT config
JWT_SECRET = os.environ.get('JWT_SECRET', 'plugs-locaux-secret-key-change-me-in-prod-2026')
JWT_ALGORITHM = 'HS256'
JWT_EXPIRE_DAYS = 30

app = FastAPI(title="Plugs Locaux API")
api_router = APIRouter(prefix="/api")
security = HTTPBearer(auto_error=False)


# ============= MODELS =============
class UserRegister(BaseModel):
    email: EmailStr
    password: str = Field(min_length=6, max_length=100)
    pseudo: str = Field(min_length=2, max_length=50)


class UserLogin(BaseModel):
    email: EmailStr
    password: str


class UserPublic(BaseModel):
    id: str
    pseudo: str
    email: str
    photo: Optional[str] = None
    reputation: int = 0
    created_at: datetime
    is_admin: bool = False
    banned: bool = False


class AuthResponse(BaseModel):
    token: str
    user: UserPublic


class PlugCreate(BaseModel):
    nom: str = Field(min_length=2, max_length=100)
    description: str = Field(max_length=1000)
    latitude: float
    longitude: float
    categorie: str
    adresse: Optional[str] = ""
    photo: Optional[str] = None  # base64


class Plug(BaseModel):
    id: str
    nom: str
    description: str
    latitude: float
    longitude: float
    categorie: str
    adresse: str = ""
    photo: Optional[str] = None
    note_moyenne: float = 0.0
    nb_avis: int = 0
    rapidite: float = 0.0
    qualite: float = 0.0
    prix: float = 0.0
    fiabilite: float = 0.0
    created_by: Optional[str] = None
    created_at: datetime
    distance_km: Optional[float] = None


class ReviewCreate(BaseModel):
    plug_id: str
    note: int = Field(ge=1, le=5)
    commentaire: str = Field(max_length=1000)
    photos: List[str] = []  # base64 list
    rapidite: int = Field(ge=1, le=5, default=3)
    qualite: int = Field(ge=1, le=5, default=3)
    prix: int = Field(ge=1, le=5, default=3)
    fiabilite: int = Field(ge=1, le=5, default=3)


class Review(BaseModel):
    id: str
    user_id: str
    user_pseudo: str
    plug_id: str
    note: int
    commentaire: str
    photos: List[str] = []
    rapidite: int = 3
    qualite: int = 3
    prix: int = 3
    fiabilite: int = 3
    date: datetime
    reported: bool = False


class ReportCreate(BaseModel):
    review_id: Optional[str] = None
    plug_id: Optional[str] = None
    raison: str


# ============= AUTH HELPERS =============
def hash_password(password: str) -> str:
    return bcrypt.hashpw(password.encode('utf-8'), bcrypt.gensalt()).decode('utf-8')


def verify_password(password: str, hashed: str) -> bool:
    try:
        return bcrypt.checkpw(password.encode('utf-8'), hashed.encode('utf-8'))
    except Exception:
        return False


def create_token(user_id: str) -> str:
    payload = {
        'user_id': user_id,
        'exp': datetime.now(timezone.utc) + timedelta(days=JWT_EXPIRE_DAYS),
        'iat': datetime.now(timezone.utc),
    }
    return jwt.encode(payload, JWT_SECRET, algorithm=JWT_ALGORITHM)


async def get_current_user(creds: Optional[HTTPAuthorizationCredentials] = Depends(security)):
    if creds is None:
        raise HTTPException(status_code=401, detail="Non authentifié")
    try:
        payload = jwt.decode(creds.credentials, JWT_SECRET, algorithms=[JWT_ALGORITHM])
        user_id = payload.get('user_id')
        if not user_id:
            raise HTTPException(status_code=401, detail="Token invalide")
    except jwt.PyJWTError:
        raise HTTPException(status_code=401, detail="Token invalide ou expiré")

    user = await db.users.find_one({"id": user_id}, {"_id": 0})
    if not user:
        raise HTTPException(status_code=401, detail="Utilisateur introuvable")
    return user


def haversine_km(lat1, lon1, lat2, lon2):
    R = 6371.0
    p1, p2 = math.radians(lat1), math.radians(lat2)
    dphi = math.radians(lat2 - lat1)
    dlmb = math.radians(lon2 - lon1)
    a = math.sin(dphi / 2) ** 2 + math.cos(p1) * math.cos(p2) * math.sin(dlmb / 2) ** 2
    return 2 * R * math.asin(math.sqrt(a))


def to_user_public(u: dict) -> dict:
    return {
        "id": u["id"],
        "pseudo": u["pseudo"],
        "email": u["email"],
        "photo": u.get("photo"),
        "reputation": u.get("reputation", 0),
        "created_at": u["created_at"],
        "is_admin": u.get("is_admin", False),
        "banned": u.get("banned", False),
    }


async def require_admin(user=Depends(get_current_user)):
    if not user.get("is_admin"):
        raise HTTPException(status_code=403, detail="Accès admin requis")
    return user


# ============= ROUTES =============
@api_router.get("/")
async def root():
    return {"message": "Plugs Locaux API", "status": "online"}


# ---- AUTH ----
@api_router.post("/auth/register", response_model=AuthResponse)
async def register(data: UserRegister):
    existing = await db.users.find_one({"email": data.email.lower()})
    if existing:
        raise HTTPException(status_code=400, detail="Email déjà utilisé")

    pseudo_exists = await db.users.find_one({"pseudo": data.pseudo})
    if pseudo_exists:
        raise HTTPException(status_code=400, detail="Pseudo déjà pris")

    user_id = str(uuid.uuid4())
    user_doc = {
        "id": user_id,
        "email": data.email.lower(),
        "pseudo": data.pseudo,
        "password": hash_password(data.password),
        "photo": None,
        "reputation": 0,
        "favorites": [],
        "is_admin": False,
        "banned": False,
        "created_at": datetime.now(timezone.utc),
    }
    await db.users.insert_one(user_doc)
    token = create_token(user_id)
    return {"token": token, "user": to_user_public(user_doc)}


@api_router.post("/auth/login", response_model=AuthResponse)
async def login(data: UserLogin):
    user = await db.users.find_one({"email": data.email.lower()})
    if not user or not verify_password(data.password, user["password"]):
        raise HTTPException(status_code=401, detail="Email ou mot de passe incorrect")
    if user.get("banned"):
        raise HTTPException(status_code=403, detail="Compte banni")
    token = create_token(user["id"])
    return {"token": token, "user": to_user_public(user)}


@api_router.get("/auth/me", response_model=UserPublic)
async def get_me(user=Depends(get_current_user)):
    return to_user_public(user)


# ---- PLUGS ----
async def recompute_plug_stats(plug_id: str):
    reviews = await db.reviews.find({"plug_id": plug_id}, {"_id": 0}).to_list(10000)
    n = len(reviews)
    if n == 0:
        await db.plugs.update_one(
            {"id": plug_id},
            {"$set": {"note_moyenne": 0.0, "nb_avis": 0, "rapidite": 0.0, "qualite": 0.0, "prix": 0.0, "fiabilite": 0.0}},
        )
        return
    avg = lambda k: round(sum(r[k] for r in reviews) / n, 2)
    await db.plugs.update_one(
        {"id": plug_id},
        {"$set": {
            "note_moyenne": avg("note"),
            "nb_avis": n,
            "rapidite": avg("rapidite"),
            "qualite": avg("qualite"),
            "prix": avg("prix"),
            "fiabilite": avg("fiabilite"),
        }},
    )


@api_router.post("/plugs", response_model=Plug)
async def create_plug(data: PlugCreate, user=Depends(get_current_user)):
    plug_id = str(uuid.uuid4())
    doc = {
        "id": plug_id,
        "nom": data.nom,
        "description": data.description,
        "latitude": data.latitude,
        "longitude": data.longitude,
        "categorie": data.categorie,
        "adresse": data.adresse or "",
        "photo": data.photo,
        "note_moyenne": 0.0,
        "nb_avis": 0,
        "rapidite": 0.0,
        "qualite": 0.0,
        "prix": 0.0,
        "fiabilite": 0.0,
        "created_by": user["id"],
        "created_at": datetime.now(timezone.utc),
    }
    await db.plugs.insert_one(doc)
    doc.pop("_id", None)
    return Plug(**doc)


@api_router.get("/plugs", response_model=List[Plug])
async def list_plugs(
    lat: Optional[float] = None,
    lng: Optional[float] = None,
    categorie: Optional[str] = None,
    q: Optional[str] = None,
    sort: str = "recent",  # recent | top | popular
    limit: int = 100,
):
    query = {}
    if categorie and categorie != "Tous":
        query["categorie"] = categorie
    if q:
        query["nom"] = {"$regex": q, "$options": "i"}

    plugs = await db.plugs.find(query, {"_id": 0}).to_list(limit * 3)

    if lat is not None and lng is not None:
        for p in plugs:
            p["distance_km"] = round(haversine_km(lat, lng, p["latitude"], p["longitude"]), 2)

    if sort == "top":
        plugs.sort(key=lambda p: (p.get("note_moyenne", 0), p.get("nb_avis", 0)), reverse=True)
    elif sort == "popular":
        plugs.sort(key=lambda p: p.get("nb_avis", 0), reverse=True)
    elif sort == "nearby" and lat is not None:
        plugs.sort(key=lambda p: p.get("distance_km", 9999))
    else:
        plugs.sort(key=lambda p: p["created_at"], reverse=True)

    return [Plug(**p) for p in plugs[:limit]]


@api_router.get("/plugs/{plug_id}", response_model=Plug)
async def get_plug(plug_id: str, lat: Optional[float] = None, lng: Optional[float] = None):
    plug = await db.plugs.find_one({"id": plug_id}, {"_id": 0})
    if not plug:
        raise HTTPException(status_code=404, detail="Plug introuvable")
    if lat is not None and lng is not None:
        plug["distance_km"] = round(haversine_km(lat, lng, plug["latitude"], plug["longitude"]), 2)
    return Plug(**plug)


@api_router.post("/plugs/compare", response_model=List[Plug])
async def compare_plugs(plug_ids: List[str]):
    if len(plug_ids) < 2 or len(plug_ids) > 4:
        raise HTTPException(status_code=400, detail="Comparer entre 2 et 4 plugs")
    plugs = await db.plugs.find({"id": {"$in": plug_ids}}, {"_id": 0}).to_list(10)
    return [Plug(**p) for p in plugs]


# ---- REVIEWS ----
@api_router.post("/reviews", response_model=Review)
async def create_review(data: ReviewCreate, user=Depends(get_current_user)):
    plug = await db.plugs.find_one({"id": data.plug_id})
    if not plug:
        raise HTTPException(status_code=404, detail="Plug introuvable")

    review_id = str(uuid.uuid4())
    doc = {
        "id": review_id,
        "user_id": user["id"],
        "user_pseudo": user["pseudo"],
        "plug_id": data.plug_id,
        "note": data.note,
        "commentaire": data.commentaire,
        "photos": data.photos,
        "rapidite": data.rapidite,
        "qualite": data.qualite,
        "prix": data.prix,
        "fiabilite": data.fiabilite,
        "date": datetime.now(timezone.utc),
        "reported": False,
    }
    await db.reviews.insert_one(doc)
    await recompute_plug_stats(data.plug_id)
    await db.users.update_one({"id": user["id"]}, {"$inc": {"reputation": 5}})
    doc.pop("_id", None)
    return Review(**doc)


@api_router.get("/reviews", response_model=List[Review])
async def list_reviews(plug_id: Optional[str] = None, user_id: Optional[str] = None, limit: int = 100):
    query = {}
    if plug_id:
        query["plug_id"] = plug_id
    if user_id:
        query["user_id"] = user_id
    reviews = await db.reviews.find(query, {"_id": 0}).sort("date", -1).to_list(limit)
    return [Review(**r) for r in reviews]


@api_router.post("/reviews/{review_id}/report")
async def report_review(review_id: str, data: ReportCreate, user=Depends(get_current_user)):
    review = await db.reviews.find_one({"id": review_id})
    if not review:
        raise HTTPException(status_code=404, detail="Avis introuvable")
    await db.reviews.update_one({"id": review_id}, {"$set": {"reported": True}})
    await db.reports.insert_one({
        "id": str(uuid.uuid4()),
        "review_id": review_id,
        "plug_id": data.plug_id,
        "raison": data.raison,
        "reporter_id": user["id"],
        "date": datetime.now(timezone.utc),
    })
    return {"ok": True, "message": "Signalement enregistré"}


# ---- FAVORITES ----
@api_router.post("/favorites/{plug_id}")
async def toggle_favorite(plug_id: str, user=Depends(get_current_user)):
    favs = user.get("favorites", [])
    if plug_id in favs:
        favs.remove(plug_id)
        action = "removed"
    else:
        favs.append(plug_id)
        action = "added"
    await db.users.update_one({"id": user["id"]}, {"$set": {"favorites": favs}})
    return {"action": action, "favorites": favs}


@api_router.get("/favorites", response_model=List[Plug])
async def get_favorites(user=Depends(get_current_user)):
    favs = user.get("favorites", [])
    if not favs:
        return []
    plugs = await db.plugs.find({"id": {"$in": favs}}, {"_id": 0}).to_list(100)
    return [Plug(**p) for p in plugs]


# ---- CATEGORIES ----
@api_router.get("/categories")
async def get_categories():
    return [
        {"id": "streetwear", "name": "Streetwear", "icon": "shirt"},
        {"id": "barber", "name": "Barbier", "icon": "cut"},
        {"id": "food", "name": "Restauration", "icon": "fast-food"},
        {"id": "tech", "name": "Tech", "icon": "phone-portrait"},
        {"id": "auto", "name": "Auto", "icon": "car"},
        {"id": "beauty", "name": "Beauté", "icon": "sparkles"},
        {"id": "services", "name": "Services", "icon": "construct"},
        {"id": "other", "name": "Autre", "icon": "ellipsis-horizontal"},
    ]


# ---- ADMIN ROUTES ----
async def log_audit(admin_id: str, admin_pseudo: str, action: str, target_type: str, target_id: str, details: str = ""):
    await db.audit_logs.insert_one({
        "id": str(uuid.uuid4()),
        "admin_id": admin_id,
        "admin_pseudo": admin_pseudo,
        "action": action,
        "target_type": target_type,
        "target_id": target_id,
        "details": details,
        "date": datetime.now(timezone.utc),
    })


@api_router.get("/admin/stats")
async def admin_stats(admin=Depends(require_admin)):
    users_count = await db.users.count_documents({})
    plugs_count = await db.plugs.count_documents({})
    reviews_count = await db.reviews.count_documents({})
    reports_count = await db.reports.count_documents({})
    reported_reviews = await db.reviews.count_documents({"reported": True})
    banned_users = await db.users.count_documents({"banned": True})
    return {
        "users": users_count,
        "plugs": plugs_count,
        "reviews": reviews_count,
        "reports": reports_count,
        "reported_reviews": reported_reviews,
        "banned_users": banned_users,
    }


@api_router.get("/admin/stats/extended")
async def admin_stats_extended(admin=Depends(require_admin)):
    # by category
    by_cat_cursor = db.plugs.aggregate([
        {"$group": {"_id": "$categorie", "count": {"$sum": 1}, "avg_rating": {"$avg": "$note_moyenne"}}},
        {"$sort": {"count": -1}},
    ])
    by_category = [{"category": d["_id"], "count": d["count"], "avg_rating": round(d.get("avg_rating") or 0, 2)} async for d in by_cat_cursor]

    # top contributors
    top_cursor = db.reviews.aggregate([
        {"$group": {"_id": "$user_id", "pseudo": {"$first": "$user_pseudo"}, "count": {"$sum": 1}}},
        {"$sort": {"count": -1}},
        {"$limit": 10},
    ])
    top_contributors = [{"user_id": d["_id"], "pseudo": d["pseudo"], "count": d["count"]} async for d in top_cursor]

    # last 7 days activity
    week_ago = datetime.now(timezone.utc) - timedelta(days=7)
    new_users_week = await db.users.count_documents({"created_at": {"$gte": week_ago}})
    new_reviews_week = await db.reviews.count_documents({"date": {"$gte": week_ago}})
    new_plugs_week = await db.plugs.count_documents({"created_at": {"$gte": week_ago}})

    admins_count = await db.users.count_documents({"is_admin": True})
    avg_rating_all = await db.plugs.aggregate([{"$group": {"_id": None, "avg": {"$avg": "$note_moyenne"}}}]).to_list(1)
    avg_global = round(avg_rating_all[0]["avg"], 2) if avg_rating_all else 0

    return {
        "by_category": by_category,
        "top_contributors": top_contributors,
        "new_users_week": new_users_week,
        "new_reviews_week": new_reviews_week,
        "new_plugs_week": new_plugs_week,
        "admins_count": admins_count,
        "avg_global_rating": avg_global,
    }


@api_router.get("/admin/users", response_model=List[UserPublic])
async def admin_list_users(q: Optional[str] = None, admin=Depends(require_admin)):
    query = {}
    if q:
        query = {"$or": [
            {"pseudo": {"$regex": q, "$options": "i"}},
            {"email": {"$regex": q, "$options": "i"}},
        ]}
    users = await db.users.find(query, {"_id": 0, "password": 0}).sort("created_at", -1).to_list(1000)
    return [UserPublic(**to_user_public(u)) for u in users]


@api_router.get("/admin/users/{user_id}/detail")
async def admin_user_detail(user_id: str, admin=Depends(require_admin)):
    user = await db.users.find_one({"id": user_id}, {"_id": 0, "password": 0})
    if not user:
        raise HTTPException(status_code=404, detail="Utilisateur introuvable")
    user_reviews = await db.reviews.find({"user_id": user_id}, {"_id": 0}).sort("date", -1).to_list(500)
    user_plugs = await db.plugs.find({"created_by": user_id}, {"_id": 0}).to_list(500)
    favs = user.get("favorites", [])
    fav_plugs = []
    if favs:
        fav_plugs = await db.plugs.find({"id": {"$in": favs}}, {"_id": 0}).to_list(500)
    return {
        "user": to_user_public(user),
        "reviews": user_reviews,
        "plugs_created": user_plugs,
        "favorites": fav_plugs,
        "stats": {
            "total_reviews": len(user_reviews),
            "total_plugs_created": len(user_plugs),
            "total_favorites": len(fav_plugs),
            "reported_reviews": sum(1 for r in user_reviews if r.get("reported")),
        },
    }


class AdminUserUpdate(BaseModel):
    pseudo: Optional[str] = None
    email: Optional[str] = None
    reputation: Optional[int] = None


@api_router.put("/admin/users/{user_id}")
async def admin_update_user(user_id: str, data: AdminUserUpdate, admin=Depends(require_admin)):
    user = await db.users.find_one({"id": user_id})
    if not user:
        raise HTTPException(status_code=404, detail="Utilisateur introuvable")
    update = {}
    if data.pseudo is not None:
        update["pseudo"] = data.pseudo
    if data.email is not None:
        update["email"] = data.email.lower()
    if data.reputation is not None:
        update["reputation"] = data.reputation
    if update:
        await db.users.update_one({"id": user_id}, {"$set": update})
    await log_audit(admin["id"], admin["pseudo"], "update", "user", user_id, str(update))
    updated = await db.users.find_one({"id": user_id}, {"_id": 0, "password": 0})
    return to_user_public(updated)


@api_router.post("/admin/users/{user_id}/reset-password")
async def admin_reset_password(user_id: str, admin=Depends(require_admin)):
    user = await db.users.find_one({"id": user_id})
    if not user:
        raise HTTPException(status_code=404, detail="Utilisateur introuvable")
    new_pwd = uuid.uuid4().hex[:10] + "!Aa"
    await db.users.update_one({"id": user_id}, {"$set": {"password": hash_password(new_pwd)}})
    await log_audit(admin["id"], admin["pseudo"], "reset_password", "user", user_id)
    return {"new_password": new_pwd, "message": "Mot de passe réinitialisé. Communique-le à l'utilisateur."}


@api_router.post("/admin/users/{user_id}/ban")
async def admin_ban_user(user_id: str, admin=Depends(require_admin)):
    user = await db.users.find_one({"id": user_id})
    if not user:
        raise HTTPException(status_code=404, detail="Utilisateur introuvable")
    if user.get("is_admin"):
        raise HTTPException(status_code=400, detail="Impossible de bannir un admin")
    new_state = not user.get("banned", False)
    await db.users.update_one({"id": user_id}, {"$set": {"banned": new_state}})
    await log_audit(admin["id"], admin["pseudo"], "ban" if new_state else "unban", "user", user_id)
    return {"banned": new_state}


@api_router.post("/admin/users/{user_id}/promote")
async def admin_promote_user(user_id: str, admin=Depends(require_admin)):
    user = await db.users.find_one({"id": user_id})
    if not user:
        raise HTTPException(status_code=404, detail="Utilisateur introuvable")
    new_state = not user.get("is_admin", False)
    await db.users.update_one({"id": user_id}, {"$set": {"is_admin": new_state}})
    await log_audit(admin["id"], admin["pseudo"], "promote" if new_state else "demote", "user", user_id)
    return {"is_admin": new_state}


@api_router.delete("/admin/users/{user_id}")
async def admin_delete_user(user_id: str, admin=Depends(require_admin)):
    user = await db.users.find_one({"id": user_id})
    if not user:
        raise HTTPException(status_code=404, detail="Utilisateur introuvable")
    if user.get("is_admin"):
        raise HTTPException(status_code=400, detail="Impossible de supprimer un admin")
    await db.reviews.delete_many({"user_id": user_id})
    await db.users.delete_one({"id": user_id})
    await log_audit(admin["id"], admin["pseudo"], "delete", "user", user_id, user.get("pseudo", ""))
    return {"ok": True}


@api_router.get("/admin/reviews", response_model=List[Review])
async def admin_list_reviews(reported_only: bool = False, q: Optional[str] = None, admin=Depends(require_admin)):
    query = {}
    if reported_only:
        query["reported"] = True
    if q:
        query["$or"] = [
            {"commentaire": {"$regex": q, "$options": "i"}},
            {"user_pseudo": {"$regex": q, "$options": "i"}},
        ]
    reviews = await db.reviews.find(query, {"_id": 0}).sort("date", -1).to_list(1000)
    return [Review(**r) for r in reviews]


class AdminReviewUpdate(BaseModel):
    note: Optional[int] = Field(default=None, ge=1, le=5)
    commentaire: Optional[str] = None
    reported: Optional[bool] = None


@api_router.put("/admin/reviews/{review_id}")
async def admin_update_review(review_id: str, data: AdminReviewUpdate, admin=Depends(require_admin)):
    review = await db.reviews.find_one({"id": review_id})
    if not review:
        raise HTTPException(status_code=404, detail="Avis introuvable")
    update = {k: v for k, v in data.dict().items() if v is not None}
    if update:
        await db.reviews.update_one({"id": review_id}, {"$set": update})
        if "note" in update:
            await recompute_plug_stats(review["plug_id"])
    await log_audit(admin["id"], admin["pseudo"], "update", "review", review_id, str(update))
    updated = await db.reviews.find_one({"id": review_id}, {"_id": 0})
    return Review(**updated)


@api_router.delete("/admin/reviews/{review_id}")
async def admin_delete_review(review_id: str, admin=Depends(require_admin)):
    review = await db.reviews.find_one({"id": review_id})
    if not review:
        raise HTTPException(status_code=404, detail="Avis introuvable")
    await db.reviews.delete_one({"id": review_id})
    await recompute_plug_stats(review["plug_id"])
    await log_audit(admin["id"], admin["pseudo"], "delete", "review", review_id)
    return {"ok": True}


@api_router.post("/admin/reviews/{review_id}/approve")
async def admin_approve_review(review_id: str, admin=Depends(require_admin)):
    await db.reviews.update_one({"id": review_id}, {"$set": {"reported": False}})
    await log_audit(admin["id"], admin["pseudo"], "approve", "review", review_id)
    return {"ok": True}


@api_router.post("/admin/reviews/bulk-delete")
async def admin_bulk_delete_reviews(ids: List[str], admin=Depends(require_admin)):
    if not ids:
        raise HTTPException(status_code=400, detail="Aucun ID fourni")
    reviews = await db.reviews.find({"id": {"$in": ids}}, {"_id": 0}).to_list(1000)
    plug_ids = list({r["plug_id"] for r in reviews})
    await db.reviews.delete_many({"id": {"$in": ids}})
    for pid in plug_ids:
        await recompute_plug_stats(pid)
    await log_audit(admin["id"], admin["pseudo"], "bulk_delete", "review", ",".join(ids[:5]), f"{len(ids)} reviews")
    return {"ok": True, "deleted": len(ids)}


@api_router.get("/admin/plugs", response_model=List[Plug])
async def admin_list_plugs(q: Optional[str] = None, admin=Depends(require_admin)):
    query = {}
    if q:
        query = {"$or": [
            {"nom": {"$regex": q, "$options": "i"}},
            {"adresse": {"$regex": q, "$options": "i"}},
        ]}
    plugs = await db.plugs.find(query, {"_id": 0}).sort("created_at", -1).to_list(1000)
    return [Plug(**p) for p in plugs]


class AdminPlugUpdate(BaseModel):
    nom: Optional[str] = None
    description: Optional[str] = None
    categorie: Optional[str] = None
    adresse: Optional[str] = None
    latitude: Optional[float] = None
    longitude: Optional[float] = None


@api_router.put("/admin/plugs/{plug_id}")
async def admin_update_plug(plug_id: str, data: AdminPlugUpdate, admin=Depends(require_admin)):
    plug = await db.plugs.find_one({"id": plug_id})
    if not plug:
        raise HTTPException(status_code=404, detail="Plug introuvable")
    update = {k: v for k, v in data.dict().items() if v is not None}
    if update:
        await db.plugs.update_one({"id": plug_id}, {"$set": update})
    await log_audit(admin["id"], admin["pseudo"], "update", "plug", plug_id, str(update))
    updated = await db.plugs.find_one({"id": plug_id}, {"_id": 0})
    return Plug(**updated)


@api_router.delete("/admin/plugs/{plug_id}")
async def admin_delete_plug(plug_id: str, admin=Depends(require_admin)):
    plug = await db.plugs.find_one({"id": plug_id})
    if not plug:
        raise HTTPException(status_code=404, detail="Plug introuvable")
    await db.plugs.delete_one({"id": plug_id})
    await db.reviews.delete_many({"plug_id": plug_id})
    await log_audit(admin["id"], admin["pseudo"], "delete", "plug", plug_id, plug.get("nom", ""))
    return {"ok": True}


@api_router.get("/admin/audit")
async def admin_audit_log(limit: int = 200, admin=Depends(require_admin)):
    logs = await db.audit_logs.find({}, {"_id": 0}).sort("date", -1).to_list(limit)
    return logs


@api_router.get("/admin/export/{kind}")
async def admin_export(kind: str, admin=Depends(require_admin)):
    if kind not in ["users", "plugs", "reviews", "reports", "audit"]:
        raise HTTPException(status_code=400, detail="Type inconnu")
    coll_map = {
        "users": db.users,
        "plugs": db.plugs,
        "reviews": db.reviews,
        "reports": db.reports,
        "audit": db.audit_logs,
    }
    projection = {"_id": 0}
    if kind == "users":
        projection["password"] = 0
    data = await coll_map[kind].find({}, projection).to_list(10000)
    # Convert datetime objects to strings
    def conv(o):
        if isinstance(o, dict):
            return {k: conv(v) for k, v in o.items()}
        if isinstance(o, list):
            return [conv(i) for i in o]
        if isinstance(o, datetime):
            return o.isoformat()
        return o
    await log_audit(admin["id"], admin["pseudo"], "export", kind, "all")
    return {"kind": kind, "count": len(data), "data": conv(data)}


@api_router.get("/admin/reports")
async def admin_list_reports(admin=Depends(require_admin)):
    reports = await db.reports.find({}, {"_id": 0}).sort("date", -1).to_list(1000)
    return reports


@api_router.delete("/admin/reports/{report_id}")
async def admin_delete_report(report_id: str, admin=Depends(require_admin)):
    await db.reports.delete_one({"id": report_id})
    return {"ok": True}


# ---- SEED ----
async def seed_data():
    count = await db.plugs.count_documents({})
    if count > 0:
        return
    logger.info("Seeding plugs data...")
    # Paris area sample plugs
    samples = [
        ("Streetwear Vintage Paris", "streetwear", "Friperie urbaine du Marais, pièces uniques et rares.", 48.8606, 2.3522, "12 rue de Rivoli, Paris"),
        ("Barber Shop Neon", "barber", "Coupes modernes et fades dans une ambiance néon.", 48.8738, 2.2950, "5 av. de la Grande Armée, Paris"),
        ("Tacos King Local", "food", "Les meilleurs tacos français du quartier.", 48.8534, 2.3488, "23 rue Saint-Antoine, Paris"),
        ("Tech Repair Express", "tech", "Réparation smartphones et consoles en 30min.", 48.8676, 2.3631, "8 bd Voltaire, Paris"),
        ("Auto Detailing Pro", "auto", "Nettoyage et détailing voiture haut de gamme.", 48.8809, 2.3553, "45 rue La Fayette, Paris"),
        ("Beauty Bar Studio", "beauty", "Manucure, soins et beauté express.", 48.8584, 2.2945, "10 av. de Suffren, Paris"),
        ("Fresh Fits 75", "streetwear", "Sneakers et streetwear premium.", 48.8650, 2.3771, "32 rue de Charonne, Paris"),
        ("Burger Joint Local", "food", "Burgers maison et frites artisanales.", 48.8721, 2.3478, "17 rue du Faubourg Montmartre, Paris"),
        ("Cuts & Co Barber", "barber", "Salon de coiffure homme tendance.", 48.8499, 2.3777, "9 rue Daumesnil, Paris"),
        ("Garage Custom 93", "auto", "Customisation auto et pneus.", 48.8910, 2.3650, "55 rue de Belleville, Paris"),
    ]
    now = datetime.now(timezone.utc)
    for nom, cat, desc, lat, lng, addr in samples:
        await db.plugs.insert_one({
            "id": str(uuid.uuid4()),
            "nom": nom,
            "description": desc,
            "latitude": lat,
            "longitude": lng,
            "categorie": cat,
            "adresse": addr,
            "photo": None,
            "note_moyenne": 0.0,
            "nb_avis": 0,
            "rapidite": 0.0,
            "qualite": 0.0,
            "prix": 0.0,
            "fiabilite": 0.0,
            "created_by": None,
            "created_at": now,
        })
    logger.info(f"Seeded {len(samples)} plugs")


# Include router
app.include_router(api_router)

app.add_middleware(
    CORSMiddleware,
    allow_credentials=True,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)

logging.basicConfig(level=logging.INFO, format='%(asctime)s - %(name)s - %(levelname)s - %(message)s')
logger = logging.getLogger(__name__)


async def seed_admin():
    admin_email = "admin@plugslocaux.com"
    existing = await db.users.find_one({"email": admin_email})
    if existing:
        # ensure flag is set
        if not existing.get("is_admin"):
            await db.users.update_one({"email": admin_email}, {"$set": {"is_admin": True}})
        return
    admin_doc = {
        "id": str(uuid.uuid4()),
        "email": admin_email,
        "pseudo": "admin",
        "password": hash_password("Admin2026!"),
        "photo": None,
        "reputation": 999,
        "favorites": [],
        "is_admin": True,
        "banned": False,
        "created_at": datetime.now(timezone.utc),
    }
    await db.users.insert_one(admin_doc)
    logger.info("Admin user seeded: admin@plugslocaux.com / Admin2026!")


@app.on_event("startup")
async def startup():
    await db.users.create_index("email", unique=True)
    await db.users.create_index("pseudo", unique=True)
    await db.plugs.create_index("categorie")
    await db.reviews.create_index("plug_id")
    await seed_data()
    await seed_admin()


@app.on_event("shutdown")
async def shutdown_db_client():
    client.close()
