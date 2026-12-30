"""Render an external Canvas project and mix timed audio clips."""

import argparse
import base64
import json
import math
import subprocess
from pathlib import Path
from tempfile import TemporaryDirectory
from urllib.parse import unquote, urlsplit

from playwright.sync_api import sync_playwright


def resolve_file(root, name):
    path = (root / name).resolve()
    if not path.is_relative_to(root) or not path.is_file():
        raise ValueError(f"Invalid project file: {name}")
    return path


def serve_asset(route, root):
    url = urlsplit(route.request.url)
    if url.netloc != "project.test":
        return route.abort()
    try:
        file = resolve_file(root, unquote(url.path[1:]))
    except ValueError:
        return route.abort()
    route.fulfill(path=file)


def build_audio(root, clips, duration):
    if not clips:
        return []

    args = []
    filters = []
    labels = []
    for index, clip in enumerate(clips, 1):
        path = resolve_file(root, clip["file"])
        start = float(clip.get("start", 0))
        offset = float(clip.get("offset", 0))
        length = float(clip.get("duration", duration - start))
        gain = float(clip.get("gain_db", 0))
        if not all(map(math.isfinite, [start, offset, length, gain])):
            raise ValueError("Audio settings must be finite")
        if not 0 <= start < duration or offset < 0 or length <= 0:
            raise ValueError(f"Invalid audio timing for {path.name}")
        args.extend(["-i", str(path)])
        label = f"[clip{index}]"
        labels.append(label)
        filters.append(
            f"[{index}:a]atrim=start={offset}:duration={length},asetpts=PTS-STARTPTS,"
            f"volume={gain}dB,adelay={round(start * 1000)}:all=1{label}"
        )
    filters.append(
        "".join(labels) + f"amix=inputs={len(clips)}:normalize=0,"
        f"atrim=duration={duration},loudnorm=I=-17:TP=-1.5:LRA=10,apad[out]"
    )
    return ["-filter_complex_threads", "1", *args, "-filter_complex", ";".join(filters),
            "-map", "0:v", "-map", "[out]", "-ar", "48000", "-c:a", "aac", "-b:a", "192k"]


def render_movie(page, root, config, target):
    fps = config.get("fps", 60)
    duration = float(config["duration"])
    if type(fps) is not int or fps <= 0 or not math.isfinite(duration) or duration <= 0:
        raise ValueError("Expected positive duration and positive integer fps")
    args = ["ffmpeg", "-v", "error", "-f", "image2pipe", "-framerate", str(fps), "-i", "-"]
    args.extend(build_audio(root, config.get("audio", []), duration))
    args.extend([
        "-t", str(duration), "-c:v", "libx264", "-preset", "veryfast", "-crf", "16",
        "-pix_fmt", "yuv420p", "-movflags", "+faststart", str(target),
    ])
    with subprocess.Popen(args, stdin=subprocess.PIPE) as encoder:
        for frame in range(math.ceil(fps * duration)):
            data = page.evaluate("""async time => {
                await draw(time)
                return document.querySelector('canvas').toDataURL('image/png').split(',')[1]
            }""", frame / fps)
            encoder.stdin.write(base64.b64decode(data))
        encoder.stdin.close()
        if encoder.wait():
            raise RuntimeError("FFmpeg failed to encode the movie")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("project", type=Path)
    parser.add_argument("output", type=Path)
    options = parser.parse_args()
    root = options.project.resolve()
    output = options.output.resolve()
    if output.suffix.lower() != ".mp4":
        parser.error("Output must be an MP4 file")
    config = json.loads((root / "project.json").read_text(encoding="utf-8-sig"))
    resolve_file(root, "index.html")
    output.parent.mkdir(parents=True, exist_ok=True)
    with sync_playwright() as driver, TemporaryDirectory(dir=output.parent) as work:
        browser = driver.chromium.launch(channel="chrome")
        page = browser.new_page()
        page.route("**/*", lambda route: serve_asset(route, root))
        page.goto("https://project.test/index.html#render")
        page.wait_for_function("window.ready")
        movie = Path(work) / "render.mp4"
        render_movie(page, root, config, movie)
        browser.close()
        movie.replace(output)


if __name__ == "__main__":
    main()
