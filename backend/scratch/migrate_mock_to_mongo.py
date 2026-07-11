import os
import json
import pymongo
from datetime import datetime
from bson import ObjectId

# Setup paths
BACKEND_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
MOCK_DB_FILE = os.path.join(BACKEND_DIR, "config", "mock_db_store.json")

print(f"Loading mock data from: {MOCK_DB_FILE}")

def deserialize_store(dct):
    if "__datetime__" in dct:
        return datetime.fromisoformat(dct["__datetime__"])
    if "__objectid__" in dct:
        return ObjectId(dct["__objectid__"])
    return dct

if not os.path.exists(MOCK_DB_FILE):
    print("Error: mock_db_store.json not found!")
    exit(1)

with open(MOCK_DB_FILE, "r") as f:
    mock_data = json.load(f, object_hook=deserialize_store)

# Connect to MongoDB
client = pymongo.MongoClient("mongodb://localhost:27017")
db = client.smart_classroom

print("Connected to MongoDB database 'smart_classroom'. Migrating data...")

for collection_name, docs in mock_data.items():
    if not docs:
        print(f"Skipping empty collection: {collection_name}")
        continue
    
    col = db[collection_name]
    # Drop existing to start clean, ensuring no duplicates
    col.drop()
    
    # Insert docs
    print(f"Inserting {len(docs)} documents into collection '{collection_name}'...")
    col.insert_many(docs)

print("\nMigration completed successfully! 🎉")
