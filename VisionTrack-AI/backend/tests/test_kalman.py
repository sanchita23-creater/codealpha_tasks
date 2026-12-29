
import numpy as np
import pytest

from app.tracking.kalman import (
    KalmanBoxFilter,
    box_to_measurement,
    state_to_box
)


def test_box_conversion_round_trip():
    box = [10, 20, 50, 100]

    assert np.allclose(
        state_to_box(box_to_measurement(box)),
        box
    )


def test_predicts_a_moving_box():
    def box(frame):
        return [100 + 5 * frame, 100, 140 + 5 * frame, 180]

    kalman = KalmanBoxFilter(box(0))

    for frame in range(1, 20):
        kalman.predict()
        kalman.update(box(frame))

    assert np.allclose(kalman.predict(), box(20), atol=2)


def test_rejects_empty_box():
    with pytest.raises(ValueError):
        KalmanBoxFilter([10, 10, 10, 50])


def test_bounds_extreme_area_velocity_spike():
    kalman = KalmanBoxFilter([100, 100, 200, 200])
    # Inject a huge area-velocity spike as seen after noisy posture shifts.
    kalman.x[6] = 50000.0
    kalman.predict()

    expected_max = 10000.0 * KalmanBoxFilter.MAX_AREA_VELOCITY_RATIO
    assert kalman.x[6] == pytest.approx(expected_max)


def test_damps_area_velocity_when_coasting():
    kalman = KalmanBoxFilter([100, 100, 200, 200])
    kalman.x[6] = 1000.0
    kalman.predict(area_velocity_damping=0.5)

    assert kalman.x[6] == pytest.approx(500.0)


def test_tracks_steady_linear_scale_growth():
    def box(frame):
        return [
            500 - 2 * frame,
            300 - 3 * frame,
            580 + 2 * frame,
            420 + 3 * frame
        ]

    kalman = KalmanBoxFilter(box(0))

    for frame in range(1, 20):
        kalman.predict()
        kalman.update(box(frame))

    assert np.allclose(kalman.predict(), box(20), atol=4)
