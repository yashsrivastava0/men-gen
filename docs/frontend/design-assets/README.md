# Mobigen frontend design assets

Pull the branch to get these files on any computer.

**ChatGPT's frontend is one version: Living Meadow.** Open [Mobigen-Living-Meadow.html](frontend-gpt-generated/Mobigen-Living-Meadow.html) in Chrome or Edge from your checkout. It is a standalone desktop demo and works without a build or a server.

Its [guide](frontend-gpt-generated/README.md) covers the design decisions, sizes, wording, the day and night scenes, editing and rebuilding. The background masters are in `frontend-gpt-generated/Source/masters/`, the compressed web images in `frontend-gpt-generated/Source/images/`, and the prompts of the earlier image studies and the motion notes in `frontend-gpt-generated/Design history/`.

The two older versions (V1 Summer Meadow and V2 Meadow Breeze) were removed on 2026-12-23 at the owner's request (D-240). Git still has them; the guide's last section says how to get them back.

The [design references](2026-12-22/) are the owner's five app-builder screenshots and six visual references, as WebP pictures of the same width and height. The original PNG files (15 MB) are in git history, last in commit `a10cbafb`. The V4 starting assets (the first meadow picture, and copies of the dinner image, font and license that `frontend-gpt-generated/Source/` still has) were removed on 2027-01-01, with the demo's video, screenshots and earlier image studies: nothing used them. All are in git history, last in commit `a10cbafb`.

The files in `frontend-gpt-generated/` keep their original bytes; its `Checksums.txt` lists their SHA-256 values. Run the Node build from a working copy of `Source`.
