
import pytest

from app.tracking.sort import SortTracker, calculate_iou


def make_detection(box, confidence=0.9, class_id=0, class_name="person"):
    return {
        "box": box,
        "confidence": confidence,
        "class_id": class_id,
        "class_name": class_name
    }


def test_iou_for_identical_boxes():
    box = [10, 10, 50, 50]
    assert calculate_iou(box, box) == pytest.approx(1.0)


def test_iou_for_non_overlapping_boxes():
    box_a = [0, 0, 10, 10]
    box_b = [20, 20, 30, 30]
    assert calculate_iou(box_a, box_b) == 0.0


def test_tracker_preserves_id_across_frames():
    tracker = SortTracker(min_hits=2)

    first = tracker.update([
        make_detection([100, 100, 140, 180])
    ])

    # A new track needs two detections before confirmation.
    assert first == []

    second = tracker.update([
        make_detection([105, 100, 145, 180])
    ])

    assert len(second) == 1
    assert second[0]["track_id"] == 1
    assert second[0]["class_name"] == "person"


def test_tracker_assigns_new_id_to_new_object():
    tracker = SortTracker(min_hits=1)

    first = tracker.update([
        make_detection([100, 100, 140, 180])
    ])

    second = tracker.update([
        make_detection([300, 100, 340, 180])
    ])

    assert first[0]["track_id"] == 1
    assert second[0]["track_id"] == 2


def test_tracker_removes_old_tracks():
    tracker = SortTracker(max_age=2, min_hits=1)

    tracker.update([
        make_detection([100, 100, 140, 180])
    ])

    tracker.update([])
    tracker.update([])

    assert len(tracker.tracks) == 1

    tracker.update([])

    assert len(tracker.tracks) == 0


def test_does_not_match_across_different_classes():
    tracker = SortTracker(min_hits=1, max_age=5)

    first = tracker.update([
        make_detection([100, 100, 200, 200], class_id=0, class_name="person")
    ])
    second = tracker.update([
        make_detection([100, 100, 200, 200], class_id=15, class_name="cat")
    ])

    assert first[0]["track_id"] == 1
    assert second[0]["track_id"] == 2
    assert second[0]["class_name"] == "cat"


def test_prunes_tentative_tracks_sooner_than_confirmed():
    tracker = SortTracker(max_age=15, min_hits=3, tentative_max_age=2)

    # Confirm track 1 with 3 detections, create tentative track 2 with 1.
    for _ in range(3):
        tracker.update([
            make_detection([100, 100, 180, 220])
        ])
    tracker.update([
        make_detection([100, 100, 180, 220]),
        make_detection([500, 100, 580, 220])
    ])

    assert len(tracker.tracks) == 2

    # Three consecutive missed frames: tentative track 2 expires, confirmed track 1 stays.
    for _ in range(3):
        tracker.update([])

    assert [t.track_id for t in tracker.tracks] == [1]


def test_min_hits_3_delays_confirmation():
    tracker = SortTracker(max_age=15, min_hits=3, tentative_max_age=2)

    assert tracker.update([make_detection([100, 100, 180, 220])]) == []
    assert tracker.update([make_detection([100, 100, 180, 220])]) == []
    confirmed = tracker.update([make_detection([100, 100, 180, 220])])

    assert len(confirmed) == 1
    assert confirmed[0]["track_id"] == 1
    assert confirmed[0]["hits"] == 3


def test_coasting_track_damps_area_velocity():
    tracker = SortTracker(max_age=15, min_hits=2)

    tracker.update([make_detection([100, 100, 200, 200])])
    tracker.update([make_detection([100, 100, 200, 200])])
    tracker.tracks[0].kalman.x[6] = 1000.0

    # First missed frame uses full bounded velocity; second missed frame damps by 0.5.
    tracker.update([])
    vel_after_first_miss = tracker.tracks[0].kalman.x[6]
    tracker.update([])
    vel_after_second_miss = tracker.tracks[0].kalman.x[6]

    assert vel_after_second_miss == pytest.approx(vel_after_first_miss * 0.5)
