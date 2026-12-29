"""Ideal IEC inverse-time characteristics for series overcurrent relays."""

from collections.abc import Sequence
from dataclasses import dataclass
import math
from typing import Literal

from .calculations import _positive


# (beta, alpha), ABB REF601 user manual, section 4.7.2. See docs/relay.md.
_CURVES = {"NI": (0.14, 0.02), "VI": (13.5, 1.0), "EI": (80.0, 2.0)}


@dataclass(frozen=True)
class Relay:
    """Ideal inverse-time element with primary RMS pickup in A and time multiplier."""

    curve: Literal["NI", "VI", "EI"]
    pickup_a: float
    tms: float

    def __post_init__(self) -> None:
        if self.curve not in _CURVES:
            raise ValueError("Expected NI, VI or EI")
        _positive("pickup_a", self.pickup_a)
        _positive("tms", self.tms)

    def time_s(self, current_a: float) -> float | None:
        """Ideal operate time in seconds. None means at or below pickup."""
        if not math.isfinite(current_a) or current_a < 0:
            raise ValueError("Current must be finite and non-negative")
        if current_a <= self.pickup_a:
            return None
        beta, alpha = _CURVES[self.curve]
        # Avoid subtracting two nearly equal values close to pickup.
        log_multiple = math.log1p((current_a - self.pickup_a) / self.pickup_a)
        try:
            time = self.tms * beta / math.expm1(alpha * log_multiple)
        except OverflowError as error:
            raise ValueError("Current multiple out of range") from error
        _positive("Operate time", time)
        return time


@dataclass(frozen=True)
class GradingPoint:
    """Time separation for a common through-fault. None indicates missing pickup."""

    current_a: float
    downstream_s: float | None
    upstream_s: float | None
    required_s: float

    @property
    def gap_s(self) -> float | None:
        if self.downstream_s is None or self.upstream_s is None:
            return None
        return self.upstream_s - self.downstream_s

    @property
    def meets_margin(self) -> bool:
        gap = self.gap_s
        return gap is not None and gap >= self.required_s


def relay_coordination(
    downstream: Relay,
    upstream: Relay,
    minimum_a: float,
    maximum_a: float,
    required_s: float,
    samples: int = 101,
) -> tuple[GradingPoint, ...]:
    """Sample a logarithmic fault range including both endpoints.

    Both relays see the same primary RMS current. The required interval
    includes any allowances for breaker clearing and timing uncertainty.
    Sampled results cannot guarantee selectivity between points.
    """
    _positive("minimum_a", minimum_a)
    _positive("maximum_a", maximum_a)
    _positive("required_s", required_s)
    if maximum_a <= minimum_a:
        raise ValueError("Maximum current must exceed minimum current")
    if not isinstance(samples, int) or not 2 <= samples <= 10001:
        raise ValueError("Use an integer from 2 to 10001 for samples")
    log_min = math.log(minimum_a)
    step = (math.log(maximum_a) - log_min) / (samples - 1)

    def point(current: float) -> GradingPoint:
        return GradingPoint(
            current, downstream.time_s(current), upstream.time_s(current), required_s
        )

    return (
        point(minimum_a),
        *(point(math.exp(log_min + i * step)) for i in range(1, samples - 1)),
        point(maximum_a),
    )


def relay_chain(
    relays: Sequence[Relay],
    minimum_a: float,
    maximum_a: float,
    required_s: float,
    samples: int = 101,
) -> tuple[tuple[GradingPoint, ...], ...]:
    """Grade adjacent pairs ordered from the fault toward the source.

    Series i compares relays[i] against relays[i + 1]. Every relay sees
    the same downstream through-fault on a common primary current base.
    A single positive interval is applied independently to each pair.
    """
    if len(relays) < 2 or any(not isinstance(r, Relay) for r in relays):
        raise ValueError("Provide at least two Relay objects in downstream-to-upstream order")
    return tuple(
        relay_coordination(down, up, minimum_a, maximum_a, required_s, samples)
        for down, up in zip(relays, relays[1:])
    )
