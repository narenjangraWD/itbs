"""Seed a test admin user + session token for automated testing.

Usage: python /app/backend/seed_test_user.py
"""
import asyncio
import os
import uuid
from datetime import datetime, timezone, timedelta
from pathlib import Path
from dotenv import load_dotenv
from motor.motor_asyncio import AsyncIOMotorClient

ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / ".env")

TEST_EMAIL = "test_admin@itbs.local"
TEST_TOKEN = "itbs_test_token_admin_0001"
TEST_USER_ID = "user_testadmin0001"


async def main():
    client = AsyncIOMotorClient(os.environ["MONGO_URL"])
    db = client[os.environ["DB_NAME"]]

    now = datetime.now(timezone.utc)

    # Upsert user
    user_doc = {
        "user_id": TEST_USER_ID,
        "email": TEST_EMAIL,
        "name": "Test Admin",
        "picture": None,
        "role": "admin",
        "company_name": "iTBS Test Transport Co.",
        "company_address": "123 Test Road, Test City",
        "company_gstin": "29ABCDE1234F1Z5",
        "company_phone": "+91 9000000000",
        "created_at": now,
    }
    await db.users.update_one(
        {"email": TEST_EMAIL},
        {"$set": user_doc},
        upsert=True,
    )

    # Upsert session token
    await db.user_sessions.update_one(
        {"session_token": TEST_TOKEN},
        {
            "$set": {
                "session_token": TEST_TOKEN,
                "user_id": TEST_USER_ID,
                "created_at": now,
                "expires_at": now + timedelta(days=365),
            }
        },
        upsert=True,
    )
    print(f"Seeded test admin user: {TEST_EMAIL}")
    print(f"Session token: {TEST_TOKEN}")
    print(f"User ID: {TEST_USER_ID}")
    client.close()


if __name__ == "__main__":
    asyncio.run(main())
