---
title: Export
group: Making videos
section: 2
order: 6
---
Exporting turns your project into one video file, with the subtitles, objects and voice-over burned in, and your intro, sponsors and outro joined on. The file works everywhere: YouTube, Facebook, TikTok, your phone.

## Start an export

There are three ways, and they all open the same menu of sizes:

- The **Export** button at the top right. It shows your format, like **Export 16:9**.
- The **Export** step in the status bar at the bottom.
- **Next: Export the video**, on the right of the status bar, once the earlier steps are done.

They're greyed out until there's a video on the timeline.

After you pick a size, Kroma checks the project first. If everything's ready, the export starts straight away. If something could still be better, you see [the check before export](#the-check-before-export).

## Sizes

Pick one of three sizes. Each one shows how big the file will be for your video, like *about 75 MB*.

| Size | What the menu says | How it's made |
|---|---|---|
| **Small** | For TikTok and Facebook: they shrink videos anyway. | Squeezed to a smaller file (about 2 Mbit/s at 1080p) |
| **Standard** | Fastest: uses the Mac's video chip. Good for YouTube. | On a Mac, made by the Mac's built-in video chip (about 4 Mbit/s at 1080p) |
| **High** | Best quality, about 3× slower to export. | Close to the original quality, with better sound (192 kbit/s instead of 128) |

On Windows and Linux, **Standard** says *Quick to export. Good for YouTube.* and uses a fast setting on the processor instead of the video chip.

### How big will it be?

Rough sizes for a 5-minute video, from the estimate Kroma shows:

| Size | About |
|---|---|
| Small | 75 MB |
| Standard | 160 MB |
| High | 170 MB |

These are estimates. **High** changes the most from video to video: a calm, simple picture can come out smaller than **Standard**, a busy one bigger. A video over 1,000 MB shows in GB, like *about 1.2 GB*.

### Which one to choose

- Posting to **TikTok** or **Facebook**? Choose **Small**. They compress every upload again anyway, so a bigger file doesn't look better there, it just takes longer to upload.
- Posting to **YouTube**? **Standard** is quick and looks good.
- Keeping a master copy, or the picture has lots of fine detail? Choose **High**, and give it more time.

## The check before export

When something in the project could still be better, choosing a size opens **Before you export** (*A few things could still be better. Fix them here, or export anyway.*) instead of starting the export. It lists what it found, most important first, each with a button that fixes it:

| What it says | Why it matters | Fix button |
|---|---|---|
| **3 lines aren't translated** | They'd show in the original language. | **Translate them** (translates only the empty lines) |
| **3 lines are mixed with another script** | Chinese or Thai letters left in the translation. | **Re-translate them** (only those lines) |
| **3 lines have no voice-over** | They'd be silent in the video. | **Voice them** (makes the missing voice lines) |
| **3 lines are spoken too fast** | Their voice is sped up to fit; a shorter line sounds natural. | **Shorten them** (the same as [Fix long lines](characters-and-voices#fix-long-lines)) |
| **3 lines stay on screen far too long** | Their end runs long past their words (a speech-to-text slip). | **Fit them to the speech** (see [Lines that stay on too long](subtitles#lines-that-stay-on-too-long)) |
| **6 stretches have no subtitles** | About 95 s in all. There may be speech there that was missed. | **Find missed lines** (see [Find missed lines](subtitles#find-missed-lines)) |

Some things to know:

- The two voice-over checks (no voice-over, spoken too fast) only appear while the voice-over is on. A line counts as too fast when its voice is sped up more than 1.25×.
- The stretches without subtitles only count when they add up to at least 30 seconds, or 5% of the video if that's longer, so a few short pauses don't stop you.
- While a fix runs, its button spins and the other buttons wait. The list updates as things are fixed. When nothing's left, the window says **Ready to export** (*Everything looks right.* · *Every line is translated, voiced and timed.*) and its button becomes **Export**.
- **Export anyway** always goes ahead with the size you picked, whatever is left on the list. **Cancel** closes the window without exporting.

## What you get

Every export is an **MP4** video (H.264 picture, AAC sound) at 30 frames a second, the format every platform accepts. Its size in pixels comes from the format you chose in **Style**:

| Format | Pixels |
|---|---|
| 16:9 | 1920 × 1080 |
| 9:16 | 1080 × 1920 |
| 1:1 | 1080 × 1080 |

The file is set up to start playing before it has fully loaded, which helps when it's played online.

## Your intro, sponsors and outro

If you've added an intro, sponsors or an outro in [Style → Brand](style-and-objects#brand), every export gets them, joined in order: the intro, the sponsors that play after it, your video (cut where a sponsor plays in the middle), the sponsors before the outro, then the outro.

- Each part is fitted to the format like your video, with the same **When it doesn't fit** setting, and fades in and out when **Fade in and out** is on.
- Your subtitles, objects and voice-over stay on your video. They never show over a brand part.
- The finished video is longer than your timeline. **Brand** shows how long it will be: *Exported length: 05:42*. The file size each [size](#sizes) shows counts only your own video, so the file comes out a little bigger.
- To export one video without them, turn off **Add them to this video** in **Brand**.

**Before you export** checks only your own video: the brand parts don't change what it finds.

## Following the export

While it works, a progress bar shows at the top right, next to the buttons:

1. **Drawing subtitles 25/312**: Kroma draws each subtitle as a picture, so the export looks exactly like the preview.
2. If there's a voice-over, Kroma puts the voice track together.
3. **Exporting · 1:23 / 5:00**: the video itself, with how far it has got. The total counts your intro, sponsors and outro too.

The **Export** button becomes **Cancel export** while it runs. Press it to stop.

When it's done, Kroma says **Export finished** with the file's location, and opens the folder with the new video selected.

The **Export** step in the status bar then has its green tick, for as long as nothing in the video changes. Kroma knows an export by what's in the project and by its files' names (not their full paths), so a project opened on another computer from a cloud library still matches its export. Projects exported before 0.11 show as not exported once after updating; export or post them again and they match from then on.

## Where the file is saved

Exports go straight into your export folder. By default that's `Exports` in your [library](projects-and-files#the-kroma-studio-library-folder), for example:

- Mac: `Movies/Kroma Studio/Exports`
- Windows: `Videos/Kroma Studio/Exports`
- With the library in Google Drive: `My Drive/Kroma Studio/Exports`

The file is named after the project and the format, like `My drama (9x16).mp4`. Kroma never overwrites a file: if that name is taken, it saves `My drama (9x16) (2).mp4`, and so on.

To change this, open **Settings → Folders**:

- **Export folder**: press **Change…** to pick another folder, **Reset** to go back to the default, or **Open** to see it.
- **Ask where to save each time**: turn it on to choose the name and place for every export. Off (the default), Kroma saves straight into the folder.

Subtitle `.srt` files saved from **Post** go to the same folder. See [Posting](posting).

## With a voice-over

If you made a voice-over (see [Characters & voices](characters-and-voices)), it's mixed into the export, as long as the voice-over is on (the switch in the heading of the **Voice** panel).

### Removing the original voices

A voice-over sounds best without the original speech underneath. **Remove the original voices** (in **Voice → Mix**) keeps the music and sound effects and drops the original speech. It's on unless you turn it off.

Usually Kroma does this right after the voice-over is made. If it hasn't happened yet, Kroma does it when you press export, before the export starts. That takes about 40 seconds per 5 minutes of video on a recent Mac or PC, and it's instant afterwards.

How loud things are in the export:

- With the voices removed, the background plays at the **Music & effects** level (100% by default).
- With **Remove the original voices** off, the original sound plays at the **Original sound** level (15% by default) under the voice-over.

If removing the voices fails, Kroma tells you *"The original voices are still in"*, and the original sound plays quietly under the voice-over. Try again from **Voice → Mix**.

If some lines don't have a voice yet, Kroma warns you: *"Some lines have no voice yet; they'll be silent. Press 'Make voice-over' to fill them."*

## When an export fails

If the export stops with an error, Kroma saves the full details as `last-export-error.log` in its settings folder (on a Mac: `~/Library/Application Support/Kroma Studio`). Attach that file to a [GitHub issue](https://github.com/Heang-Dev/KROMA.STUDIO/issues) so it can be fixed. See [Troubleshooting](troubleshooting).

If the top of the window says **Missing ffmpeg**, the tool that makes the video isn't installed. It shows the command to install it.
