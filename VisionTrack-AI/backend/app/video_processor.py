
from pathlib import Path

import cv2

from app.detector import YOLOXDetector
from app.tracking.sort import SortTracker


# Project root directory
BASE_DIR = Path(__file__).resolve().parents[2]

MODEL_PATH = BASE_DIR / "models" / "yolox_nano.onnx"


def process_video(video_path, output_path):
    """
    Process an uploaded video using YOLOX-Nano and SORT.
    Save a new video with detection boxes and tracking IDs.
    """

    video_path = Path(video_path)
    output_path = Path(output_path)

    if not video_path.exists():
        raise FileNotFoundError(
            f"Input video not found: {video_path}"
        )

    if not MODEL_PATH.exists():
        raise FileNotFoundError(
            f"YOLOX model not found: {MODEL_PATH}"
        )

    detector = YOLOXDetector(
        model_path=str(MODEL_PATH),
        confidence_threshold=0.35,
        nms_threshold=0.30
    )

    tracker = SortTracker(
        max_age=15,
        min_hits=3,
        iou_threshold=0.3,
        tentative_max_age=2
    )

    camera = cv2.VideoCapture(str(video_path))

    if not camera.isOpened():
        raise ValueError("Could not open the uploaded video.")

    fps = camera.get(cv2.CAP_PROP_FPS)
    if fps <= 0:
        fps = 20.0

    width = int(camera.get(cv2.CAP_PROP_FRAME_WIDTH))
    height = int(camera.get(cv2.CAP_PROP_FRAME_HEIGHT))

    output_path.parent.mkdir(parents=True, exist_ok=True)

    # Prefer browser-compatible H.264 (avc1) via Windows Media Foundation,
    # falling back to mp4v on environments without an H.264 encoder.
    writer = None
    if hasattr(cv2, "CAP_MSMF"):
        candidate = cv2.VideoWriter(
            str(output_path),
            cv2.CAP_MSMF,
            cv2.VideoWriter_fourcc(*"H264"),
            fps,
            (width, height)
        )
        if candidate.isOpened():
            writer = candidate
        else:
            candidate.release()

    if writer is None:
        fourcc = cv2.VideoWriter_fourcc(*"mp4v")
        writer = cv2.VideoWriter(
            str(output_path),
            fourcc,
            fps,
            (width, height)
        )

    if not writer.isOpened():
        camera.release()
        raise ValueError("Could not create the output video.")

    frame_count = 0
    unique_track_ids = set()
    detected_classes = set()

    try:
        while True:
            success, frame = camera.read()

            if not success:
                break

            # Step 1: Detect objects
            detections = detector.detect(frame)

            # Step 2: Track detected objects
            tracks = tracker.update(detections)

            # Step 3: Draw tracking results
            for track in tracks:
                x1, y1, x2, y2 = map(
                    int, track["box"]
                )

                track_id = track["track_id"]
                class_name = track["class_name"]
                confidence = track["confidence"]

                unique_track_ids.add(track_id)
                detected_classes.add(class_name)

                label = (
                    f"ID {track_id} | {class_name} "
                    f"| {confidence:.2f}"
                )

                cv2.rectangle(
                    frame,
                    (x1, y1),
                    (x2, y2),
                    (0, 255, 0),
                    2
                )

                cv2.putText(
                    frame,
                    label,
                    (x1, max(20, y1 - 10)),
                    cv2.FONT_HERSHEY_SIMPLEX,
                    0.55,
                    (0, 255, 0),
                    2
                )

            # Step 4: Save annotated frame
            writer.write(frame)
            frame_count += 1

    finally:
        camera.release()
        writer.release()

    return {
        "processed_frames": frame_count,
        "video_fps": round(fps, 2),
        "resolution": f"{width}x{height}",
        "unique_track_ids": sorted(unique_track_ids),
        "total_unique_tracks": len(unique_track_ids),
        "detected_classes": sorted(detected_classes),
        "output_path": str(output_path)
    }
