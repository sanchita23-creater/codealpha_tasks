
"""SORT-style multi-object tracker using Kalman filtering and IoU matching."""

import numpy as np
from scipy.optimize import linear_sum_assignment

from .kalman import KalmanBoxFilter


def calculate_iou(box_a, box_b):
    """Calculate Intersection over Union for two [x1, y1, x2, y2] boxes."""

    x_left = max(box_a[0], box_b[0])
    y_top = max(box_a[1], box_b[1])
    x_right = min(box_a[2], box_b[2])
    y_bottom = min(box_a[3], box_b[3])

    intersection = max(0, x_right - x_left) * max(
        0, y_bottom - y_top
    )

    area_a = max(0, box_a[2] - box_a[0]) * max(
        0, box_a[3] - box_a[1]
    )

    area_b = max(0, box_b[2] - box_b[0]) * max(
        0, box_b[3] - box_b[1]
    )

    union = area_a + area_b - intersection

    return intersection / union if union > 0 else 0.0


class Track:
    """Represents one tracked object."""

    def __init__(self, detection, track_id):
        self.kalman = KalmanBoxFilter(detection["box"])
        self.track_id = track_id
        self.class_id = detection["class_id"]
        self.class_name = detection["class_name"]
        self.confidence = detection["confidence"]

        self.age = 0
        self.hits = 1
        self.time_since_update = 0

    def predict(self):
        was_missed = self.time_since_update > 0
        self.age += 1
        self.time_since_update += 1
        damping = 0.5 if was_missed else 1.0
        return self.kalman.predict(area_velocity_damping=damping)

    def update(self, detection):
        self.kalman.update(detection["box"])

        self.class_id = detection["class_id"]
        self.class_name = detection["class_name"]
        self.confidence = detection["confidence"]

        self.hits += 1
        self.time_since_update = 0

    def to_dict(self):
        box = self.kalman.x

        from .kalman import state_to_box

        coordinates = state_to_box(box)

        return {
            "track_id": self.track_id,
            "box": [
                max(0, int(round(coordinates[0]))),
                max(0, int(round(coordinates[1]))),
                max(0, int(round(coordinates[2]))),
                max(0, int(round(coordinates[3])))
            ],
            "class_id": self.class_id,
            "class_name": self.class_name,
            "confidence": self.confidence,
            "age": self.age,
            "hits": self.hits
        }


class SortTracker:
    """Simple Online and Realtime Tracking (SORT)."""

    def __init__(
        self,
        max_age=5,
        min_hits=2,
        iou_threshold=0.3,
        tentative_max_age=2
    ):
        self.max_age = max_age
        self.min_hits = min_hits
        self.iou_threshold = iou_threshold
        self.tentative_max_age = tentative_max_age

        self.tracks = []
        self.next_track_id = 1
        self.frame_count = 0

    def update(self, detections):
        self.frame_count += 1

        # Predict positions of existing tracks.
        predicted_boxes = []

        for track in self.tracks:
            predicted_boxes.append(track.predict())

        # Match detections to predicted tracks.
        if self.tracks and detections:
            iou_matrix = np.zeros(
                (len(self.tracks), len(detections)),
                dtype=float
            )

            for i, track_box in enumerate(predicted_boxes):
                for j, detection in enumerate(detections):
                    if self.tracks[i].class_id != detection["class_id"]:
                        continue
                    iou_matrix[i, j] = calculate_iou(
                        track_box,
                        detection["box"]
                    )

            row_indices, col_indices = linear_sum_assignment(
                -iou_matrix
            )

            matched_tracks = set()
            matched_detections = set()

            for row, col in zip(row_indices, col_indices):
                if (
                    self.tracks[row].class_id != detections[col]["class_id"]
                    or iou_matrix[row, col] < self.iou_threshold
                ):
                    continue

                self.tracks[row].update(detections[col])

                matched_tracks.add(row)
                matched_detections.add(col)

        else:
            matched_tracks = set()
            matched_detections = set()

        # Create new tracks for unmatched detections.
        for index, detection in enumerate(detections):
            if index not in matched_detections:
                track = Track(detection, self.next_track_id)
                self.tracks.append(track)
                self.next_track_id += 1

        # Prune unconfirmed tentative tracks sooner than confirmed tracks.
        self.tracks = [
            track for track in self.tracks
            if track.time_since_update <= (
                self.max_age
                if track.hits >= self.min_hits
                else self.tentative_max_age
            )
        ]

        # Return recently updated, sufficiently confirmed tracks.
        results = []

        for track in self.tracks:
            if (
                track.time_since_update == 0
                and track.hits >= self.min_hits
            ):
                results.append(track.to_dict())

        return results

    def reset(self):
        self.tracks.clear()
        self.next_track_id = 1
        self.frame_count = 0
