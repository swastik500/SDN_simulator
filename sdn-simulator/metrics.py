from __future__ import annotations

from dataclasses import dataclass


@dataclass
class ComparisonResult:
    static_cost: float
    dynamic_cost: float
    static_hops: int
    dynamic_hops: int
    static_time_ms: float
    dynamic_time_ms: float

    @property
    def cost_delta(self) -> float:
        return self.dynamic_cost - self.static_cost

    @property
    def hops_delta(self) -> int:
        return self.dynamic_hops - self.static_hops

    @property
    def time_delta_ms(self) -> float:
        return self.dynamic_time_ms - self.static_time_ms
