"""Encode silent, intent-loaded previews from genuine gameplay recordings.

Usage: python tools/build-game-previews.py /path/to/sources.json [game-id ...]
Source records contain input (video or numbered image pattern), optional fps,
optional start, and duration. Raw capture files stay outside the published site.
"""
import json
import subprocess
import sys
from pathlib import Path

sources = json.loads(Path(sys.argv[1]).read_text())
output = Path(__file__).resolve().parents[1] / "docs/site-assets/previews-v6"
output.mkdir(parents=True, exist_ok=True)
for game in sys.argv[2:] or sources:
    source = sources[game]
    duration = source["duration"]
    inputs = (["-framerate", str(source["fps"])] if "fps" in source else [])
    inputs += (["-ss", str(source["start"])] if source.get("start") else [])
    # Some original capture sequences contain adaptive-resolution frames. Keep
    # the loop timeline intact when the scaler receives a different input size.
    inputs += ["-reinit_filter", "0", "-i", source["input"]]
    for width, suffix, rate in [(640, "", "1000k"), (960, "-large", "1600k")]:
        # Match the last 0.2 seconds to the start, without a black fade or a
        # duplicated end frame. The next loop continues at frame six.
        transition = 0.2
        motion = (
            "tpad=stop_mode=clone:stop_duration=1,"
            "minterpolate=fps=30:mi_mode=mci:mc_mode=aobmc:me_mode=bidir:vsbmc=1,"
            "setpts=PTS-STARTPTS,"
            f"trim=duration={duration}"
            if source.get("fps", 30) < 30 else "fps=30"
        )
        filters = (
            f"trim=duration={duration},setpts=PTS-STARTPTS,"
            f"scale={width}:{width * 9 // 16}:flags=lanczos,setsar=1,"
            f"{motion},fps=30,settb=AVTB,split[a][b];"
            f"[b]trim=duration={transition},setpts=PTS-STARTPTS,fps=30,settb=AVTB[head];"
            f"[a][head]xfade=transition=fade:duration={transition}:offset={duration-transition},"
            f"trim=start={transition},setpts=PTS-STARTPTS,format=yuv420p[out]"
        )
        path = output / f"{game}{suffix}.mp4"
        subprocess.run([
            "ffmpeg", "-v", "error", "-y", "-threads", "2", *inputs,
            "-filter_complex_threads", "2", "-filter_complex", filters,
            "-map", "[out]", "-an", "-c:v", "libx264", "-profile:v", "baseline",
            "-level:v", "3.1", "-preset", "slow", "-crf", "23",
            "-maxrate", rate, "-bufsize", rate, "-bf", "0", "-refs", "1",
            "-g", "30", "-keyint_min", "30", "-sc_threshold", "0",
            "-r", "30", "-fps_mode", "cfr", "-pix_fmt", "yuv420p",
            "-movflags", "+faststart", str(path),
        ], check=True)
        print(game + suffix, round(path.stat().st_size / 1024), "KB", flush=True)
