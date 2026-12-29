
import cv2

from app.detector import YOLOXDetector
from app.tracking.sort import SortTracker


def main():
    detector = YOLOXDetector(
        model_path="models/yolox_nano.onnx",
        confidence_threshold=0.35
    )

    tracker = SortTracker(
        max_age=5,
        min_hits=2,
        iou_threshold=0.3
    )

    camera = cv2.VideoCapture(0)

    if not camera.isOpened():
        print("Error: Could not open webcam.")
        return

    print("VisionTrack AI is running.")
    print("Press Q to quit.")

    while True:
        success, frame = camera.read()

        if not success:
            print("Error: Could not read webcam frame.")
            break

        # Step 1: Detect objects.
        detections = detector.detect(frame)

        # Step 2: Track detected objects.
        tracks = tracker.update(detections)

        # Step 3: Draw tracking results.
        for track in tracks:
            x1, y1, x2, y2 = track["box"]
            track_id = track["track_id"]
            class_name = track["class_name"]
            confidence = track["confidence"]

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

        cv2.imshow("VisionTrack AI - Object Tracking", frame)

        if cv2.waitKey(1) & 0xFF == ord("q"):
            break

    camera.release()
    cv2.destroyAllWindows()


if __name__ == "__main__":
    main()
