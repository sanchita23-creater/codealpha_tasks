import cv2

def main():
    camera = cv2.VideoCapture(0)

    if not camera.isOpened():
        print("Could not open webcam.")
        return

    fourcc = cv2.VideoWriter_fourcc(*"mp4v")
    output = cv2.VideoWriter(
        "data/test_video.mp4",
        fourcc,
        20.0,
        (640, 480)
    )

    print("Recording... Press Q to stop.")

    while True:
        success, frame = camera.read()

        if not success:
            break

        frame = cv2.resize(frame, (640, 480))
        output.write(frame)

        cv2.imshow("VisionTrack - Recording", frame)

        if cv2.waitKey(1) & 0xFF == ord("q"):
            break

    camera.release()
    output.release()
    cv2.destroyAllWindows()

    print("Saved: data/test_video.mp4")


if __name__ == "__main__":
    main()