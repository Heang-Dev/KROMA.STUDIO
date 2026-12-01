---
title: Subtitles
group: Making videos
section: 2
order: 3
---
Before Kroma can translate, it needs the original lines: what's said, and when. This page covers getting those lines, fixing them in the **Subtitles** list, and timing them on the timeline.

## Where the lines come from

Kroma has two ways to get the original lines.

| Way | When it's used | Good to know |
|---|---|---|
| **The site's subtitles** | The video was downloaded with the site's own subtitles (Chinese first, then English, then any language the site has) | Instant, and usually exact. No key needed. |
| **Speech to text** | Every other time | Listens to the video. In the cloud with a key (see [Add your keys](configuration)), or on this computer with no key (see [On this computer](#on-this-computer)). |

When you press **Make Khmer subtitles** in **Translate**, Kroma picks for you: the site's subtitles if the video has them, speech-to-text if not. It gets **every** line of the video first, and only then translates, so every line gets translated.

A site's subtitles can skip parts (Bilibili's automatic ones, for example). When they leave more than half a minute of the video without lines (and at least 5% of it), and speech-to-text is ready (a key, or uv for **On this computer**), Kroma also listens to those stretches before translating, and says so: *The site's subtitles skipped some speech: 4 more lines were found.*

To run just one part, use the **Step by step** section of **Translate**:

- **Use the site's subtitles**: shows only when the video has the site's subtitles.
- **Speech to text**: listens to the video, even when site subtitles exist.

Either one **replaces** the lines of that video. If you already have lines there, Kroma asks first (*Get the subtitles again?*), because that would replace any you fixed by hand. Undo (⌘Z / Ctrl+Z) brings them back. When it's done you'll see a message like **312 subtitle lines ready.** If nothing was heard, it says **No speech was found.**

## Speech to text

### Spoken language

In **Translate**, set **Spoken language** before you start: **Chinese (Mandarin)** (the default), **Cantonese**, **English**, **Korean**, **Japanese**, **Thai**, **Vietnamese**, or **Detect automatically**. Choosing the right one gives better results than letting it guess.

### Services

Choose the service in **Settings → Speech to Text**:

| Service | Cost | Speed |
|---|---|---|
| **On this computer** | Free, no key, nothing sent online. Needs uv. | Slower, especially on older computers. See [On this computer](#on-this-computer). |
| **Gemini** (default) | Uses your Gemini key from **Settings → Translation**, nothing else to set up | Very accurate, with punctuation. About a minute for every 2 minutes of speech. |
| **Groq** | Free key | The fastest: Whisper large-v3, a whole movie in about a minute. |
| **OpenAI** | Paid | Whisper. |

There's also a custom option under **Advanced** for any OpenAI-compatible service (an **Endpoint** and a **Model**).

### On this computer

**On this computer** runs Whisper on your own computer: no key, nothing sent online, free. Pick a **Model** in **Settings → Speech to Text**: **Fast · 150 MB**, **Good · 500 MB** (the default) or **Best · 1.5 GB**. Bigger is more accurate, and slower.

- The first time, it downloads the tool and the model once: *Getting speech-to-text ready (first time only: a download of about 500 MB)*. Then you'll see `Transcribing on this computer · 2:10 of 12:40`.
- It skips music and silence itself, so it makes up fewer lines there.
- It needs the free tool **uv**, the same one that removes voices (see [Installation](installation#optional-uv-for-removing-voices-and-speech-to-text)).
- **You don't have to choose it.** When the service you chose has no key yet and uv is installed, Kroma uses this computer by itself. So the **Speech to text** button works with no key too.

### How it works

In the cloud, Kroma cuts the sound into pieces (2 minutes each for Gemini, 10 minutes for Whisper) and sends several at once. You'll see `Transcribing with Gemini · 3/12 parts`. How many go at once is **Parallel requests** in **Settings → Translation** (2, 4, 6 or 8; 4 by default). Lower it if a service says you're sending too much.

Kroma also tidies the result:

- Long lines are split at their punctuation, so each line is one readable sentence (no more than about 7 seconds).
- Lines that speech-to-text often invents over music or silence in Chinese videos (like "thanks for watching") are dropped.
- A line is only dropped as "not speech" when speech-to-text is both fairly sure it isn't speech and unsure of the words. Real dialogue under background music (cartoons, dramas with a score) is kept.
- A line repeated by mistake is removed.

If Gemini's main model is busy or its free daily limit is used up, Kroma uses the lighter **Flash-Lite** model for those parts. You'll see **lines ready, lower accuracy**. For full accuracy on long videos, add a free Groq key.

### Listening again to the gaps

Speech-to-text can still miss speech, mostly under loud music. So after the first pass, Kroma looks for every stretch of **5 seconds or more** with no lines, listens to each again in short pieces (at most a minute each, where it catches the most), and adds what it hears there. You'll see `Listening again to 6 quiet stretches · 2/6`. New lines only go into the gaps, never over a line that was already there. If this second listen fails, the first pass is kept, and you can fill the gaps later.

### Find missed lines

For a project you already have, open the timeline's **⋯** menu and choose **Find missed lines (6 stretches without lines)** (it says how many). It listens only to the stretches without lines in the first video, adds the lines it finds (*Found 4 missed lines*), and translates them straight away. Your other lines aren't touched. When there's nothing to find, it says *No missed speech in the 6 stretches without lines.* The item only shows when there are such stretches; the [Overview](#the-overview-bar) bar shows where they are.

### Lines that stay on too long

Speech-to-text sometimes stretches a short line's end over the music or silence after it, so a few words stay on screen for 20 seconds or more. Kroma treats a line as too long when it lasts **more than 7 seconds** and **more than three times the time its words take to say, plus a second**. It reckons that time from the original line: about 4.5 characters a second for Chinese, about 10 letters a second for other languages.

To fix them, open the timeline's **⋯** menu and choose **Fit 3 too-long lines to their speech** (or **Fit 1 too-long line to its speech**). It shows next to **Find missed lines**, only when there are such lines. The export check offers the same fix as **Fit them to the speech** (see [The check before export](export#the-check-before-export)).

Kroma listens to each of those lines again (`Listening to 3 lines again · 1/3`) and moves its end to where its speech stops, a moment after the last words. A line only ever gets shorter: its start and text stay as they are, and if nothing is heard, the end is set from the length of its words. You'll see *Fitted 3 lines to their speech.*; **Undo** (`⌘Z` / `Ctrl+Z`) puts the old timing back.

This uses the [speech-to-text service](#services) chosen in **Settings → Speech to Text**: your Gemini key when **Gemini** is chosen, otherwise that service's key (a free Groq key, for example), or this computer when that service has no key and uv is installed. It only works on lines from the first video on the timeline.

## The Subtitles list

The **Subtitles** panel on the right lists every line. Its header shows the count, like **312 lines · 298 in Khmer**.

Each line shows:

- **The time**, like `00:12.40 → 00:15.00`. Click it to jump the video to that line.
- **The original line**, in grey. You can select and copy it.
- **The translation**, below it. Click and type to change it. An empty one says **Not translated yet**.
- **Who says it**, a coloured dot with a name, once the video has characters (see below).
- **The emotion** the voice-over says it with, a small chip next to the time. See [Emotion for each line](characters-and-voices#emotion-for-each-line).
- **How much it's sped up**, for a voiced line that runs faster than normal, like **1.41×**: amber when it may sound rushed, red at the limit. See [How fast each line runs](characters-and-voices#how-fast-each-line-runs).
- **Quick actions**, floating over the line's top right corner (see below).

The time, the length and the speaker sit on one line, so the list stays tidy in a narrow panel.

While the video plays, the list glides smoothly along with it, like a teleprompter, instead of jumping a line at a time: the line being said stays in the middle, highlighted, and the other lines dim. Point at a dimmed line to read it. Scroll the list yourself and it waits a moment (about 2.5 seconds) before following again. Clicking a line on the timeline scrolls to it here too, and clicking a line's time here moves the timeline to it.

While a translation runs, the Khmer lines appear in the list batch by batch as they're translated. See [Translation](translation#translate-the-video).

### Quick actions on each line

Each line has three small buttons that float over its top right corner. They show when you point at the line, and stay on the selected line:

| Button | What it does |
|---|---|
| **Re-translate this line** | Translates just this line again, with your translator, notes and glossary. Shown when the line has an original. |
| **Copy the translation** | Copies the translated line. Before it's translated, the button is **Copy the original** and copies the original line. A tick shows it worked. |
| **Delete line** | Removes the line. **Undo** brings it back. |

A re-translated line gets the same check as a full translation: if it comes back mixed with another script, it's fixed (see [The wrong-script check](translation#the-wrong-script-check)).

### Lines mixed with another script

A translated line with letters of another language in it (Chinese left in, Thai inside Khmer) shows an orange **Mixed script** chip under its time, *Letters of another language are mixed in.*, with **Fix**. **Fix** re-translates that line.

When there are some, a bar at the top of the list counts them, for example **3 lines are mixed with another script**, with **Fix all** to re-translate them all at once. Projects translated before 0.5.2 can be cleaned up in one click this way.

### Buttons at the top

| Button | What it does |
|---|---|
| **Import an .srt file** | Loads lines from an `.srt` or `.vtt` file. This **replaces all** the lines (Kroma asks first when you have some). If the file is in Khmer, the lines go in as translations; otherwise as original lines. |
| **Find and replace** | Changes a word in every translated line at once. See [Translation](translation#find-and-replace). |
| **Add a line at the playhead** | Adds an empty 2-second line where the playhead is. Type the text into it. |

### Find in subtitles

The **Find in subtitles** box above the list hides every line that doesn't contain your words. It searches both the original and the translation. Clear the box to see everything again.

### Speaker colours

After you find the characters in **Voice** (see [Characters & voices](characters-and-voices)), each line shows who says it, with that character's colour. Click the name to choose another character, **Default voice**, or **New character…**.

### Undo

Made a mistake? Press **Undo** at the top (`⌘Z`), and **Redo** (`⇧⌘Z`) to bring it back. Only real changes count: clicking into a line or the title without changing anything adds no undo step, and doesn't clear **Redo**.

## The timeline

The timeline at the bottom has, from the top: the [Overview](#the-overview-bar) bar, the [time ruler](#the-time-ruler), and these tracks:

- **Subtitles**: one block per line, with the Khmer on top and the original line under it, and the speaker's colour along its left edge. Lines that overlap go on rows of their own, so none hides another (the track then says, for example, **Subtitles (3 rows)**). Hover a block to read its whole text, its times and its speaker.
- **Voice** (while the voice-over is on): when each line's voice really plays. See [What's missing](#what-s-missing).
- **Video**: your clips, with small pictures and the sound's waveform. Your intro, sponsors and outro show here as locked marks, since they're only added when you export: see [Your intro, sponsors and outro on the timeline](the-editor#your-intro-sponsors-and-outro-on-the-timeline).

### What's missing

- A line that isn't translated yet is dashed, says **Not translated yet**, and has a yellow dot.
- A translated line mixed with another script (see [Lines mixed with another script](#lines-mixed-with-another-script)) has an orange dot.
- A translated line with no up-to-date voice-over has a red dot, and a red striped **No voice-over yet** block in the **Voice** track.
- The toolbar counts them, for example **3 to fix**; point at it to read what they are (*1 not translated · 1 mixed with another script · 1 without a voice-over*). Click it, or its arrows (**Previous line to fix**, **Next line to fix**), to jump from one to the next. When nothing's left it says **Every line is ready**.
- In the **Voice** track, each green block is one voice line, from when it starts to when it ends. A sped-up line shows its speed (for example **1.3×**). A line that runs past the start of the next one is red (**runs late**). Click a block to go to its line.

### Seeing every line in full

**Expand: show every line in full** (next to the **⋯** menu) makes the rows taller so each block shows two lines of Khmer, the original, its start time, length and speaker. It also zooms in until a typical line is wide enough to read. Press it again (**Collapse the timeline**) to go back to the size and zoom you had.

### The Overview bar

The **Overview** bar, above the ruler, shows the whole video at once, whatever the zoom:

- where the subtitles are (and so where the gaps are),
- a marker for every line that needs work: yellow (not translated), orange (mixed with another script), red (no voice-over),
- the playhead,
- a box for the part of the timeline on screen.

Drag the box to scroll the timeline, or click anywhere on the bar to jump there.

### The time ruler

The ruler has labelled marks with smaller marks between them, spaced for the zoom: tenths of a second when you're zoomed in, minutes or hours for long videos. Point at the ruler or a track to see the exact time under the pointer, with a guide line down through the tracks.

### Moving around

- Click the time ruler to move the playhead there, or drag the playhead's handle.
- Press **Space** to play or pause.
- Press `←` or `→` to step one frame, or hold **Shift** for 5 seconds.
- Press **Home** or **End** to go to the start or the end.
- Press **↑** or **↓** to go to the previous or next subtitle line. The playhead goes to the line's start and the line is selected.
- Click the time under the preview and type a time, like `12:30`, `1:02:03` or `90` (seconds), then press Enter to go there. **Esc** cancels.
- The mouse wheel scrolls along the timeline; **Shift** + wheel scrolls through the rows. A trackpad's sideways swipe scrolls along too.

While the video plays, the timeline glides along with it: the playhead moves right until it's about a third of the way across, then stays there while the lines slide past, so you can always see what's coming next (it no longer jumps a screen at a time). When the playhead jumps somewhere out of view, for example when you click a line in the **Subtitles** list, the timeline follows it there too, so the playhead is always in view.

### Zoom

Use **Zoom out**, the zoom slider and **Zoom in** at the top right of the timeline. **Fit the whole video** shows everything at once. You can also pinch on a trackpad, or hold `⌘` and scroll, to zoom around the pointer.

The timeline keeps its zoom and position when you go to another page and come back. A new project opens zoomed so its lines can be read.

### Timing a line

Click a subtitle block to select it. The bar above says *Subtitle selected · drag to move, edges to retime, double-click to type*.

- Drag the middle of a block to move the line earlier or later.
- Drag its left or right edge to change when it starts or ends. A line is never shorter than 0.2 seconds.
- While you drag, the line's start, end and length show above it. Its edges snap to the other lines' edges and to the playhead. Turn that off in the **⋯** menu (**Snap to other lines and the playhead**).

With the voice-over on, the preview and the export show a voiced line while its voice plays, not exactly at the times set here. See [Subtitles follow the voice](characters-and-voices#subtitles-follow-the-voice).

### Editing a line on the timeline

- **Double-click** a block to type its Khmer right there. The original line shows above the box. **Enter** saves, **Shift+Enter** starts a new line, **Esc** cancels.
- **Add subtitle** puts a new, empty 2-second line at the playhead (shorter if the next line or the end of the video comes first) and opens it for typing.
- **Right-click** a block for:
  - **Edit the text**
  - **Split at the playhead**: cuts the line in two where the playhead is. The text stays with the first half.
  - **Merge with the next line**: one line from this one's start to the next one's end, their texts joined.
  - **Duplicate**: a copy right after it.
  - **Delete**
- `S` splits the selected line when the playhead is on it, and the video otherwise.

### The ⋯ menu

**More timeline options** has these parts:

- **Show**: **The original line under the Khmer**, **The voice-over track**, and **Snap to other lines and the playhead**. Kroma remembers these on this computer.
- **Selected line**: the same actions as the right-click menu.
- **Fix** (only when there's something to fix):
  - **Find missed lines (6 stretches without lines)** listens again to the stretches with no lines and translates what it finds. See [Find missed lines](#find-missed-lines).
  - **Fit 3 too-long lines to their speech** listens again to the lines that stay on screen far longer than their words and ends each where its speech stops. See [Lines that stay on too long](#lines-that-stay-on-too-long).
  - **Re-translate 3 mixed lines** translates again just the lines mixed with another script, without translating everything again.
- **Clear**:
  - **Clear the Khmer text…** empties the translation of every line and keeps the original lines.
  - **Remove all voice-overs…** removes every voice recording. Make them again in **Voices**.
  - **Delete all subtitles…** deletes every line and its voice-over.
  - **Clear the timeline…** removes the video clips and every subtitle line. Your files stay in **Media**.

  Each one asks first, and **Undo** (`⌘Z`) brings everything back.

### Cutting the video

Click a clip to select it (*Video clip selected · drag to reorder, edges to trim*).

- **Split at the playhead** (the scissors, or press `S`) cuts the clip in two where the playhead is (or the selected subtitle line, when the playhead is on it).
- **Delete the selection** (the bin, or `Delete`) removes the selected clip, subtitle line or object.
- Drag a clip to change its place. A line shows where it will land.
- Drag a clip's edges to trim its start or end.

The subtitles follow the video. When you cut out a part, the lines in that part go and the lines after it move up to stay in sync.

### Clip speed

With a clip selected, the timeline's toolbar shows its speed, like **1×**. Click it to choose **0.5×**, **0.75×**, **1×** (normal), **1.1×**, **1.25×**, **1.5×** or **2×**. The clip plays that fast in the preview and in the export, picture and sound. A clip that isn't at 1× shows its speed in the accent colour.

The clip's subtitle lines stretch or shrink with it, so each line stays with what's said, and everything after the clip moves by how much it got longer or shorter. Speech-to-text and finding characters follow the speed too. **Undo** puts it back.

This isn't the player's **Playback speed**, which is only for watching: see [The preview](the-editor#the-preview).

### Reframe

With a clip selected, **Reframe** (next to the speed) zooms into part of the picture and chooses which part stays (*A wide video cropped to a tall format keeps the part you pick.*):

| Setting | What it does |
|---|---|
| **Zoom** | 100% (the whole picture) to 300%. |
| **Left ↔ right** | Which part stays, from the left edge to the right; the **middle** by default. |
| **Top ↕ bottom** | The same, from the top to the bottom. |
| **Reset** | Back to the whole picture. Shows once the clip is reframed. |

The preview and the export both show it. With [When it doesn't fit](style-and-objects#when-it-doesn-t-fit) set to **Crop** (a wide video in **9:16**, for example), **Left ↔ right** and **Top ↕ bottom** also choose which part of the picture stays in the tall format, even at 100%: say, the speaker on the left instead of the middle. A reframed clip shows **Reframe** in the accent colour. Each clip has its own reframing, so a split clip can be framed differently on each side.

Drag the top edge of the timeline to make it taller or shorter.

## More than one clip

Speech-to-text and the site's subtitles work on the video of the **first clip** on the timeline. To get lines for another video:

1. Drag its clip to the start of the timeline.
2. In **Translate → Step by step**, press **Speech to text**. Only that video's lines are replaced.
3. Press **Only missing**, so the lines you already fixed keep your changes.

**Make Khmer subtitles** and **Translate all** translate every line again, which replaces any hand fixes.

## Saving subtitle files

To save the lines as `.srt` files (for YouTube's subtitle upload, or to keep a copy), open **Post** and use **Subtitle files**: **Khmer .srt** or **Original .srt**. They go into your export folder. See [Posting](posting).
