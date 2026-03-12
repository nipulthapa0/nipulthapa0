from fastapi import FastAPI, APIRouter, HTTPException, Query, Header
from dotenv import load_dotenv
from starlette.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient
import os
import logging
from pathlib import Path
from pydantic import BaseModel, Field
from typing import List, Literal, Optional
import uuid
from datetime import datetime, timezone, timedelta
from math import radians, sin, cos, sqrt, atan2
import hashlib
import secrets


ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / '.env')

# MongoDB connection
mongo_url = os.environ['MONGO_URL']
client = AsyncIOMotorClient(mongo_url)
db = client[os.environ['DB_NAME']]

# Create the main app without a prefix
app = FastAPI()

# Create a router with the /api prefix
api_router = APIRouter(prefix="/api")

cors_origins = [
    origin.strip()
    for origin in os.environ.get("CORS_ORIGINS", "*").split(",")
    if origin.strip()
]


WORKER_CATEGORIES = [
    "carpenter",
    "plumber",
    "electrician",
    "painter",
    "laborer",
    "mason",
]


def iso_now() -> str:
    return datetime.now(timezone.utc).isoformat()


def haversine_km(lat1: float, lon1: float, lat2: float, lon2: float) -> float:
    earth_radius_km = 6371
    d_lat = radians(lat2 - lat1)
    d_lon = radians(lon2 - lon1)
    lat1 = radians(lat1)
    lat2 = radians(lat2)

    a = sin(d_lat / 2) ** 2 + cos(lat1) * cos(lat2) * sin(d_lon / 2) ** 2
    c = 2 * atan2(sqrt(a), sqrt(1 - a))
    return earth_radius_km * c


class StatusCheck(BaseModel):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    client_name: str
    timestamp: str = Field(default_factory=iso_now)

class StatusCheckCreate(BaseModel):
    client_name: str


class Category(BaseModel):
    id: str
    label: str


class Worker(BaseModel):
    id: str
    name: str
    category: str
    city: str
    latitude: float
    longitude: float
    verified: bool
    rating: float
    reviews_count: int
    completed_jobs: int
    phone: str
    whatsapp: str
    experience_years: int
    hourly_rate: int
    bio: str
    distance_km: Optional[float] = None


class Review(BaseModel):
    id: str
    worker_id: str
    reviewer_name: str
    rating: int
    comment: str
    created_at: str


class JobRequestCreate(BaseModel):
    worker_id: str
    customer_name: str
    phone: str
    city: str
    address: str
    job_details: str
    preferred_date: str
    budget: str


class JobRequest(BaseModel):
    id: str
    worker_id: str
    customer_id: Optional[str] = None
    customer_name: str
    phone: str
    city: str
    address: str
    job_details: str
    preferred_date: str
    budget: str
    status: Literal["pending", "accepted", "completed"]
    created_at: str


class ChatMessageCreate(BaseModel):
    sender_name: str
    sender_type: Literal["customer", "worker"] = "customer"
    message: str


class ChatMessage(BaseModel):
    id: str
    worker_id: str
    sender_name: str
    sender_type: Literal["customer", "worker"]
    message: str
    created_at: str


class CustomerPublic(BaseModel):
    id: str
    name: str
    email: str
    phone: str
    created_at: str


class CustomerRegisterCreate(BaseModel):
    name: str
    email: str
    phone: str
    password: str


class CustomerPasswordLogin(BaseModel):
    identifier: str
    password: str


class CustomerOtpRequest(BaseModel):
    phone: str


class CustomerOtpVerify(BaseModel):
    phone: str
    otp: str


class CustomerAuthResponse(BaseModel):
    token: str
    customer: CustomerPublic


class OtpRequestResponse(BaseModel):
    message: str
    otp_preview: str
    expires_at: str


class EmployeeSignupCreate(BaseModel):
    full_name: str
    email: str
    password: str
    phone: str
    category: str
    city: str
    experience_years: int
    id_proof_number: str
    profile_photo_base64: str
    skills: List[str]
    hourly_rate: int
    service_area: str


class EmployeeSignupResponse(BaseModel):
    id: str
    full_name: str
    email: str
    phone: str
    category: str
    city: str
    experience_years: int
    id_proof_number: str
    profile_photo_base64: str
    skills: List[str]
    hourly_rate: int
    service_area: str
    status: Literal["pending_approval", "approved"]
    verification_badge: Literal["unverified", "verified"]
    verified: bool
    created_at: str


class MessageResponse(BaseModel):
    message: str


def normalize_email(value: str) -> str:
    return value.strip().lower()


def make_password_hash(password: str) -> str:
    salt = secrets.token_hex(8)
    digest = hashlib.sha256(f"{salt}:{password}".encode()).hexdigest()
    return f"{salt}${digest}"


def verify_password(password: str, password_hash: str) -> bool:
    if "$" not in password_hash:
        return False
    salt, digest = password_hash.split("$", maxsplit=1)
    return hashlib.sha256(f"{salt}:{password}".encode()).hexdigest() == digest


async def create_customer_session(customer_id: str) -> str:
    token = secrets.token_urlsafe(32)
    await db.customer_sessions.insert_one(
        {
            "id": str(uuid.uuid4()),
            "token": token,
            "customer_id": customer_id,
            "created_at": iso_now(),
        }
    )
    return token


def parse_bearer_token(authorization: Optional[str]) -> Optional[str]:
    if not authorization:
        return None
    value = authorization.strip()
    if value.lower().startswith("bearer "):
        return value.split(" ", maxsplit=1)[1].strip()
    return value


async def get_customer_by_authorization(authorization: Optional[str]) -> Optional[dict]:
    token = parse_bearer_token(authorization)
    if not token:
        return None
    session = await db.customer_sessions.find_one({"token": token}, {"_id": 0})
    if not session:
        return None
    customer = await db.customers.find_one({"id": session["customer_id"]}, {"_id": 0, "password_hash": 0})
    return customer


async def require_customer(authorization: Optional[str]) -> dict:
    customer = await get_customer_by_authorization(authorization)
    if not customer:
        raise HTTPException(status_code=401, detail="Customer login required")
    return customer


async def seed_data_if_needed():
    workers_count = await db.workers.count_documents({})
    if workers_count > 0:
        return

    workers = [
        {
            "id": "w-carp-1",
            "name": "Ravi Carpenter",
            "category": "carpenter",
            "city": "Bengaluru",
            "latitude": 12.9716,
            "longitude": 77.5946,
            "verified": True,
            "rating": 4.8,
            "reviews_count": 124,
            "completed_jobs": 310,
            "phone": "9876543210",
            "whatsapp": "9876543210",
            "experience_years": 9,
            "hourly_rate": 650,
            "bio": "Custom furniture, wardrobes, and wooden repairs with clean finishing.",
        },
        {
            "id": "w-plumb-1",
            "name": "Imran Plumber",
            "category": "plumber",
            "city": "Bengaluru",
            "latitude": 12.9352,
            "longitude": 77.6245,
            "verified": True,
            "rating": 4.7,
            "reviews_count": 98,
            "completed_jobs": 255,
            "phone": "9898989898",
            "whatsapp": "9898989898",
            "experience_years": 11,
            "hourly_rate": 550,
            "bio": "Leak fixes, bathroom fittings, and emergency pipeline maintenance.",
        },
        {
            "id": "w-elec-1",
            "name": "Sandeep Electrician",
            "category": "electrician",
            "city": "Bengaluru",
            "latitude": 12.9279,
            "longitude": 77.6271,
            "verified": True,
            "rating": 4.9,
            "reviews_count": 143,
            "completed_jobs": 420,
            "phone": "9123456780",
            "whatsapp": "9123456780",
            "experience_years": 12,
            "hourly_rate": 700,
            "bio": "Safe wiring, switchboard upgrades, inverter and appliance setup.",
        },
        {
            "id": "w-paint-1",
            "name": "Arun Painter",
            "category": "painter",
            "city": "Mysuru",
            "latitude": 12.2958,
            "longitude": 76.6394,
            "verified": False,
            "rating": 4.4,
            "reviews_count": 63,
            "completed_jobs": 130,
            "phone": "9988776655",
            "whatsapp": "9988776655",
            "experience_years": 7,
            "hourly_rate": 500,
            "bio": "Interior/exterior painting with texture and waterproof coating options.",
        },
        {
            "id": "w-mason-1",
            "name": "Prakash Mason",
            "category": "mason",
            "city": "Chennai",
            "latitude": 13.0827,
            "longitude": 80.2707,
            "verified": True,
            "rating": 4.6,
            "reviews_count": 76,
            "completed_jobs": 210,
            "phone": "9001122334",
            "whatsapp": "9001122334",
            "experience_years": 10,
            "hourly_rate": 600,
            "bio": "Brickwork, tile laying, and structural repair for homes and shops.",
        },
        {
            "id": "w-labor-1",
            "name": "Mahesh Labor Team",
            "category": "laborer",
            "city": "Hyderabad",
            "latitude": 17.3850,
            "longitude": 78.4867,
            "verified": True,
            "rating": 4.5,
            "reviews_count": 54,
            "completed_jobs": 188,
            "phone": "9445566778",
            "whatsapp": "9445566778",
            "experience_years": 8,
            "hourly_rate": 450,
            "bio": "House shifting, loading/unloading, and helper support for construction.",
        },
    ]
    await db.workers.insert_many(workers)

    reviews = [
        {
            "id": str(uuid.uuid4()),
            "worker_id": "w-carp-1",
            "reviewer_name": "Nisha",
            "rating": 5,
            "comment": "Very professional and clean woodwork.",
            "created_at": iso_now(),
        },
        {
            "id": str(uuid.uuid4()),
            "worker_id": "w-carp-1",
            "reviewer_name": "Karthik",
            "rating": 4,
            "comment": "On-time and good quality finish.",
            "created_at": iso_now(),
        },
        {
            "id": str(uuid.uuid4()),
            "worker_id": "w-elec-1",
            "reviewer_name": "Meera",
            "rating": 5,
            "comment": "Solved wiring issue quickly and safely.",
            "created_at": iso_now(),
        },
    ]
    await db.reviews.insert_many(reviews)

# Add your routes to the router instead of directly to app
@api_router.get("/")
async def root():
    return {"message": "Trusted Workers API is live"}

@api_router.post("/status", response_model=StatusCheck)
async def create_status_check(input: StatusCheckCreate):
    status_obj = StatusCheck(client_name=input.client_name)
    _ = await db.status_checks.insert_one(status_obj.model_dump())
    return status_obj

@api_router.get("/status", response_model=List[StatusCheck])
async def get_status_checks():
    status_checks = await db.status_checks.find({}, {"_id": 0}).to_list(1000)
    return [StatusCheck(**status_check) for status_check in status_checks]


@api_router.get("/categories", response_model=List[Category])
async def get_categories():
    return [Category(id=item, label=item.title()) for item in WORKER_CATEGORIES]


@api_router.get("/workers", response_model=List[Worker])
async def get_workers(
    category: Optional[str] = None,
    city: Optional[str] = None,
    search: Optional[str] = None,
    lat: Optional[float] = None,
    lng: Optional[float] = None,
    radius_km: float = Query(default=20, ge=1, le=100),
    verified_only: bool = False,
):
    query_filter = {}
    if category and category != "all":
        query_filter["category"] = category.lower()
    if city:
        query_filter["city"] = {"$regex": city, "$options": "i"}
    if search:
        query_filter["name"] = {"$regex": search, "$options": "i"}
    if verified_only:
        query_filter["verified"] = True

    workers = await db.workers.find(query_filter, {"_id": 0}).to_list(200)
    worker_models: List[Worker] = [Worker(**w) for w in workers]

    if lat is not None and lng is not None:
        filtered_workers = []
        for worker in worker_models:
            distance = haversine_km(lat, lng, worker.latitude, worker.longitude)
            if distance <= radius_km:
                worker.distance_km = round(distance, 1)
                filtered_workers.append(worker)
        worker_models = filtered_workers

    worker_models.sort(
        key=lambda w: (w.verified, w.rating, w.completed_jobs),
        reverse=True,
    )
    return worker_models


@api_router.get("/workers/{worker_id}", response_model=Worker)
async def get_worker(worker_id: str):
    worker = await db.workers.find_one({"id": worker_id}, {"_id": 0})
    if not worker:
        raise HTTPException(status_code=404, detail="Worker not found")
    return Worker(**worker)


@api_router.get("/workers/{worker_id}/reviews", response_model=List[Review])
async def get_worker_reviews(worker_id: str):
    reviews = await db.reviews.find({"worker_id": worker_id}, {"_id": 0}).to_list(200)
    reviews.sort(key=lambda item: item.get("created_at", ""), reverse=True)
    return [Review(**review) for review in reviews]


@api_router.post("/workers/{worker_id}/chat", response_model=ChatMessage)
async def create_worker_chat_message(worker_id: str, payload: ChatMessageCreate):
    worker = await db.workers.find_one({"id": worker_id}, {"_id": 0})
    if not worker:
        raise HTTPException(status_code=404, detail="Worker not found")

    chat_message = ChatMessage(
        id=str(uuid.uuid4()),
        worker_id=worker_id,
        sender_name=payload.sender_name,
        sender_type=payload.sender_type,
        message=payload.message,
        created_at=iso_now(),
    )
    await db.chat_messages.insert_one(chat_message.model_dump())
    return chat_message


@api_router.get("/workers/{worker_id}/chat", response_model=List[ChatMessage])
async def get_worker_chat_messages(worker_id: str):
    messages = await db.chat_messages.find(
        {"worker_id": worker_id},
        {"_id": 0},
    ).to_list(500)
    messages.sort(key=lambda item: item.get("created_at", ""))
    return [ChatMessage(**message) for message in messages]


@api_router.post("/job-requests", response_model=JobRequest)
async def create_job_request(
    payload: JobRequestCreate,
    authorization: Optional[str] = Header(default=None),
):
    worker = await db.workers.find_one({"id": payload.worker_id}, {"_id": 0})
    if not worker:
        raise HTTPException(status_code=404, detail="Worker not found")

    customer = await get_customer_by_authorization(authorization)

    job_request = JobRequest(
        id=str(uuid.uuid4()),
        worker_id=payload.worker_id,
        customer_id=customer["id"] if customer else None,
        customer_name=payload.customer_name,
        phone=payload.phone,
        city=payload.city,
        address=payload.address,
        job_details=payload.job_details,
        preferred_date=payload.preferred_date,
        budget=payload.budget,
        status="pending",
        created_at=iso_now(),
    )
    await db.job_requests.insert_one(job_request.model_dump())
    return job_request


@api_router.get("/job-requests", response_model=List[JobRequest])
async def get_job_requests(
    phone: Optional[str] = None,
    authorization: Optional[str] = Header(default=None),
):
    customer = await get_customer_by_authorization(authorization)
    query_filter = {}
    if customer:
        query_filter["customer_id"] = customer["id"]
    elif phone:
        query_filter["phone"] = phone

    requests = await db.job_requests.find(query_filter, {"_id": 0}).to_list(500)
    requests.sort(key=lambda item: item.get("created_at", ""), reverse=True)
    return [JobRequest(**item) for item in requests]


@api_router.post("/auth/customer/register", response_model=CustomerAuthResponse)
async def customer_register(payload: CustomerRegisterCreate):
    email = normalize_email(payload.email)
    existing = await db.customers.find_one(
        {
            "$or": [
                {"email": email},
                {"phone": payload.phone},
            ]
        },
        {"_id": 0},
    )
    if existing:
        raise HTTPException(status_code=409, detail="Customer already exists")

    customer = CustomerPublic(
        id=str(uuid.uuid4()),
        name=payload.name.strip(),
        email=email,
        phone=payload.phone.strip(),
        created_at=iso_now(),
    )
    customer_doc = customer.model_dump()
    customer_doc["password_hash"] = make_password_hash(payload.password)
    await db.customers.insert_one(customer_doc)

    token = await create_customer_session(customer.id)
    return CustomerAuthResponse(token=token, customer=customer)


@api_router.post("/auth/customer/login/password", response_model=CustomerAuthResponse)
async def customer_login_password(payload: CustomerPasswordLogin):
    identifier = payload.identifier.strip().lower()
    customer_doc = await db.customers.find_one(
        {
            "$or": [
                {"email": identifier},
                {"phone": identifier},
            ]
        },
        {"_id": 0},
    )
    if not customer_doc:
        raise HTTPException(status_code=404, detail="Customer not found")

    if not verify_password(payload.password, customer_doc.get("password_hash", "")):
        raise HTTPException(status_code=401, detail="Invalid credentials")

    token = await create_customer_session(customer_doc["id"])
    customer = CustomerPublic(**{k: v for k, v in customer_doc.items() if k != "password_hash"})
    return CustomerAuthResponse(token=token, customer=customer)


@api_router.post("/auth/customer/request-otp", response_model=OtpRequestResponse)
async def customer_request_otp(payload: CustomerOtpRequest):
    customer = await db.customers.find_one({"phone": payload.phone.strip()}, {"_id": 0})
    if not customer:
        raise HTTPException(status_code=404, detail="Customer not found for this phone")

    otp = str(secrets.randbelow(900000) + 100000)
    expires_at = datetime.now(timezone.utc) + timedelta(minutes=10)
    await db.customer_otps.update_one(
        {"phone": payload.phone.strip()},
        {
            "$set": {
                "id": str(uuid.uuid4()),
                "phone": payload.phone.strip(),
                "otp": otp,
                "expires_at": expires_at.isoformat(),
                "created_at": iso_now(),
            }
        },
        upsert=True,
    )
    return OtpRequestResponse(
        message="OTP generated. Use otp_preview for current build.",
        otp_preview=otp,
        expires_at=expires_at.isoformat(),
    )


@api_router.post("/auth/customer/verify-otp", response_model=CustomerAuthResponse)
async def customer_verify_otp(payload: CustomerOtpVerify):
    otp_doc = await db.customer_otps.find_one({"phone": payload.phone.strip()}, {"_id": 0})
    if not otp_doc:
        raise HTTPException(status_code=404, detail="No OTP found for phone")

    if otp_doc["otp"] != payload.otp.strip():
        raise HTTPException(status_code=401, detail="Invalid OTP")

    expires_at = datetime.fromisoformat(otp_doc["expires_at"])
    if expires_at < datetime.now(timezone.utc):
        raise HTTPException(status_code=401, detail="OTP expired")

    customer_doc = await db.customers.find_one({"phone": payload.phone.strip()}, {"_id": 0})
    if not customer_doc:
        raise HTTPException(status_code=404, detail="Customer not found")

    await db.customer_otps.delete_one({"phone": payload.phone.strip()})
    token = await create_customer_session(customer_doc["id"])
    customer = CustomerPublic(**{k: v for k, v in customer_doc.items() if k != "password_hash"})
    return CustomerAuthResponse(token=token, customer=customer)


@api_router.get("/auth/customer/me", response_model=CustomerPublic)
async def customer_me(authorization: Optional[str] = Header(default=None)):
    customer = await require_customer(authorization)
    return CustomerPublic(**customer)


@api_router.post("/employee-signup", response_model=EmployeeSignupResponse)
async def employee_signup(payload: EmployeeSignupCreate):
    email = normalize_email(payload.email)
    existing = await db.employee_signups.find_one(
        {
            "$or": [
                {"email": email},
                {"phone": payload.phone.strip()},
            ]
        },
        {"_id": 0},
    )
    if existing:
        raise HTTPException(status_code=409, detail="Employee signup already exists")

    employee = EmployeeSignupResponse(
        id=str(uuid.uuid4()),
        full_name=payload.full_name.strip(),
        email=email,
        phone=payload.phone.strip(),
        category=payload.category.strip().lower(),
        city=payload.city.strip(),
        experience_years=payload.experience_years,
        id_proof_number=payload.id_proof_number.strip(),
        profile_photo_base64=payload.profile_photo_base64.strip(),
        skills=[item.strip() for item in payload.skills if item.strip()],
        hourly_rate=payload.hourly_rate,
        service_area=payload.service_area.strip(),
        status="pending_approval",
        verification_badge="unverified",
        verified=False,
        created_at=iso_now(),
    )
    employee_doc = employee.model_dump()
    employee_doc["password_hash"] = make_password_hash(payload.password)
    await db.employee_signups.insert_one(employee_doc)
    return employee


@api_router.post("/favorites/{worker_id}", response_model=MessageResponse)
async def add_favorite_worker(
    worker_id: str,
    authorization: Optional[str] = Header(default=None),
):
    customer = await require_customer(authorization)
    worker = await db.workers.find_one({"id": worker_id}, {"_id": 0})
    if not worker:
        raise HTTPException(status_code=404, detail="Worker not found")

    existing = await db.favorites.find_one(
        {
            "customer_id": customer["id"],
            "worker_id": worker_id,
        },
        {"_id": 0},
    )
    if existing:
        return MessageResponse(message="Already in favorites")

    await db.favorites.insert_one(
        {
            "id": str(uuid.uuid4()),
            "customer_id": customer["id"],
            "worker_id": worker_id,
            "created_at": iso_now(),
        }
    )
    return MessageResponse(message="Added to favorites")


@api_router.delete("/favorites/{worker_id}", response_model=MessageResponse)
async def remove_favorite_worker(
    worker_id: str,
    authorization: Optional[str] = Header(default=None),
):
    customer = await require_customer(authorization)
    await db.favorites.delete_one(
        {
            "customer_id": customer["id"],
            "worker_id": worker_id,
        }
    )
    return MessageResponse(message="Removed from favorites")


@api_router.get("/favorites", response_model=List[Worker])
async def get_favorite_workers(authorization: Optional[str] = Header(default=None)):
    customer = await require_customer(authorization)
    favorites = await db.favorites.find(
        {"customer_id": customer["id"]},
        {"_id": 0},
    ).to_list(300)
    worker_ids = [item["worker_id"] for item in favorites]
    if not worker_ids:
        return []

    workers = await db.workers.find({"id": {"$in": worker_ids}}, {"_id": 0}).to_list(300)
    worker_map = {item["id"]: item for item in workers}
    ordered = [worker_map[wid] for wid in worker_ids if wid in worker_map]
    return [Worker(**item) for item in ordered]

# Include the router in the main app
app.include_router(api_router)

app.add_middleware(
    CORSMiddleware,
    allow_credentials=True,
    allow_origins=cors_origins,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Configure logging
logging.basicConfig(
    level=logging.INFO,
    format='%(asctime)s - %(name)s - %(levelname)s - %(message)s'
)
logger = logging.getLogger(__name__)


@app.on_event("startup")
async def startup_seed_data():
    await seed_data_if_needed()

@app.on_event("shutdown")
async def shutdown_db_client():
    client.close()
