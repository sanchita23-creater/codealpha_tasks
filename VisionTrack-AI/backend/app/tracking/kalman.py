
"""Constant-velocity Kalman filter for one bounding box."""
import numpy as np


def box_to_measurement(box):
    """Convert [x1, y1, x2, y2] to [cx, cy, area, aspect_ratio]."""
    x1, y1, x2, y2 = box
    w, h = x2 - x1, y2 - y1

    if w <= 0 or h <= 0:
        raise ValueError(f"Invalid box: {box}")

    return np.array(
        [x1 + w / 2, y1 + h / 2, w * h, w / h],
        dtype=float
    )


def state_to_box(state):
    """Convert Kalman state to [x1, y1, x2, y2]."""
    cx, cy, area, ratio = state[:4]

    w = np.sqrt(max(area * ratio, 0.0))
    h = area / w if w > 0 else 0.0

    return np.array([
        cx - w / 2,
        cy - h / 2,
        cx + w / 2,
        cy + h / 2
    ])


class KalmanBoxFilter:
    # State: [cx, cy, area, ratio, vx, vy, v_area]
    # Note: Q and R keep SORT defaults because increasing R[2,2] lagged real
    # scale changes in benchmarking (mean predicted IoU dropped 0.86 -> 0.73).
    # Area-velocity overshoot is instead bounded relative to current box area
    # and damped only while coasting without measurements.

    MAX_AREA_VELOCITY_RATIO = 0.15

    F = np.eye(7)
    F[0, 4] = F[1, 5] = F[2, 6] = 1.0

    H = np.eye(4, 7)

    Q = np.diag([1, 1, 1, 1, 0.01, 0.01, 0.0001])
    R = np.diag([1, 1, 10, 10])

    def __init__(self, box):
        self.x = np.zeros(7)
        self.x[:4] = box_to_measurement(box)

        self.P = np.diag([
            10, 10, 10, 10, 1e4, 1e4, 1e4
        ]).astype(float)

    def predict(self, area_velocity_damping=1.0):
        max_area_vel = self.MAX_AREA_VELOCITY_RATIO * max(self.x[2], 1.0)
        self.x[6] = float(
            np.clip(self.x[6], -max_area_vel, max_area_vel)
        ) * area_velocity_damping

        if self.x[2] + self.x[6] <= 0:
            self.x[6] = 0.0

        self.x = self.F @ self.x
        self.P = self.F @ self.P @ self.F.T + self.Q

        return state_to_box(self.x)

    def update(self, box):
        measurement = box_to_measurement(box)

        error = measurement - self.H @ self.x
        S = self.H @ self.P @ self.H.T + self.R

        K = self.P @ self.H.T @ np.linalg.inv(S)

        self.x = self.x + K @ error
        self.P = (np.eye(7) - K @ self.H) @ self.P

        return state_to_box(self.x)
