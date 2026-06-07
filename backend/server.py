"""iTBS - Transport Billing System backend."""
from fastapi import FastAPI, APIRouter, HTTPException, Request
from dotenv import load_dotenv
from starlette.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient
import os
import logging
import uuid
from pathlib import Path
from pydantic import BaseModel, Field
from typing import List, Optional, Literal
from datetime import datetime, timezone, timedelta
import httpx

ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / ".env")

mongo_url = os.environ["MONGO_URL"]
client = AsyncIOMotorClient(mongo_url)
db = client[os.environ["DB_NAME"]]

app = FastAPI(title="iTBS API")
api_router = APIRouter(prefix="/api")

logging.basicConfig(level=logging.INFO, format="%(asctime)s - %(levelname)s - %(message)s")
logger = logging.getLogger(__name__)


# ============================================================================
# Models
# ============================================================================
def now_utc() -> datetime:
    return datetime.now(timezone.utc)


def new_id(prefix: str) -> str:
    return f"{prefix}_{uuid.uuid4().hex[:12]}"


class SessionRequest(BaseModel):
    session_id: str


class User(BaseModel):
    user_id: str
    email: str
    name: str
    picture: Optional[str] = None
    role: Literal["admin", "user"] = "user"
    company_name: Optional[str] = None
    company_address: Optional[str] = None
    company_gstin: Optional[str] = None
    company_phone: Optional[str] = None
    bill_prefix: Optional[str] = None
    created_at: datetime = Field(default_factory=now_utc)


class CustomerIn(BaseModel):
    name: str
    phone: Optional[str] = ""
    email: Optional[str] = ""
    address: Optional[str] = ""
    gstin: Optional[str] = ""


class Customer(CustomerIn):
    customer_id: str
    owner_id: str
    created_at: datetime


class ItemIn(BaseModel):
    description: str
    default_rate: float = 0.0
    hsn_code: Optional[str] = ""
    gst_percent: float = 0.0
    unit: Optional[str] = "Nos"


class Item(ItemIn):
    item_id: str
    owner_id: str
    created_at: datetime


class LineItem(BaseModel):
    description: str
    hsn_code: Optional[str] = ""
    quantity: float = 1
    rate: float = 0.0
    gst_percent: float = 0.0
    amount: float = 0.0  # quantity * rate (pre-tax)


class TransportDetails(BaseModel):
    vehicle_no: Optional[str] = ""
    lr_no: Optional[str] = ""
    from_location: Optional[str] = ""
    to_location: Optional[str] = ""
    weight: Optional[str] = ""
    freight_charges: float = 0.0
    freight_gst_percent: float = 5.0


class BillIn(BaseModel):
    customer_id: str
    bill_date: Optional[str] = None  # ISO date string
    transport: TransportDetails = Field(default_factory=TransportDetails)
    items: List[LineItem] = []
    notes: Optional[str] = ""


class Bill(BaseModel):
    bill_id: str
    bill_number: str
    owner_id: str
    customer_id: str
    customer_snapshot: dict
    bill_date: str
    transport: TransportDetails
    items: List[LineItem]
    subtotal: float
    gst_total: float
    freight_charges: float
    grand_total: float
    paid_amount: float = 0.0
    status: Literal["pending", "paid", "partial"] = "pending"
    notes: Optional[str] = ""
    created_at: datetime
    updated_at: datetime


class PaymentIn(BaseModel):
    amount: float
    method: Optional[str] = "cash"
    note: Optional[str] = ""


class CompanyUpdate(BaseModel):
    company_name: Optional[str] = None
    company_address: Optional[str] = None
    company_gstin: Optional[str] = None
    company_phone: Optional[str] = None
    bill_prefix: Optional[str] = None


# ============================================================================
# Auth helpers
# ============================================================================
async def get_current_user(request: Request) -> dict:
    auth = request.headers.get("Authorization", "")
    if not auth.startswith("Bearer "):
        raise HTTPException(status_code=401, detail="Missing bearer token")
    token = auth[7:].strip()
    if not token:
        raise HTTPException(status_code=401, detail="Invalid token")

    session = await db.user_sessions.find_one({"session_token": token}, {"_id": 0})
    if not session:
        raise HTTPException(status_code=401, detail="Session not found")

    exp = session.get("expires_at")
    if exp is not None and isinstance(exp, datetime):
        if exp.tzinfo is None:
            exp = exp.replace(tzinfo=timezone.utc)
        if exp < now_utc():
            raise HTTPException(status_code=401, detail="Session expired")

    user = await db.users.find_one({"user_id": session["user_id"]}, {"_id": 0})
    if not user:
        raise HTTPException(status_code=401, detail="User not found")
    return user


async def require_admin(request: Request) -> dict:
    user = await get_current_user(request)
    if user.get("role") != "admin":
        raise HTTPException(status_code=403, detail="Admin only")
    return user


def compute_bill_totals(items: List[LineItem], freight: float, freight_gst_percent: float = 0.0):
    subtotal = 0.0
    gst_total = 0.0
    enriched = []
    for li in items:
        amount = round(li.quantity * li.rate, 2)
        gst_amount = round(amount * (li.gst_percent or 0) / 100, 2)
        subtotal += amount
        gst_total += gst_amount
        enriched.append(LineItem(
            description=li.description,
            hsn_code=li.hsn_code or "",
            quantity=li.quantity,
            rate=li.rate,
            gst_percent=li.gst_percent or 0,
            amount=amount,
        ))
    freight_gst = round((freight or 0) * (freight_gst_percent or 0) / 100, 2)
    gst_total += freight_gst
    grand = round(subtotal + gst_total + (freight or 0), 2)
    return enriched, round(subtotal, 2), round(gst_total, 2), grand


# ============================================================================
# Auth routes
# ============================================================================
@api_router.post("/auth/session")
async def create_session(payload: SessionRequest):
    """Exchange Emergent session_id (from OAuth redirect) for a session_token,
    upsert user, and store session."""
    if not payload.session_id:
        raise HTTPException(status_code=400, detail="session_id required")

    async with httpx.AsyncClient(timeout=15) as hc:
        resp = await hc.get(
            "https://demobackend.emergentagent.com/auth/v1/env/oauth/session-data",
            headers={"X-Session-ID": payload.session_id},
        )
    if resp.status_code != 200:
        logger.warning("Emergent session lookup failed: %s %s", resp.status_code, resp.text)
        raise HTTPException(status_code=401, detail="Invalid session_id")

    data = resp.json()
    email = data.get("email")
    if not email:
        raise HTTPException(status_code=401, detail="Email missing from session")

    # Upsert user
    existing = await db.users.find_one({"email": email}, {"_id": 0})
    if existing:
        user_doc = existing
    else:
        # First user becomes admin automatically
        is_first = (await db.users.count_documents({})) == 0
        user_doc = User(
            user_id=new_id("user"),
            email=email,
            name=data.get("name") or email.split("@")[0],
            picture=data.get("picture"),
            role="admin" if is_first else "user",
        ).model_dump()
        await db.users.insert_one(user_doc)
        user_doc.pop("_id", None)

    session_token = data.get("session_token") or uuid.uuid4().hex
    await db.user_sessions.insert_one({
        "session_token": session_token,
        "user_id": user_doc["user_id"],
        "created_at": now_utc(),
        "expires_at": now_utc() + timedelta(days=7),
    })

    return {
        "session_token": session_token,
        "user": {
            "user_id": user_doc["user_id"],
            "email": user_doc["email"],
            "name": user_doc["name"],
            "picture": user_doc.get("picture"),
            "role": user_doc.get("role", "user"),
            "company_name": user_doc.get("company_name"),
            "company_address": user_doc.get("company_address"),
            "company_gstin": user_doc.get("company_gstin"),
            "company_phone": user_doc.get("company_phone"),
        },
    }


@api_router.get("/auth/me")
async def auth_me(request: Request):
    user = await get_current_user(request)
    user.pop("created_at", None)
    return {"user": user}


@api_router.post("/auth/logout")
async def auth_logout(request: Request):
    auth = request.headers.get("Authorization", "")
    if auth.startswith("Bearer "):
        token = auth[7:].strip()
        await db.user_sessions.delete_one({"session_token": token})
    return {"ok": True}


@api_router.put("/auth/company")
async def update_company(payload: CompanyUpdate, request: Request):
    user = await get_current_user(request)
    update = {k: v for k, v in payload.model_dump().items() if v is not None}
    if update:
        await db.users.update_one({"user_id": user["user_id"]}, {"$set": update})
    updated = await db.users.find_one({"user_id": user["user_id"]}, {"_id": 0})
    return {"user": updated}


# ============================================================================
# Customers
# ============================================================================
@api_router.get("/customers")
async def list_customers(request: Request):
    user = await get_current_user(request)
    docs = await db.customers.find({"owner_id": user["user_id"]}, {"_id": 0}).sort("created_at", -1).to_list(1000)
    return {"customers": docs}


@api_router.post("/customers")
async def create_customer(payload: CustomerIn, request: Request):
    user = await get_current_user(request)
    doc = {
        **payload.model_dump(),
        "customer_id": new_id("cust"),
        "owner_id": user["user_id"],
        "created_at": now_utc(),
    }
    await db.customers.insert_one(doc)
    doc.pop("_id", None)
    return {"customer": doc}


@api_router.put("/customers/{customer_id}")
async def update_customer(customer_id: str, payload: CustomerIn, request: Request):
    user = await get_current_user(request)
    res = await db.customers.update_one(
        {"customer_id": customer_id, "owner_id": user["user_id"]},
        {"$set": payload.model_dump()},
    )
    if res.matched_count == 0:
        raise HTTPException(status_code=404, detail="Customer not found")
    doc = await db.customers.find_one({"customer_id": customer_id}, {"_id": 0})
    return {"customer": doc}


@api_router.delete("/customers/{customer_id}")
async def delete_customer(customer_id: str, request: Request):
    user = await get_current_user(request)
    await db.customers.delete_one({"customer_id": customer_id, "owner_id": user["user_id"]})
    return {"ok": True}


@api_router.get("/customers/{customer_id}/bills")
async def customer_bills(customer_id: str, request: Request):
    user = await get_current_user(request)
    docs = await db.bills.find(
        {"customer_id": customer_id, "owner_id": user["user_id"]}, {"_id": 0}
    ).sort("created_at", -1).to_list(1000)
    return {"bills": docs}


# ============================================================================
# Items master
# ============================================================================
@api_router.get("/items")
async def list_items(request: Request):
    user = await get_current_user(request)
    docs = await db.items.find({"owner_id": user["user_id"]}, {"_id": 0}).sort("created_at", -1).to_list(1000)
    return {"items": docs}


@api_router.post("/items")
async def create_item(payload: ItemIn, request: Request):
    user = await get_current_user(request)
    doc = {
        **payload.model_dump(),
        "item_id": new_id("item"),
        "owner_id": user["user_id"],
        "created_at": now_utc(),
    }
    await db.items.insert_one(doc)
    doc.pop("_id", None)
    return {"item": doc}


@api_router.put("/items/{item_id}")
async def update_item(item_id: str, payload: ItemIn, request: Request):
    user = await get_current_user(request)
    res = await db.items.update_one(
        {"item_id": item_id, "owner_id": user["user_id"]},
        {"$set": payload.model_dump()},
    )
    if res.matched_count == 0:
        raise HTTPException(status_code=404, detail="Item not found")
    doc = await db.items.find_one({"item_id": item_id}, {"_id": 0})
    return {"item": doc}


@api_router.delete("/items/{item_id}")
async def delete_item(item_id: str, request: Request):
    user = await get_current_user(request)
    await db.items.delete_one({"item_id": item_id, "owner_id": user["user_id"]})
    return {"ok": True}


# ============================================================================
# Bills
# ============================================================================
async def _resolve_bill_prefix(user_doc: dict) -> str:
    """Return the effective bill prefix for a user.

    Priority:
      1. Explicit `bill_prefix` saved on the user (super-admin override).
      2. Derived from `company_name` — first alphanumeric word, uppercased,
         truncated to 6 chars (e.g. "Acme Transport" -> "ACME").
      3. Default "iTBS".
    """
    raw = (user_doc.get("bill_prefix") or "").strip()
    if raw:
        return raw
    name = (user_doc.get("company_name") or "").strip()
    if name:
        import re
        token = re.sub(r"[^A-Za-z0-9]+", "", name.split()[0])[:6]
        if token:
            return token.upper()
    return "iTBS"


async def _next_bill_number(owner_id: str) -> str:
    user_doc = await db.users.find_one({"user_id": owner_id}, {"_id": 0}) or {}
    prefix = await _resolve_bill_prefix(user_doc)
    count = await db.bills.count_documents({"owner_id": owner_id})
    return f"{prefix}-{(count + 1):04d}"


@api_router.get("/bills")
async def list_bills(request: Request, status: Optional[str] = None):
    user = await get_current_user(request)
    query = {"owner_id": user["user_id"]}
    if status and status != "all":
        query["status"] = status
    docs = await db.bills.find(query, {"_id": 0}).sort("created_at", -1).to_list(2000)
    return {"bills": docs}


@api_router.post("/bills")
async def create_bill(payload: BillIn, request: Request):
    user = await get_current_user(request)
    customer = await db.customers.find_one(
        {"customer_id": payload.customer_id, "owner_id": user["user_id"]}, {"_id": 0}
    )
    if not customer:
        raise HTTPException(status_code=404, detail="Customer not found")

    items, subtotal, gst_total, grand = compute_bill_totals(
        payload.items, payload.transport.freight_charges or 0, payload.transport.freight_gst_percent or 0
    )

    bill_doc = {
        "bill_id": new_id("bill"),
        "bill_number": await _next_bill_number(user["user_id"]),
        "owner_id": user["user_id"],
        "customer_id": payload.customer_id,
        "customer_snapshot": {
            "name": customer.get("name"),
            "phone": customer.get("phone"),
            "email": customer.get("email"),
            "address": customer.get("address"),
            "gstin": customer.get("gstin"),
        },
        "bill_date": payload.bill_date or now_utc().date().isoformat(),
        "transport": payload.transport.model_dump(),
        "items": [i.model_dump() for i in items],
        "subtotal": subtotal,
        "gst_total": gst_total,
        "freight_charges": payload.transport.freight_charges or 0.0,
        "grand_total": grand,
        "paid_amount": 0.0,
        "status": "pending",
        "notes": payload.notes or "",
        "created_at": now_utc(),
        "updated_at": now_utc(),
    }
    await db.bills.insert_one(bill_doc)
    bill_doc.pop("_id", None)
    return {"bill": bill_doc}


@api_router.get("/bills/{bill_id}")
async def get_bill(bill_id: str, request: Request):
    user = await get_current_user(request)
    doc = await db.bills.find_one(
        {"bill_id": bill_id, "owner_id": user["user_id"]}, {"_id": 0}
    )
    if not doc:
        raise HTTPException(status_code=404, detail="Bill not found")
    return {"bill": doc}


@api_router.put("/bills/{bill_id}")
async def update_bill(bill_id: str, payload: BillIn, request: Request):
    user = await get_current_user(request)
    existing = await db.bills.find_one({"bill_id": bill_id, "owner_id": user["user_id"]}, {"_id": 0})
    if not existing:
        raise HTTPException(status_code=404, detail="Bill not found")

    customer = await db.customers.find_one(
        {"customer_id": payload.customer_id, "owner_id": user["user_id"]}, {"_id": 0}
    )
    if not customer:
        raise HTTPException(status_code=404, detail="Customer not found")

    items, subtotal, gst_total, grand = compute_bill_totals(
        payload.items, payload.transport.freight_charges or 0, payload.transport.freight_gst_percent or 0
    )

    paid = existing.get("paid_amount", 0)
    status = "paid" if paid >= grand and grand > 0 else ("partial" if paid > 0 else "pending")

    update = {
        "customer_id": payload.customer_id,
        "customer_snapshot": {
            "name": customer.get("name"),
            "phone": customer.get("phone"),
            "email": customer.get("email"),
            "address": customer.get("address"),
            "gstin": customer.get("gstin"),
        },
        "bill_date": payload.bill_date or existing.get("bill_date"),
        "transport": payload.transport.model_dump(),
        "items": [i.model_dump() for i in items],
        "subtotal": subtotal,
        "gst_total": gst_total,
        "freight_charges": payload.transport.freight_charges or 0.0,
        "grand_total": grand,
        "status": status,
        "notes": payload.notes or "",
        "updated_at": now_utc(),
    }
    await db.bills.update_one({"bill_id": bill_id}, {"$set": update})
    doc = await db.bills.find_one({"bill_id": bill_id}, {"_id": 0})
    return {"bill": doc}


@api_router.delete("/bills/{bill_id}")
async def delete_bill(bill_id: str, request: Request):
    user = await get_current_user(request)
    await db.bills.delete_one({"bill_id": bill_id, "owner_id": user["user_id"]})
    return {"ok": True}


@api_router.post("/bills/{bill_id}/payments")
async def add_payment(bill_id: str, payload: PaymentIn, request: Request):
    user = await get_current_user(request)
    bill = await db.bills.find_one({"bill_id": bill_id, "owner_id": user["user_id"]}, {"_id": 0})
    if not bill:
        raise HTTPException(status_code=404, detail="Bill not found")
    new_paid = round(bill.get("paid_amount", 0) + payload.amount, 2)
    grand = bill.get("grand_total", 0)
    status = "paid" if new_paid >= grand and grand > 0 else ("partial" if new_paid > 0 else "pending")
    await db.bills.update_one(
        {"bill_id": bill_id},
        {"$set": {"paid_amount": new_paid, "status": status, "updated_at": now_utc()}},
    )
    await db.payments.insert_one({
        "payment_id": new_id("pay"),
        "bill_id": bill_id,
        "owner_id": user["user_id"],
        "amount": payload.amount,
        "method": payload.method or "cash",
        "note": payload.note or "",
        "created_at": now_utc(),
    })
    doc = await db.bills.find_one({"bill_id": bill_id}, {"_id": 0})
    return {"bill": doc}


# ============================================================================
# Dashboard
# ============================================================================
@api_router.get("/dashboard/stats")
async def dashboard_stats(request: Request):
    user = await get_current_user(request)
    owner_id = user["user_id"]

    bills = await db.bills.find({"owner_id": owner_id}, {"_id": 0}).to_list(5000)
    total_revenue = sum(b.get("paid_amount", 0) for b in bills)
    total_billed = sum(b.get("grand_total", 0) for b in bills)
    pending_amount = sum(
        max(b.get("grand_total", 0) - b.get("paid_amount", 0), 0) for b in bills
    )
    total_bills = len(bills)
    paid_count = sum(1 for b in bills if b.get("status") == "paid")
    pending_count = total_bills - paid_count

    # Current month
    now = now_utc()
    this_month_revenue = 0.0
    for b in bills:
        c = b.get("created_at")
        if isinstance(c, datetime):
            cc = c if c.tzinfo else c.replace(tzinfo=timezone.utc)
            if cc.year == now.year and cc.month == now.month:
                this_month_revenue += b.get("paid_amount", 0)

    recent = sorted(bills, key=lambda x: x.get("created_at") or now_utc(), reverse=True)[:5]
    customer_count = await db.customers.count_documents({"owner_id": owner_id})

    return {
        "total_revenue": round(total_revenue, 2),
        "total_billed": round(total_billed, 2),
        "pending_amount": round(pending_amount, 2),
        "this_month_revenue": round(this_month_revenue, 2),
        "total_bills": total_bills,
        "paid_count": paid_count,
        "pending_count": pending_count,
        "customer_count": customer_count,
        "recent_bills": recent,
    }


# ============================================================================
# Admin
# ============================================================================
@api_router.get("/admin/users")
async def admin_list_users(request: Request):
    await require_admin(request)
    docs = await db.users.find({}, {"_id": 0}).sort("created_at", -1).to_list(1000)
    return {"users": docs}


@api_router.put("/admin/users/{user_id}/role")
async def admin_set_role(user_id: str, payload: dict, request: Request):
    admin = await require_admin(request)
    role = payload.get("role")
    if role not in ("admin", "user"):
        raise HTTPException(status_code=400, detail="Invalid role")
    if user_id == admin["user_id"] and role != "admin":
        raise HTTPException(status_code=400, detail="Cannot demote yourself")
    res = await db.users.update_one({"user_id": user_id}, {"$set": {"role": role}})
    if res.matched_count == 0:
        raise HTTPException(status_code=404, detail="User not found")
    return {"ok": True}


@api_router.delete("/admin/users/{user_id}")
async def admin_delete_user(user_id: str, request: Request):
    admin = await require_admin(request)
    if user_id == admin["user_id"]:
        raise HTTPException(status_code=400, detail="Cannot delete yourself")
    await db.users.delete_one({"user_id": user_id})
    await db.user_sessions.delete_many({"user_id": user_id})
    return {"ok": True}


@api_router.get("/")
async def root():
    return {"message": "iTBS API", "version": "1.0.0"}


app.include_router(api_router)

app.add_middleware(
    CORSMiddleware,
    allow_credentials=True,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.on_event("startup")
async def on_startup():
    await db.users.create_index("email", unique=True)
    await db.users.create_index("user_id", unique=True)
    await db.user_sessions.create_index("session_token", unique=True)
    await db.user_sessions.create_index("user_id")
    await db.user_sessions.create_index("expires_at", expireAfterSeconds=0)
    await db.customers.create_index([("owner_id", 1), ("created_at", -1)])
    await db.items.create_index([("owner_id", 1), ("created_at", -1)])
    await db.bills.create_index([("owner_id", 1), ("created_at", -1)])
    logger.info("iTBS API started, indexes ensured.")


@app.on_event("shutdown")
async def on_shutdown():
    client.close()
