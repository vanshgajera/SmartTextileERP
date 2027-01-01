import os
from pymongo import MongoClient
from dotenv import load_dotenv

load_dotenv()

MONGO_URI = os.getenv("MONGO_URI")
DB_NAME = os.getenv("DB_NAME", "smart_textile_erp")

_client = None


def get_client() -> MongoClient:
    global _client
    if _client is None:
        if not MONGO_URI:
            raise RuntimeError("MONGO_URI environment variable is required (MongoDB Atlas connection string).")
        _client = MongoClient(MONGO_URI, serverSelectionTimeoutMS=5000)
    return _client


def get_db():
    return get_client()[DB_NAME]


def check_connection() -> dict:
    try:
        client = get_client()
        client.admin.command("ping")
        db = get_db()
        return {
            "connected": True,
            "database": DB_NAME,
            "collections": sorted(db.list_collection_names()),
        }
    except Exception as exc:
        return {"connected": False, "database": DB_NAME, "error": str(exc)}
