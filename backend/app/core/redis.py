"""Redis client with in-process MockRedis fallback."""
import json
import logging
from typing import Any, Optional

logger = logging.getLogger(__name__)
_mock_redis = None


class MockRedis:
    def __init__(self): self._store: dict = {}
    async def ping(self): return True
    async def get(self, key): return self._store.get(key)
    async def set(self, key, value, ex=None, **_): self._store[key] = value
    async def delete(self, key): self._store.pop(key, None)
    async def get_json(self, key): raw = self._store.get(key); return json.loads(raw) if raw else None
    async def set_json(self, key, value, ex=None): self._store[key] = json.dumps(value)


async def get_redis_client():
    global _mock_redis
    try:
        import redis.asyncio as aioredis
        from app.core.config import settings
        client = aioredis.from_url(settings.REDIS_URL, decode_responses=True)
        await client.ping()
        logger.info("Connected to Redis")
        return client
    except Exception:
        logger.info("Redis unavailable — using MockRedis")
        if _mock_redis is None:
            _mock_redis = MockRedis()
        return _mock_redis
