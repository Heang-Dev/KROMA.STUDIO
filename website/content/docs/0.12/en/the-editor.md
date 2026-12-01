---
title: The editor
group: Getting started
section: 1
order: 4
---
This page is a tour of Kroma's main window: what each part is called, what it does, and where to find things. Once you know the parts, the rest of the docs will make more sense.

## The window at a glance

From top to bottom and left to right:

| Part | Where | What it's for |
|---|---|---|
| **Title bar** | Top | Project name, undo and redo, new, open and save, the notification bell, **Export** (in the editor) |
| **Left rail** | Far left | Switches the tools panel: Media, Translate, Voice, Style, Objects, Post; then the pages Voices, Story, Downloads and Batch; Settings at the bottom |
| **Tools panel** | Next to the rail | The tools for the item you picked in the rail |
| **Preview** | Centre | Plays the video with your subtitles, voice-over and objects |
| **Subtitles list** | Right | Every subtitle line, ready to read and edit |
| **Timeline** | Below | Your video clips and subtitle blocks over time |
| **Status bar** | Very bottom | The steps of the job, what's done, and **Next** (the steps show in the editor); Batch, the voice engine and updates on the right |

When you first open Kroma with no video, the preview says **សូមស្វាគមន៍** (welcome) and tells you to paste a video link or import a file on the left, then press **Make Khmer subtitles**.

## The title bar

From left to right:

- **Kroma**, then the **project name**. Click the name to rename the project. A small grey dot after it means there are changes not saved to a file yet.
- **Undo** and **Redo** (`⌘Z` and `⇧⌘Z` on a Mac, `Ctrl+Z` and `Ctrl+Shift+Z` on Windows and Linux). They're greyed out when there's nothing to undo or redo.
- On the right: **New project** (`⌘N`), **Open project** (`⌘O`) and **Save project** (`⌘S`). Press `⇧⌘S` to save a copy under a new name.
- The **Notifications** bell, with a number for new ones. It keeps everything that finished or failed. See [Notifications](notifications).
- The **Export** button. Its label shows the current format, for example **Export 16:9**. Click it to choose a size: **Small**, **Standard** or **High**, each with an estimated file size. It's greyed out until there's a video on the timeline. It shows only in the editor: the other pages (Voices, Story, Downloads, Batch) have nothing to export. If something could still be better (lines not translated or without a voice-over, for example), choosing a size first opens **Before you export**, with a fix for each; **Export anyway** goes ahead. See [The check before export](export#the-check-before-export).

While a video exports, a progress bar appears next to the buttons and **Export** becomes **Cancel export**. See [Export](export).

On a Mac, the window buttons (close, minimise, full screen) are at the top left. On Windows and Linux they're at the top right, and they follow the light or dark theme.

## The left rail

The narrow column of icons on the far left. Click one to open its tools in the panel next to it:

| Item | What's in it | Docs |
|---|---|---|
| **Media** | **Download from a link** (paste a link, click **Get**), your **Media** list with **Import** for files on your computer and a **⋯** menu on each video, and **Your downloads**: the videos you downloaded before | [Downloading](downloading) |
| **Translate** | **Auto Khmer subtitles**: choose the **Spoken language** and **Translate to**, then **Make Khmer subtitles**, or **Do everything** for subtitles, translation and voices in one click. Also **Notes for the translator**, the **Series glossary**, **Recap narration** and **Step by step** | [Subtitles](subtitles), [Translation](translation) |
| **Voice** | The voice-over (its on/off switch, the **Voice** picker with ▶ on every voice, and the speed), **Characters**, the **Mix** of voice-over and original sound, and **Fine-tune: timing and emotion** | [Characters and voices](characters-and-voices) |
| **Style** | The **Subtitle style** (size, position, bilingual, presets, animation, font, **Fine-tune the look**), then **Format** (16:9, 9:16, 1:1) with **When it doesn't fit**, **Brand** (your intro, sponsors and outro), **Whole series** and **Channel presets** | [Style and objects](style-and-objects) |
| **Objects** | **Hide original subtitles**, **Blur area** (blurred or pixelated), **Image** and **Text** on top of the video | [Style and objects](style-and-objects) |
| **Post** | **1 · Posts** (AI-written titles and text), **2 · Post to**, **Cover** and **Subtitle files** | [Posting](posting) |
| **Voices** | Your whole voice library. It opens as its own page in place of the editor | [Voice library](voice-library) |
| **Story** | Story studio: a script read with a different voice for every character | [Story studio](story) |
| **Downloads** | The Download Center: whole series, playlists and channels, one project per video | [Downloading](downloading#the-download-center) |
| **Batch** | Every step on many videos, one after another, then **Ready to post**. A dot shows while it runs (blue) or when a video failed (red) | [Batch](batch) |
| **Settings** | The gear at the bottom (`⌘ ,`). Opens Settings as a full page | [Settings](settings) |

The Translate panel's title and button follow the language you translate to. If you pick Thai, they say **Auto Thai subtitles** and **Make Thai subtitles**.

### Full pages

**Voices**, **Story**, **Downloads** and **Batch** each replace the tools panel, preview, subtitles and timeline with their own page. Click any editor item in the rail (for example **Media**) to go back. Downloads and a batch keep going while you're on another page.

While **Batch** is processing, it uses the editor itself: a bar across the top says **Batch running**, and **New**, **Open** and **Save** wait until it's done. Your own project comes back afterwards. See [Batch](batch#processing).

**Settings** fills the whole window. On the left there's **Back to app**, a **Search settings** box (`⌘F`), and the list of pages. Press `Esc` or click the **×** at the top right to go back to the editor.

## The tools panel

The panel next to the rail shows the tools for the rail item you picked. It scrolls if the tools don't fit. Every panel opens at its top: switching panels never leaves you halfway down. Long jobs, like downloading or translating, show their progress right in the panel, so you can see what's happening without leaving your place.

## The preview

The preview plays your video exactly as it will export: the format you chose, your subtitles in their style, the voice-over, and any objects.

- Click the video, or press `Space`, to play and pause.
- Below the video, the player bar: on the left the current time (click it and type a time, like `12:30`, to go there); in the middle **Go to the start** (`Home`), **Previous line** (`↑`), **Back 5 seconds** (`⇧←`), **Play** / **Pause**, **Forward 5 seconds** (`⇧→`) and **Next line** (`↓`); on the right the total length, then:
  - **Preview with the intro, sponsors and outro (as exported)** (a clapperboard), only when the video has an intro, a sponsor or an outro in [Brand](style-and-objects#brand). See [Preview with your brand](#preview-with-your-brand).
  - **Replay this line** (`R`): plays the current line again from its start.
  - **Repeat this line** (`L`): plays the line over and over while you work on it. Press it again (**Stop repeating the line**) to stop.
  - **Playback speed**: 0.5×, 0.75×, 1× (normal), 1.25×, 1.5× or 2×. The voice-over follows the speed. It's only for watching: the export isn't changed.
  - **Mute** (`M`), and **Turn the sound on** again.
  - **Original**, **Voice** and **CC**: switches for what the preview plays. **Original** is the video's own sound, **Voice** the voice-over (it shows only once the video has a voice-over), **CC** the subtitles. Click one to turn it off (it shows crossed out), and again to turn it back on. They're for watching only (*preview only*): the export keeps them all. Turn **Original** off to hear only the voice-over, or **CC** off to watch the picture without subtitles.
- Objects (text, images, blur boxes) can be dragged on the preview to move them, and resized from their corner.

### Preview with your brand

The intro, sponsors and outro from [Brand](style-and-objects#brand) are added when you export, so the preview normally plays only your video. To watch it the way it will be exported, press **Preview with the intro, sponsors and outro (as exported)** in the player bar. The button stays highlighted while it's on; press it again (**Preview without the intro, sponsors and outro**) to go back. It only shows while the video has an intro, a sponsor or an outro, with **Add them to this video** on.

With it on, press play:

- **From the start**, the intro and the sponsors **After the intro** play first, then your video. Played from anywhere else, the video starts right away.
- **At a sponsor In the middle**, your video stops, the sponsor plays, and your video carries on from that moment.
- **At the end**, the sponsors **Before the outro** play, then the outro.

Each part plays as it's exported: a video only its trimmed part, at its volume; a title card for its length; both with the fade when **Fade in and out** is on. A tag at the top left names the part (**Intro**, **Sponsor 1**, **Outro**), and **Skip** at the bottom right goes on to the next part, or back to your video. Pausing stops the part that's playing.

## The Subtitles list

The panel on the right lists every subtitle line. The header shows how many lines there are and how many are translated, for example "120 lines · 118 in Khmer".

Each line shows:

- Its **time** (start → end). Click the time to jump the video there.
- The **original line** in grey, when there is one.
- The **translated line** underneath. Click it and type to fix it. Lines not translated yet say "Not translated yet".
- Once you've set up characters, a chip showing **who says the line**. Click it to pick another character, **Default voice**, or **New character…**.
- Quick actions, floating over the line's top right corner when you point at it: **Re-translate this line**, **Copy the translation** and **Delete line**. See [Quick actions on each line](subtitles#quick-actions-on-each-line).
- An orange **Mixed script** chip with **Fix** when letters of another language are mixed in; a bar at the top counts them, with **Fix all**.

The buttons at the top right: **Import an .srt file**, **Find and replace**, and **Add a line at the playhead** (a new 2-second line at the current time). Under them, **Find in subtitles** filters the list to lines that contain your words, in either language.

While the video plays, the list glides along with it, like a teleprompter: the line being said stays in the middle, highlighted, and the others dim. Scroll the list yourself and it waits a moment (about 2.5 seconds) before following again. See [The Subtitles list](subtitles#the-subtitles-list).

## The timeline

The timeline along the bottom has up to three tracks: **Subtitles** on top, **Voice** (while the voice-over is on) and **Video** below. Above them are:

- the **Overview** bar: the whole video at once, with where the subtitles are, a marker for every line that needs work, and a box for the part on screen. Drag the box to scroll, or click to jump. See [The Overview bar](subtitles#the-overview-bar).
- the time ruler, with marks spaced for the zoom and the exact time under the pointer. See [The time ruler](subtitles#the-time-ruler).

- Click or drag on the ruler or a track to move the playhead (the line that marks the current time).
- **Video clips**: drag a clip to reorder it, or drag its edges to trim it. Select a clip and the toolbar shows its **speed** (0.5× to 2×) and **Reframe** (zoom into part of the picture, and choose which part stays). See [Clip speed](subtitles#clip-speed) and [Reframe](subtitles#reframe).
- **Subtitle blocks**: drag to move a line, or drag its edges to change when it starts and ends. Double-click one to type into it, right-click it for more. Lines that overlap sit on rows of their own.
- The toolbar: **Split at the playhead** (`S`), **Delete the selection** (`Delete` or `Backspace`), **Add subtitle**, the **to fix** count of lines still missing something, then on the right **Expand: show every line in full**, the **⋯** menu (**More timeline options**), **Zoom out**, a zoom slider, **Zoom in**, and **Fit the whole video**.
- Hold `⌘` (or `Ctrl`) and scroll, or pinch on a trackpad, to zoom around the pointer. A plain mouse wheel scrolls along the timeline; **Shift** + wheel scrolls through the rows.
- Press `←` or `→` to step one frame, **Home** / **End** for the start / end, **↑** / **↓** for the previous / next subtitle line, and `Esc` to clear the selection.
- While the video plays, the timeline scrolls smoothly, keeping the playhead about a third of the way across. It also follows the playhead wherever it jumps, and keeps its zoom when you come back from another page.

When something is selected, the toolbar tells you what you can do with it, for example "Subtitle selected · drag to move, edges to retime, double-click to type". Before there's a video, the timeline shows **Add a video to start** with an **Add a video** button. Everything about editing lines on the timeline is in [Subtitles](subtitles#the-timeline).

### Your intro, sponsors and outro on the timeline

The intro, sponsors and outro from [Brand](style-and-objects#brand) are added only when you export, so the timeline stays your content and nothing on it moves. Locked marks on the **Video** track show where they'll go:

- **Before the video**: a dark tag at the start, like **Intro 00:05** (or **Intro + Sponsor**, with the sponsors that play after the intro), with their total length.
- **In the middle**: an amber line where each sponsor plays, with a **Sponsor** tag and its length. It sits in a gap between two subtitle lines.
- **After the video**: a striped block after the end of your last clip, like **Sponsor + Outro 00:12**, as long as they play.

You can't drag them. Click one to open **Style**, where you change them. With **Add them to this video** off, the marks don't show.

## The status bar

The thin bar along the very bottom of every page shows the whole job, start to finish:

**Video → Subtitles → Khmer → Characters → Voices → Style → Export**

- Each step has a number, or a green tick when it's done.
- Click a step to open its panel. **Export** opens the export sizes, then [the check before export](export#the-check-before-export) when something's left to fix.
- The steps show only in the editor. On the other pages (Voices, Story, Downloads, Batch) the bar keeps just **Next**, which takes you back to the editor.
- **Characters**, **Style**, and **Voices** (while the voice-over is off) are marked **optional**. Subtitles alone make a finished video.
- The **Khmer** step shows the language you translate to, so it reads **Thai** if you translate to Thai.
- On the right, **Next** always points at the first step still to do, for example **Next: Get the subtitles** or **Next: Export the video**. When everything is done it says **All done**.

On the right end:

- **2 running**, while work goes on in the background (or **1 done** / **1 failed** for a while after it ends). Click it for the list: see [Work in the background](#work-in-the-background).
- **Batch · 3/5**, while a batch runs. Click it to open Batch.
- The **voice engine**: **Voice engine on**, **Voice engine off · Start**, **Voice engine not installed**, **installing…** or **starting…**. Click it to start the engine, or to open its settings. See [The voice engine](voice-engine).
- **Check for updates**, or an update's progress, or **Restart to update** after you hide an update card. See [Updates](updates).

### Work in the background

Translations, voice-overs, exports, downloads and the like keep going while you work somewhere else. The status bar, on every page, says how many are running, like **2 running**. When nothing's running but something finished in the last 15 minutes, it says **3 done**, or **1 failed** when something failed. With nothing running or recent, it doesn't show.

Click it to open the list, headed **Working in the background** (or **Nothing running now**). Each job shows its name, a chip saying where it belongs (**Translate**, **Voice**, **Objects**, **Post**, **Media**, **Downloads**, **Batch**, **Story**, **Voices**, **Settings**…), its progress bar and its latest message:

- Click a job to go to its page or panel.
- Press **×** on a running job to cancel it.
- The Download Center's queue and a running batch show as one row each, like **Downloading 2 of 12** or **Batch · 3/5**.

Under it, **Finished recently** lists up to 6 jobs that ended in the last 15 minutes, with the error for the ones that failed. Everything that finished is also kept under the [bell](notifications).

## Resizing panels

Three parts can be resized by dragging their edge: the **tools panel** (its right edge), the **Subtitles list** (its left edge), and the **timeline** (its top edge).

| Panel | Smallest | Default | Largest |
|---|---|---|---|
| Tools panel | 300 px | About a quarter of the window (360–440 px) | 600 px |
| Subtitles list | 300 px | About a quarter of the window (360–440 px) | 680 px |
| Timeline | 140 px | 220 px | 560 px |

The timeline also grows by itself (up to 300 px) when more rows of subtitle lines appear, so the **Voice** and **Video** tracks stay in view; **Expand** lets it take up to half the window. Double-click an edge to put that panel back to its default size. You can also click an edge and use the arrow keys. Kroma remembers your sizes on this computer.

## Light, dark and interface size

- **Theme**: in **Settings → Appearance**, choose **Dark** (the default), **Light**, or **System** (follows your computer's setting).
- **Interface size**: makes everything bigger or smaller, like zooming a web page. Choose from 70% to 140% in **Settings → Appearance** (90% by default), or press `⌘+` / `⌘−`, and `⌘0` for 100%. On Windows and Linux use `Ctrl` instead of `⌘`. The same items are in the **View** menu.

## More than one window

You can work on two projects side by side. Open a **New Window** with:

- **File → New Window**, or `⇧⌘N` (`Ctrl+Shift+N` on Windows and Linux).
- Right-click Kroma in the Dock (Mac) or the taskbar (Windows) and choose **New Window**.

Each window has its own project and its own autosave. The first window's project reopens next time you start Kroma. If you close an extra window whose project isn't saved to a file, Kroma asks **Close this window?** first: choose **Cancel** and press `⌘S` to keep your work.

Opening Kroma again while it's running doesn't start a second copy. It brings the open window to the front.

## Autosave

Kroma saves your open project automatically a moment after every change, and reopens it when you start Kroma again ("Reopened your last project."). To keep a project for later, or move it to another computer, save it as a `.kroma` file with **Save project**. See [Projects and files](projects-and-files).

All shortcuts are listed in [Keyboard shortcuts](keyboard-shortcuts).
