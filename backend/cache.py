"""进程内 TTL 缓存。

为总览聚合结果提供「带过期时间 + 按键生产」缓存，避免每次请求都打库。
不依赖外部缓存中间件，进程退出即清空。时钟可注入，便于测试。
同一 key 并发缺失时只让一个线程执行 producer，其余线程复用结果，
避免千万级聚合查询的惊群效应。
"""

from __future__ import annotations

import threading
import time
from typing import Any, Callable


class TTLCache:
    """线程安全的 TTL 缓存，支持单飞（single-flight）去重。

    Attributes:
        ttl_seconds: 缓存项存活秒数。
    """

    def __init__(
        self, ttl_seconds: int, clock: Callable[[], float] = time.monotonic
    ) -> None:
        """初始化缓存。

        Args:
            ttl_seconds: 每个缓存项的存活秒数。
            clock: 取当前时间（秒）的回调，默认单调时钟，测试时可注入假时钟。
        """
        self._ttl = ttl_seconds
        self._store: dict[str, tuple[float, Any]] = {}
        self._lock = threading.Lock()
        self._inflight: dict[str, threading.Event] = {}
        self._clock = clock

    def get_or_set(self, key: str, producer: Callable[[], Any]) -> Any:
        """命中未过期缓存则返回；否则单飞执行 producer 并写入。

        同一 key 并发缺失时，首个线程负责生产，其他线程在该 key 的
        Event 上等待，生产完成后一起读取缓存。producer 抛出的异常会
        原样传播给所有等待线程。

        Args:
            key: 缓存键。
            producer: 缓存缺失时用于生产值的无参回调。

        Returns:
            Any: 缓存或新生产的值。
        """
        now = self._clock()
        with self._lock:
            hit = self._store.get(key)
            if hit is not None and now - hit[0] < self._ttl:
                return hit[1]
            event = self._inflight.get(key)
            if event is None:
                event = threading.Event()
                self._inflight[key] = event
                owner = True
            else:
                owner = False

        if not owner:
            event.wait()
            with self._lock:
                hit = self._store.get(key)
                if hit is not None and self._clock() - hit[0] < self._ttl:
                    return hit[1]
            # 如果生产失败，缓存仍为空；退化为再次尝试生产。
            return self.get_or_set(key, producer)

        try:
            value = producer()
        except Exception:
            with self._lock:
                self._inflight.pop(key, None)
            event.set()
            raise

        with self._lock:
            self._store[key] = (self._clock(), value)
            self._inflight.pop(key, None)
        event.set()
        return value

    def clear(self) -> None:
        """清空所有缓存项。"""
        with self._lock:
            self._store.clear()
