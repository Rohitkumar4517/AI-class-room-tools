import os
import pymongo
from pymongo.errors import ConnectionFailure
from motor.motor_asyncio import AsyncIOMotorClient
from dotenv import load_dotenv

load_dotenv()

MONGO_URL = os.environ.get("MONGO_URL", "mongodb://localhost:27017")

# Try to connect with a short selection timeout to check if MongoDB is active
try:
    host_url = MONGO_URL.split("?")[0] if "?" in MONGO_URL else MONGO_URL
    # We use a short serverSelectionTimeoutMS of 800ms to fail fast if local MongoDB is down
    test_client = pymongo.MongoClient(host_url, serverSelectionTimeoutMS=800)
    test_client.admin.command('ping')
    use_mock = False
    print("\033[92m--- CONNECTED TO MONGODB SUCCESSFULLY ---\033[0m")
except Exception as e:
    use_mock = True
    print(f"\033[93m--- MONGODB CONNECTION FAILED ({e}), FALLING BACK TO IN-MEMORY DATABASE ---\033[0m")

if not use_mock:
    client = AsyncIOMotorClient(MONGO_URL)
    database = client.smart_classroom
    
    users_collection              = database.get_collection("users")
    attendance_collection         = database.get_collection("attendance")
    notes_collection              = database.get_collection("notes")
    quizzes_collection            = database.get_collection("quizzes")
    quiz_submissions_collection   = database.get_collection("quiz_submissions")
    chat_sessions_collection      = database.get_collection("chat_sessions")
else:
    # ── FILE-PERSISTED DATABASE FALLBACK FOR DEVELOPMENT ─────────────────
    import json
    from datetime import datetime
    from bson import ObjectId

    FALLBACK_DIR = os.path.dirname(os.path.abspath(__file__))
    FALLBACK_FILE = os.path.join(FALLBACK_DIR, "mock_db_store.json")

    def serialize_store(obj):
        if isinstance(obj, datetime):
            return {"__datetime__": obj.isoformat()}
        if isinstance(obj, ObjectId):
            return {"__objectid__": str(obj)}
        raise TypeError(f"Type {type(obj)} not serializable")

    def deserialize_store(dct):
        if "__datetime__" in dct:
            return datetime.fromisoformat(dct["__datetime__"])
        if "__objectid__" in dct:
            return ObjectId(dct["__objectid__"])
        return dct

    def load_all_stores() -> dict:
        if os.path.exists(FALLBACK_FILE):
            try:
                with open(FALLBACK_FILE, "r") as f:
                    data = json.load(f)
                    return json.loads(json.dumps(data), object_hook=deserialize_store)
            except Exception as e:
                print(f"Error loading mock DB: {e}")
        return {}

    def save_all_stores(all_data: dict):
        try:
            with open(FALLBACK_FILE, "w") as f:
                json.dump(all_data, f, default=serialize_store, indent=2)
        except Exception as e:
            print(f"Error saving mock DB: {e}")

    class MockResult:
        def __init__(self, inserted_id=None, modified_count=1, deleted_count=1):
            self.inserted_id = inserted_id
            self.modified_count = modified_count
            self.deleted_count = deleted_count

    class MockCursor:
        def __init__(self, data):
            self._data = data
            self._sort_key = None
            self._sort_direction = 1

        def sort(self, key, direction=-1):
            self._sort_key = key
            self._sort_direction = direction
            return self

        async def to_list(self, length=None):
            data = self._data
            if self._sort_key:
                rev = self._sort_direction == -1
                data = sorted(data, key=lambda x: str(x.get(self._sort_key) or ""), reverse=rev)
            if length:
                data = data[:length]
            return data

    class MockCollection:
        def __init__(self, name):
            self.name = name
            self.store = []

        def _matches(self, doc, query):
            if not query:
                return True
            for k, v in query.items():
                if k == "$or":
                    # v is a list of sub-queries; at least one must match
                    if not any(self._matches(doc, sub) for sub in v):
                        return False
                elif k == "_id":
                    if str(doc.get("_id")) != str(v):
                        return False
                elif isinstance(v, dict):
                    val = doc.get(k)
                    if "$exists" in v:
                        key_present = k in doc and doc[k] is not None
                        if v["$exists"] and not key_present:
                            return False
                        if not v["$exists"] and key_present:
                            return False
                    if "$gte" in v:
                        if not val or val < v["$gte"]:
                            return False
                    if "$in" in v:
                        if not val or val not in v["$in"]:
                            return False
                    if "$ne" in v:
                        if val == v["$ne"]:
                            return False
                else:
                    if doc.get(k) != v:
                        return False
            return True

        async def find_one(self, query=None, projection=None):
            all_stores = load_all_stores()
            self.store = all_stores.get(self.name, [])
            for doc in self.store:
                if self._matches(doc, query):
                    res = doc.copy()
                    if projection:
                        return {pk: res[pk] for pk in projection if pk in res}
                    return res
            return None

        async def insert_one(self, doc):
            doc = doc.copy()
            if "_id" not in doc:
                doc["_id"] = ObjectId()
            
            all_stores = load_all_stores()
            self.store = all_stores.get(self.name, [])
            self.store.append(doc)
            all_stores[self.name] = self.store
            save_all_stores(all_stores)
            return MockResult(inserted_id=doc["_id"])

        async def update_one(self, query, update, upsert=False):
            all_stores = load_all_stores()
            self.store = all_stores.get(self.name, [])
            target = None
            for doc in self.store:
                if self._matches(doc, query):
                    target = doc
                    break
            if target:
                if "$set" in update:
                    for k, v in update["$set"].items():
                        target[k] = v
                if "$push" in update:
                    for k, v in update["$push"].items():
                        if k not in target:
                            target[k] = []
                        if isinstance(v, dict) and "$each" in v:
                            target[k].extend(v["$each"])
                        else:
                            target[k].append(v)
                all_stores[self.name] = self.store
                save_all_stores(all_stores)
                return MockResult(modified_count=1)
            elif upsert:
                # Insert a new document with the $set fields plus an ObjectId
                new_doc = {"_id": ObjectId()}
                # Seed from query values (skip operators like $exists)
                for k, v in query.items():
                    if not k.startswith("$") and not isinstance(v, dict):
                        new_doc[k] = v
                if "$set" in update:
                    for k, v in update["$set"].items():
                        new_doc[k] = v
                self.store.append(new_doc)
                all_stores[self.name] = self.store
                save_all_stores(all_stores)
                return MockResult(inserted_id=new_doc["_id"], modified_count=0)
            return MockResult(modified_count=0)

        def find(self, query=None, projection=None):
            all_stores = load_all_stores()
            self.store = all_stores.get(self.name, [])
            matched = []
            for doc in self.store:
                if self._matches(doc, query):
                    matched.append(doc.copy())
            return MockCursor(matched)

        async def delete_one(self, query):
            all_stores = load_all_stores()
            self.store = all_stores.get(self.name, [])
            for i, doc in enumerate(self.store):
                if self._matches(doc, query):
                    self.store.pop(i)
                    all_stores[self.name] = self.store
                    save_all_stores(all_stores)
                    return MockResult(deleted_count=1)
            return MockResult(deleted_count=0)

        def aggregate(self, pipeline):
            all_stores = load_all_stores()
            self.store = all_stores.get(self.name, [])
            results = []
            student_counts = {}
            for doc in self.store:
                sid = doc.get("student_id")
                sname = doc.get("student_name", "Student")
                t = doc.get("timestamp")
                if sid:
                    if sid not in student_counts:
                        student_counts[sid] = {"name": sname, "count": 0, "last": t}
                    student_counts[sid]["count"] += 1
                    if not student_counts[sid]["last"] or (t and t > student_counts[sid]["last"]):
                        student_counts[sid]["last"] = t
            
            for sid, stats in student_counts.items():
                results.append({
                    "_id": sid,
                    "student_name": stats["name"],
                    "present_days": stats["count"],
                    "last_seen": stats["last"]
                })
            return MockCursor(results)

    users_collection              = MockCollection("users")
    attendance_collection         = MockCollection("attendance")
    notes_collection              = MockCollection("notes")
    quizzes_collection            = MockCollection("quizzes")
    quiz_submissions_collection   = MockCollection("quiz_submissions")
    chat_sessions_collection      = MockCollection("chat_sessions")
