"""Reproducible evaluation & benchmark script for VisionTrack AI.

Measures three distinct metrics cleanly:
  1. Detector-only inference latency & FPS (CPUExecutionProvider, warmed up).
  2. End-to-end video processing time & FPS via backend.app.video_processor.process_video.
  3. Ground-truth-free tracking continuity statistics (IDs, gaps, lifetimes).

Does NOT compute MOTA/MOTP/IDF1/precision/recall because no manual ground-truth
annotations exist for the local webcam test footage.
"""

from __future__ import annotations

import argparse
import csv
import json
import os
import platform
import sys
import tempfile
import time
from datetime import datetime, timezone
from pathlib import Path

import cv2
import numpy as np

ROOT_DIR = Path(__file__).resolve().parents[1]
BACKEND_DIR = ROOT_DIR / "backend"
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

from app.detector import YOLOXDetector  # noqa: E402
from app.tracking.sort import SortTracker  # noqa: E402
from app.video_processor import process_video  # noqa: E402

DEFAULT_MODEL = ROOT_DIR / "models" / "yolox_nano.onnx"
DEFAULT_JSON = ROOT_DIR / "evaluation" / "benchmark_results.json"
DEFAULT_CSV = ROOT_DIR / "evaluation" / "benchmark_summary.csv"

DETECTOR_CONF = 0.35
DETECTOR_NMS = 0.30
SORT_MAX_AGE = 15
SORT_MIN_HITS = 3
SORT_IOU_THRESHOLD = 0.30
SORT_TENTATIVE_MAX_AGE = 2


def pick_default_video() -> Path:
    fallback = ROOT_DIR / "data" / "test_video.mp4"
    if fallback.is_file():
        return fallback
    uploads_dir = ROOT_DIR / "data" / "uploads"
    if uploads_dir.is_dir():
        candidates = sorted(uploads_dir.glob("*.mp4"))
        if candidates:
            return candidates[-1]
    raise FileNotFoundError(
        "No benchmark video found. Pass one explicitly with --video <path>."
    )


def get_video_metadata(video_path: Path) -> dict:
    cap = cv2.VideoCapture(str(video_path))
    if not cap.isOpened():
        raise ValueError(f"Could not open video: {video_path}")
    fps = float(cap.get(cv2.CAP_PROP_FPS) or 0.0)
    width = int(cap.get(cv2.CAP_PROP_FRAME_WIDTH))
    height = int(cap.get(cv2.CAP_PROP_FRAME_HEIGHT))
    frames = int(cap.get(cv2.CAP_PROP_FRAME_COUNT))
    cap.release()
    return {
        "fps": round(fps, 2),
        "width": width,
        "height": height,
        "resolution": f"{width}x{height}",
        "reported_frame_count": frames,
    }


def benchmark_detector_and_tracking(video_path: Path, model_path: Path, warmup: int) -> dict:
    detector = YOLOXDetector(
        model_path=str(model_path),
        confidence_threshold=DETECTOR_CONF,
        nms_threshold=DETECTOR_NMS,
    )
    tracker = SortTracker(
        max_age=SORT_MAX_AGE,
        min_hits=SORT_MIN_HITS,
        iou_threshold=SORT_IOU_THRESHOLD,
        tentative_max_age=SORT_TENTATIVE_MAX_AGE,
    )

    cap = cv2.VideoCapture(str(video_path))
    if not cap.isOpened():
        raise ValueError(f"Could not open video: {video_path}")

    frames = []
    while True:
        ok, frame = cap.read()
        if not ok:
            break
        frames.append(frame)
    cap.release()

    if not frames:
        raise ValueError("Video contains zero readable frames.")

    # Warm up ONNX Runtime session outside timed statistics.
    for frame in frames[: min(warmup, len(frames))]:
        detector.detect(frame)

    infer_latencies_ms = []
    total_detections = 0
    empty_frames = 0
    empty_gaps = []
    current_gap = 0
    multi_det_frames = 0
    detected_classes = set()

    visible_tracked_frames = 0
    track_spans: dict[int, list[int]] = {}  # id -> [first_frame, last_frame, visible_count]
    primary_id_switches = 0
    prev_primary_id = None
    max_abs_area_velocity = 0.0

    for frame_idx, frame in enumerate(frames, start=1):
        t0 = time.perf_counter()
        detections = detector.detect(frame)
        t1 = time.perf_counter()
        infer_latencies_ms.append((t1 - t0) * 1000.0)

        total_detections += len(detections)
        if len(detections) == 0:
            empty_frames += 1
            current_gap += 1
        else:
            if current_gap > 0:
                empty_gaps.append(current_gap)
                current_gap = 0
            if len(detections) > 1:
                multi_det_frames += 1
            for det in detections:
                detected_classes.add(det["class_name"])

        confirmed_tracks = tracker.update(detections)
        for tr in tracker.tracks:
            max_abs_area_velocity = max(max_abs_area_velocity, abs(float(tr.kalman.x[6])))

        if confirmed_tracks:
            visible_tracked_frames += 1
            primary = max(confirmed_tracks, key=lambda item: item["hits"])
            if prev_primary_id is not None and primary["track_id"] != prev_primary_id:
                primary_id_switches += 1
            prev_primary_id = primary["track_id"]

            for item in confirmed_tracks:
                tid = int(item["track_id"])
                if tid not in track_spans:
                    track_spans[tid] = [frame_idx, frame_idx, 0]
                track_spans[tid][1] = frame_idx
                track_spans[tid][2] += 1

    if current_gap > 0:
        empty_gaps.append(current_gap)

    total_infer_s = sum(infer_latencies_ms) / 1000.0
    lat_arr = np.asarray(infer_latencies_ms, dtype=float)
    total_tentative_created = tracker.next_track_id - 1
    confirmed_ids = sorted(track_spans.keys())

    per_track = []
    short_lived_confirmed = 0
    for tid in confirmed_ids:
        first_f, last_f, vis_count = track_spans[tid]
        span_len = last_f - first_f + 1
        if vis_count <= 10:
            short_lived_confirmed += 1
        per_track.append(
            {
                "track_id": tid,
                "first_frame": first_f,
                "last_frame": last_f,
                "span_frames": span_len,
                "visible_frames": vis_count,
                "internal_missing_frames": span_len - vis_count,
            }
        )

    longest_track = max(per_track, key=lambda t: t["visible_frames"]) if per_track else None
    continuity_ratio = (
        round((longest_track["visible_frames"] / visible_tracked_frames) * 100.0, 2)
        if longest_track and visible_tracked_frames > 0
        else 0.0
    )

    return {
        "detector": {
            "model": model_path.name,
            "input_resolution": f"{detector.input_size}x{detector.input_size}",
            "execution_provider": detector.session.get_providers()[0],
            "confidence_threshold": DETECTOR_CONF,
            "nms_threshold": DETECTOR_NMS,
            "warmup_frames": min(warmup, len(frames)),
            "frames_evaluated": len(frames),
            "total_inference_seconds": round(total_infer_s, 3),
            "avg_latency_ms": round(float(lat_arr.mean()), 2),
            "median_latency_ms": round(float(np.median(lat_arr)), 2),
            "p95_latency_ms": round(float(np.percentile(lat_arr, 95)), 2),
            "min_latency_ms": round(float(lat_arr.min()), 2),
            "max_latency_ms": round(float(lat_arr.max()), 2),
            "inference_fps": round(len(frames) / total_infer_s, 2) if total_infer_s > 0 else 0.0,
        },
        "tracking": {
            "algorithm": "Custom SORT (Kalman Filter + Hungarian IoU)",
            "max_age": SORT_MAX_AGE,
            "min_hits": SORT_MIN_HITS,
            "iou_threshold": SORT_IOU_THRESHOLD,
            "tentative_max_age": SORT_TENTATIVE_MAX_AGE,
            "total_detections": total_detections,
            "detected_classes": sorted(detected_classes),
            "empty_detection_frames": empty_frames,
            "empty_gap_count": len(empty_gaps),
            "empty_gap_lengths_frames": empty_gaps,
            "max_empty_gap_frames": max(empty_gaps) if empty_gaps else 0,
            "multi_detection_frames": multi_det_frames,
            "total_tentative_tracks_created": total_tentative_created,
            "unconfirmed_tentative_tracks": total_tentative_created - len(confirmed_ids),
            "confirmed_unique_track_ids": confirmed_ids,
            "total_confirmed_tracks": len(confirmed_ids),
            "short_lived_confirmed_tracks_le_10_frames": short_lived_confirmed,
            "visible_tracked_frames": visible_tracked_frames,
            "primary_track_id": longest_track["track_id"] if longest_track else None,
            "primary_track_continuity_pct_of_visible": continuity_ratio,
            "primary_id_switches": primary_id_switches,
            "max_abs_area_velocity_px2_per_frame": round(max_abs_area_velocity, 1),
            "track_lifetimes": per_track,
        },
    }


def benchmark_end_to_end(video_path: Path, save_video: Path | None) -> dict:
    temp_dir = None
    try:
        if save_video is not None:
            output_path = save_video
        else:
            temp_dir = tempfile.TemporaryDirectory(prefix="visiontrack_bench_")
            output_path = Path(temp_dir.name) / "bench_output.mp4"

        t0 = time.perf_counter()
        stats = process_video(video_path, output_path)
        t1 = time.perf_counter()

        elapsed_s = t1 - t0
        out_meta = get_video_metadata(output_path)
        out_size_bytes = output_path.stat().st_size

        return {
            "frames_processed": stats["processed_frames"],
            "total_processing_seconds": round(elapsed_s, 3),
            "end_to_end_fps": round(stats["processed_frames"] / elapsed_s, 2) if elapsed_s > 0 else 0.0,
            "output_fps": out_meta["fps"],
            "output_resolution": out_meta["resolution"],
            "output_size_mb": round(out_size_bytes / (1024 * 1024), 2),
            "unique_track_ids": stats["unique_track_ids"],
            "total_unique_tracks": stats["total_unique_tracks"],
            "detected_classes": stats["detected_classes"],
        }
    finally:
        if temp_dir is not None:
            temp_dir.cleanup()


def write_csv(results: dict, csv_path: Path) -> None:
    csv_path.parent.mkdir(parents=True, exist_ok=True)
    src = results["source_video"]
    det = results["detector"]
    e2e = results["end_to_end"]
    trk = results["tracking"]

    rows = [
        ("timestamp_utc", results["timestamp_utc"]),
        ("environment_python", results["environment"]["python"]),
        ("environment_os", results["environment"]["os"]),
        ("source_resolution", src["resolution"]),
        ("source_fps", src["fps"]),
        ("source_frames_evaluated", det["frames_evaluated"]),
        ("detector_model", det["model"]),
        ("detector_input_resolution", det["input_resolution"]),
        ("detector_provider", det["execution_provider"]),
        ("detector_avg_latency_ms", det["avg_latency_ms"]),
        ("detector_median_latency_ms", det["median_latency_ms"]),
        ("detector_p95_latency_ms", det["p95_latency_ms"]),
        ("detector_inference_fps", det["inference_fps"]),
        ("end_to_end_frames_processed", e2e["frames_processed"]),
        ("end_to_end_total_seconds", e2e["total_processing_seconds"]),
        ("end_to_end_fps", e2e["end_to_end_fps"]),
        ("output_resolution", e2e["output_resolution"]),
        ("output_fps", e2e["output_fps"]),
        ("output_size_mb", e2e["output_size_mb"]),
        ("total_detections", trk["total_detections"]),
        ("empty_detection_frames", trk["empty_detection_frames"]),
        ("max_empty_gap_frames", trk["max_empty_gap_frames"]),
        ("multi_detection_frames", trk["multi_detection_frames"]),
        ("total_tentative_tracks_created", trk["total_tentative_tracks_created"]),
        ("confirmed_unique_track_ids", json.dumps(trk["confirmed_unique_track_ids"])),
        ("total_confirmed_tracks", trk["total_confirmed_tracks"]),
        ("visible_tracked_frames", trk["visible_tracked_frames"]),
        ("primary_track_continuity_pct_of_visible", trk["primary_track_continuity_pct_of_visible"]),
        ("primary_id_switches", trk["primary_id_switches"]),
        ("max_abs_area_velocity_px2_per_frame", trk["max_abs_area_velocity_px2_per_frame"]),
    ]

    with csv_path.open("w", newline="", encoding="utf-8") as handle:
        writer = csv.writer(handle)
        writer.writerow(["metric", "value"])
        writer.writerows(rows)


def main() -> None:
    parser = argparse.ArgumentParser(description="Benchmark VisionTrack AI pipeline.")
    parser.add_argument("--video", type=Path, default=None, help="Input video path.")
    parser.add_argument("--model", type=Path, default=DEFAULT_MODEL, help="ONNX model path.")
    parser.add_argument("--warmup", type=int, default=5, help="Detector warm-up frames.")
    parser.add_argument("--label", type=str, default="local_webcam_test_clip", help="Privacy-safe video label for saved reports.")
    parser.add_argument("--output-json", type=Path, default=DEFAULT_JSON, help="Output JSON report path.")
    parser.add_argument("--output-csv", type=Path, default=DEFAULT_CSV, help="Output CSV summary path.")
    parser.add_argument("--save-video", type=Path, default=None, help="Optional path to keep annotated output.")
    args = parser.parse_args()

    video_path = args.video if args.video is not None else pick_default_video()
    src_meta = get_video_metadata(video_path)

    print(f"Benchmarking video label='{args.label}' ({src_meta['resolution']} @ {src_meta['fps']} fps)")
    det_trk = benchmark_detector_and_tracking(video_path, args.model, args.warmup)
    e2e = benchmark_end_to_end(video_path, args.save_video)

    results = {
        "timestamp_utc": datetime.now(timezone.utc).isoformat(),
        "environment": {
            "python": platform.python_version(),
            "os": platform.platform(),
            "cpu_count": os.cpu_count(),
            "cpu_architecture": platform.machine(),
        },
        "source_video": {
            "label": args.label,
            "resolution": src_meta["resolution"],
            "fps": src_meta["fps"],
            "reported_frame_count": src_meta["reported_frame_count"],
        },
        "detector": det_trk["detector"],
        "end_to_end": e2e,
        "tracking": det_trk["tracking"],
        "limitations": {
            "ground_truth_available": False,
            "note": (
                "No manually annotated ground-truth bounding boxes or track IDs exist for "
                "the test clip, so MOTA, MOTP, IDF1, precision, and recall are intentionally "
                "not reported."
            ),
        },
    }

    args.output_json.parent.mkdir(parents=True, exist_ok=True)
    args.output_json.write_text(json.dumps(results, indent=2), encoding="utf-8")
    write_csv(results, args.output_csv)

    print(f"Detector inference : {det_trk['detector']['avg_latency_ms']} ms/frame ({det_trk['detector']['inference_fps']} FPS)")
    print(f"End-to-end process : {e2e['total_processing_seconds']} s total ({e2e['end_to_end_fps']} FPS)")
    print(f"Confirmed tracks   : {det_trk['tracking']['confirmed_unique_track_ids']} (continuity {det_trk['tracking']['primary_track_continuity_pct_of_visible']}%)")
    print(f"Saved JSON report  : {args.output_json}")
    print(f"Saved CSV summary  : {args.output_csv}")


if __name__ == "__main__":
    main()
