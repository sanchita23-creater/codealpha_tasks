from pathlib import Path

import numpy as np
import pytest
from fastapi import HTTPException

from app.detector import YOLOXDetector
from app.main import get_processed_video, health_check, process_uploaded_video, root
from app.video_processor import process_video

PROJECT_ROOT = Path(__file__).resolve().parents[2]
MODEL_PATH = PROJECT_ROOT / "models" / "yolox_nano.onnx"


def test_root_and_health_endpoints():
    root_payload = root()
    assert root_payload["status"] == "running"

    health_payload = health_check()
    assert health_payload["status"] == "healthy"
    assert health_payload["service"] == "VisionTrack AI"


def test_process_rejects_path_traversal():
    with pytest.raises(HTTPException) as exc:
        process_uploaded_video("../secret.mp4")
    assert exc.value.status_code == 400


def test_process_returns_404_for_missing_upload():
    with pytest.raises(HTTPException) as exc:
        process_uploaded_video("definitely_missing_upload_12345.mp4")
    assert exc.value.status_code == 404


def test_results_rejects_path_traversal():
    with pytest.raises(HTTPException) as exc:
        get_processed_video("../secret.mp4")
    assert exc.value.status_code == 400


def test_results_returns_404_for_missing_file():
    with pytest.raises(HTTPException) as exc:
        get_processed_video("definitely_missing_result_12345.mp4")
    assert exc.value.status_code == 404


def test_process_video_raises_for_missing_input(tmp_path):
    with pytest.raises(FileNotFoundError):
        process_video(tmp_path / "missing.mp4", tmp_path / "out.mp4")


@pytest.mark.skipif(not MODEL_PATH.is_file(), reason="YOLOX-Nano ONNX model not present")
def test_detector_preprocess_shape_and_ratio():
    detector = YOLOXDetector(model_path=str(MODEL_PATH))
    frame = np.zeros((720, 1280, 3), dtype=np.uint8)

    tensor, ratio = detector.preprocess(frame)

    assert tensor.shape == (1, 3, 416, 416)
    assert tensor.dtype == np.float32
    assert ratio == pytest.approx(416 / 1280)

