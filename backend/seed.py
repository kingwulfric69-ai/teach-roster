"""Idempotent seed: default teaching rooms. Run: cd /app/backend && python seed.py"""

import asyncio
import uuid

from lib.db import db, ensure_indexes

ROOMS = ["ED Seminar Room", "Simulation Lab", "Education Centre - Room 1", "Resus Bay (in situ)", "MS Teams (online)"]


async def main():
    await ensure_indexes()
    for name in ROOMS:
        await db.rooms.update_one({"name": name}, {"$setOnInsert": {"id": str(uuid.uuid4()), "name": name}}, upsert=True)
    print("seeded rooms:", await db.rooms.count_documents({}))


if __name__ == "__main__":
    asyncio.run(main())
