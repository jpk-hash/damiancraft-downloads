# Game artwork and previews

## Revision 3: illustrated action covers and Stuble Guys

`covers-v3` contains eleven newly generated illustrated game covers, with large
characters, saturated backgrounds and bold title lettering. These are promotional
illustrations. Stuble Guys uses a screenshot of its actual runner as the character
reference. Original PNGs remain in the working media archive; public WebP copies
retain the original dimensions and framing.

Stuble Guys has a new five-second, fixed-step 30 fps recording of its real 3D
race. Its 640px and 960px preview versions use the same fast-start, silent H.264
format as the other previews. The two gallery images are actual game captures.
All eleven previews load only on hover or manual request.

The previous wordmarks and preview assets remain archived for cached pages.

## Revision 2: wordmarks and preview refresh

The `logos-v2` wordmarks were generated for Webgames with the image generation
tool. Each game has its own emblem and four-color palette, with a shared quiet
background and readable lettering. The original generated PNG files are retained
in the working media archive; the public copies are WebP encodings at the same
dimensions. These are promotional illustrations, not gameplay screenshots.

The `previews-v5` files contain real rendered gameplay, without audio:

- Fang mich!: new six-second recording of the current game, with six ducks.
- Shopping Cart Chaos: new six-second recording of the Neon Arcade race course.
- Cheese Heist: new recording of the current expanded kitchen map, played at
  half speed as a short showcase shot.
- Teppan Chaos: re-encoded from the existing 960 × 540 cooking-round recording.
- SUS Station, WORLDGLITCH, Subcraftica and AFTERSHIFT: re-encoded directly from
  the original frame recordings, rather than the previous compressed thumbnails.
- GTA 7 Dog Edition and City Edition: re-encoded from the original 720p game
  captures, rather than the previous compressed thumbnails.

The new recordings use fixed simulation steps even when offline rendering takes
longer. Capture-only instrumentation keeps the render resolution fixed. It does
not change the published games or saved games. The Cheese Heist recording uses
the renderer without dynamic shadows and 12 captured frames per simulated
second; the two-second shot is slowed to four seconds and interpolated to 30
fps for playback. Fang mich! and Shopping Cart Chaos use 30 captured frames
per second.

Each preview has a 640 × 360 version for ordinary cards and a 960 × 540 version
for larger cards. Both use H.264 Baseline, YUV 4:2:0, a one-second keyframe interval
and MP4 fast-start. A short blend at the loop boundary avoids a black flash.
The homepage retains intent loading, a single playing preview, a three-video
cache limit and reduced-motion/data-saver preferences.

Rebuild from a source manifest with `tools/build-game-previews.py`. The manifest
accepts genuine video files or numbered JPEG sequences; source recordings are
kept outside the public repository. No music or third-party footage was added.
