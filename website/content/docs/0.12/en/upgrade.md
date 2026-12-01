---
title: Upgrade guide
group: This version
section: 6
order: 2
---
How to move from 0.11 to 0.12 (or from an older series), what changes, what stays the same, and how to go back to an older version.

## From 0.11 to 0.12: nothing to do

Kroma updates itself to 0.12 like any other update: when the card at the bottom right says **Restart to update**, click it. Your projects, settings, keys, voices, styles, glossaries, channel presets, brand and library carry over as they are, and projects look and sound exactly as before: every clip plays at **1×**, unframed, and blur boxes stay **Blur**.

A few things work a little differently:

- **Voices are chosen by Kroma, not by the AI.** **Find characters** now gives each new character a voice from its gender and age by a fixed rule, so the same character always gets the same voice. The first time you press **Find again** in a video, a character you never chose a voice for may get a different voice, once; after that it stays. Voices you chose yourself are kept.
- **Characters are shared by the series.** Finding characters, or changing a character's voice, now writes `characters.json` in the project's folder, and the other episodes in that folder start from it. Names are matched whatever their capitals or spaces.
- **No AI key no longer means one voice.** Without a Gemini or Claude key, **Find characters** and **Make voice-over**'s **Find the characters first** tell a man's voice from a woman's by pitch, and give the lines to **Man** and **Woman**, instead of stopping.
- **No speech-to-text key no longer stops the subtitles.** When the chosen service has no key and uv is installed, Kroma turns speech into text on your computer by itself (the first time, it downloads the tool and the model).

What's new in 0.12:

| New in 0.12 | Where | More |
|---|---|---|
| **The same voice for the same character**, chosen by a fixed rule from gender and age, and a series cast (`characters.json`) that every episode starts from | **Voice → Characters** | [The same voices in every episode](characters-and-voices#the-same-voices-in-every-episode) |
| Characters with no AI key: a **Man** and a **Woman**, told apart by pitch | **Voice → Find characters** | [Without an AI key: a man and a woman](characters-and-voices#without-an-ai-key-a-man-and-a-woman) |
| **Do everything: subtitles → Khmer → voices**: subtitles, translation, characters and voice-over in one click | **Translate** | [Do everything](translation#do-everything) |
| **Original**, **Voice** and **CC** switches for what the preview plays (preview only) | The player bar, under the preview | [The preview](the-editor#the-preview) |
| **Clip speed** (0.5× to 2×), with the clip's lines stretching with it | The timeline, with a clip selected | [Clip speed](subtitles#clip-speed) |
| **Reframe**: **Zoom**, **Left ↔ right**, **Top ↕ bottom**, also choosing which part stays when a wide video is cropped to a tall format | The timeline, with a clip selected | [Reframe](subtitles#reframe) |
| **Pixelate** for blur boxes, with **Square size** | **Objects**, a blur box's **Style** | [Blur or pixelate](style-and-objects#blur-or-pixelate) |
| Speech to text **On this computer** (no key, private): **Fast · 150 MB**, **Good · 500 MB** or **Best · 1.5 GB** | **Settings → Speech to Text** | [On this computer](settings#on-this-computer) |

## From 0.10 to 0.11: nothing to do

Kroma updates itself to 0.11 like any other update: when the card at the bottom right says **Restart to update**, click it. Your projects, settings, keys, voices, styles, glossaries, channel presets, brand and library carry over as they are, and projects look and sound exactly as before.

A few things work a little differently:

- **Projects show as not exported once.** Kroma now recognises an export by its files' names rather than their full paths, so a project opened on another computer from a cloud library still matches its export. The first time, a project you exported before shows its **Export** step as not done, and **Post** exports it again. After that it matches, on every computer.
- **Make voice-over finds the characters first.** In a video with no characters yet, it now finds who says each line before voicing, so each character gets their own voice. This is on by default; untick **Find the characters first** under the button for one voice reading every line, as before. Videos that already have characters aren't changed.
- **Moving your work keeps the newer copy of each file.** When the new place already has a Kroma library, a file there is kept when it's as new as yours or newer, and an older copy is replaced (in 0.10, nothing there was ever replaced). Kroma restarts by itself right after the move.
- **Translate the title again** always makes a new title now, and for the project's own video the project's title follows.
- With a cloud library, the Download Center's **Import files…** and **Import a folder…** copy the videos into the library, and **Settings → Folders** warns when the download folder is outside it.

What's new in 0.11:

| New in 0.11 | Where | More |
|---|---|---|
| **Preview with the intro, sponsors and outro (as exported)**: the intro and sponsors before your video, a sponsor in the middle, the rest after it, with a **Skip** button | The player bar, under the preview | [Preview with your brand](the-editor#preview-with-your-brand) |
| **Find the characters first**: **Make voice-over** finds the characters when there are none, so each gets their own voice | **Voice**, under **Make voice-over** | [Finding the characters first](characters-and-voices#finding-the-characters-first) |
| Moving your work keeps the newer copy of each file, marks a place that **already has a Kroma library**, and restarts Kroma by itself | **Settings → Folders** | [Moving your work](projects-and-files#moving-your-work) |
| A warning when the download folder is outside a cloud library | **Settings → Folders** | [Exports and downloads](settings#exports-and-downloads) |
| An export that stops with the name of a Brand video that was moved or deleted | **Export** | [An export fails](troubleshooting#an-export-fails) |

## From 0.9 to 0.10: nothing to do

Kroma updates itself to 0.10 like any other update: when the card at the bottom right says **Restart to update**, click it. Your projects, settings, keys, voices, styles, glossaries, channel presets and library carry over as they are, and projects look and sound exactly as before: nothing is added to a video until you add an intro, a sponsor or an outro yourself.

A few things work a little differently:

- **Media** has a new section, **Your downloads**, listing the videos you downloaded before that aren't in the open project. A new project no longer leaves them out of sight.
- Each video in **Media** has a **⋯** menu next to its **+**.
- Looks and channel presets saved in 0.10 carry the intro, sponsors and outro. A look or preset saved before 0.10 has none, so giving it to a video leaves that video's intro, sponsors and outro alone.
- Once a video has an intro, sponsors or an outro, its exported file is longer than its timeline. **Style → Brand** shows the **Exported length**.

What's new in 0.10:

| New in 0.10 | Where | More |
|---|---|---|
| **Brand**: your intro and outro on every video, each a video of yours or a title card Kroma draws (logo, channel name, the episode's title) | **Style → Brand** | [Brand](style-and-objects#brand) |
| Sponsors: any number of sponsor clips **After the intro**, **In the middle** (moved into a gap between two lines, so no sentence is cut) or **Before the outro** | **Style → Brand** | [Sponsors](style-and-objects#sponsors) |
| A live preview of each part, trimming (**Starts at**, **Ends at**) and **Volume** for a video, and a second line, font, text colour, background picture and logo size for a title card | **Style → Brand** | [Editing a part](style-and-objects#editing-a-part), [Title cards](style-and-objects#title-cards) |
| **Fade in and out** around every part, and **Add them to this video** to leave them out of one video | **Style → Brand** | [On or off, and the fade](style-and-objects#on-or-off-and-the-fade) |
| Locked marks on the timeline where the intro, sponsors and outro go | The **Video** track | [Your intro, sponsors and outro on the timeline](the-editor#your-intro-sponsors-and-outro-on-the-timeline) |
| The intro, sponsors and outro travel with the look, in channel presets and in Batch | **Style → Whole series**, **Channel presets**; **Batch** | [Brand and the look](style-and-objects#brand-and-the-look) |
| **Your downloads**: every video you downloaded before, newest first, with **Add** | **Media** | [Your downloads](downloading#your-downloads) |
| A **⋯** menu on each video: **Show in folder**, **Open the video's page**, **Copy the link**, **Translate the title again**, **Remove from project** | **Media** | [The menu for each video](downloading#the-menu-for-each-video) |

## From 0.8 to 0.9: nothing to do

Kroma updates itself to 0.9 like any other update: when the card at the bottom right says **Restart to update**, click it. Your projects, settings, keys, voices, styles, glossaries and channel presets carry over as they are. **Your library stays where it is** (`Movies/Kroma Studio` on a Mac, `Videos/Kroma Studio` on Windows and Linux) until you move it yourself: nothing is moved for you.

A few things work a little differently:

- If a cloud's app (Google Drive, OneDrive, iCloud Drive or Dropbox) is on your computer, Kroma asks once, a few seconds after it opens: **Keep your work on Google Drive?** (or the cloud it found). **Set up** opens **Settings → Folders**; ignore it and it doesn't ask again.
- **Settings → Folders** has a new group, **Where Kroma keeps your work**, in place of the **Library folder** row.
- Projects you save now write files inside the library as `@library/…` instead of their full location. Projects saved by 0.8 still open as before; save them once in 0.9 before you open them on another computer.
- While the library is in a cloud or another folder, videos and images you add from elsewhere are copied into the library's `media` folder.

What's new in 0.9:

| New in 0.9 | Where | More |
|---|---|---|
| **Where Kroma keeps your work**: the library in **Google Drive** (the default), **OneDrive**, **iCloud Drive**, **Dropbox**, **This computer** or **Another folder** | **Settings → Folders** | [Where Kroma keeps your work](settings#where-kroma-keeps-your-work) |
| **Move here…**: copies your library to the new place, then **Restart now**; the old folder is kept | **Settings → Folders** | [Moving your work](projects-and-files#moving-your-work) |
| The same projects on every computer that syncs the library, Mac or Windows | Your cloud's app | [Opening your work on another computer](projects-and-files#opening-your-work-on-another-computer) |
| A new install with Google Drive for desktop keeps its work in `My Drive/Kroma Studio` from the start | First start | [Google Drive is the default](projects-and-files#google-drive-is-the-default) |
| A warning when the cloud folder is missing, with this computer's library used meanwhile | **Settings → Folders** | [My projects are missing](troubleshooting#my-projects-are-missing) |
| From 0.8.1: every Facebook Page listed again (**Choose a Page**); no more "Not posted" while a platform is still processing; a question before posting a YouTube video over 15 minutes (**YouTube long videos are on**) | **Settings → Posting**; **Post** | [Long YouTube videos](posting#long-youtube-videos) |

## From 0.7 to 0.8: nothing to do

Kroma updates itself to 0.8 like any other update: when the card at the bottom right says **Restart to update**, click it. Your projects, settings, keys, voices, styles and glossaries carry over as they are, and projects look and sound exactly as before. Nothing moved or was renamed, and you have no channel presets until you save one.

A few things work a little differently:

- The player bar under the preview has more buttons, and **R**, **L** and **M** are now shortcuts in the editor (replay the line, repeat the line, mute).
- While the video plays, the **Subtitles** list glides with it and dims the lines not being said. Scroll it yourself and it waits a moment before following again.
- Video titles in another language are translated into Khmer by themselves. Turn that off in **Settings → Downloads → Translate video titles**.

What's new since 0.7.0:

| New in 0.8 | Where | More |
|---|---|---|
| **Channel presets**: a channel's look and Batch's steps saved under a name, used in one click | **Style → Channel presets**; **Batch → Channel preset** | [Channel presets](style-and-objects#channel-presets), [Channel preset in Batch](batch#channel-preset) |
| A picture of the look before you copy it | **Use this look for other episodes…**; Batch's **Copy the look from…** | [Whole series](style-and-objects#whole-series) |
| ▶ in the emotion menu, to hear a line said with an emotion before choosing it | A line's emotion chip in the **Subtitles** list | [Emotion for each line](characters-and-voices#emotion-for-each-line) |
| **Go to the start**, **Previous line** / **Next line**, **Replay this line** (**R**), **Repeat this line** (**L**), **Playback speed**, **Mute** (**M**) | The player bar under the preview | [The preview](the-editor#the-preview), [Keyboard shortcuts](keyboard-shortcuts#playback) |
| **Background work** in the status bar: what's running on every page, with progress, cancel and **Finished recently** | The status bar | [Work in the background](the-editor#work-in-the-background) |
| **Undo** after changing the format | **Style → Format** | [Format](style-and-objects#format) |
| The **Subtitles** list glides with the video, highlights the line being said, and has floating quick actions | The **Subtitles** list | [The Subtitles list](subtitles#the-subtitles-list) |
| Video titles in Khmer, and **Translate** for the cover's title | The Download Center, **Media**, **Post → Cover**; **Settings → Downloads** | [Titles in Khmer](downloading#titles-in-khmer) |
| **Or drag to choose the frame** for the cover, and **Hide original subtitles** from the cover | **Post → Cover** | [Episode covers](posting#episode-covers) |

## From 0.6 to 0.7: nothing to do

Kroma updates itself to 0.7 like any other update: when the card at the bottom right says **Restart to update**, click it. Your projects, settings, keys, voices, styles and glossaries carry over as they are, and projects look and sound exactly as before. Nothing moved or was renamed.

A few things work a little differently:

- **Export** may now open **Before you export** before it starts, when something could still be better. **Export anyway** always goes ahead.
- With a Gemini key, **Find characters** listens to the voices, so pressing **Find again** on an older project can give a different (and more accurate) cast. Lines whose speaker you chose by hand stay as they are.
- With the voice-over on, **Subtitles follow the voice** is on, so a voiced line now shows while its voice plays, in the preview and the export. Turn it off in **Voice → Mix** to keep the old timing.

What's new in 0.7:

| New in 0.7 | Where | More |
|---|---|---|
| **Before you export**: what's left to fix, each with its own fix button, and **Export anyway** | **Export** | [The check before export](export#the-check-before-export) |
| **Fit … too-long lines to their speech**, for lines that stay on screen far too long | The timeline's **⋯** menu; the export check | [Lines that stay on too long](subtitles#lines-that-stay-on-too-long) |
| **Find characters** listens to the voices (with a Gemini key) | **Voice → Characters** | [Listening or reading](characters-and-voices#listening-or-reading) |
| **Subtitles follow the voice**: a voiced line shows while its voice plays (on by default) | **Voice → Mix** | [Subtitles follow the voice](characters-and-voices#subtitles-follow-the-voice) |
| The timeline glides with the playhead while playing | The timeline | [Moving around](subtitles#moving-around) |
| **Try again automatically** after a passing failure (**Twice** by default) | **Settings → Notifications** | [Trying again automatically](notifications#trying-again-automatically) |

## From 0.5 to 0.6: nothing to do

Kroma updates itself to 0.6 like any other update: when the card at the bottom right says **Restart to update**, click it. Your projects, settings, keys, voices, styles and glossaries carry over as they are, and projects look and sound exactly as before. Nothing needs doing by hand.

Two panels are laid out differently, so a few things are in a new place:

- **Voice panel.** The voice-over turns on and off with the **switch in its heading** (it was **Use the voice-over** in **Mix**). The **Voice type** choice (Instant / Designed / Cloned) and the long list of voices are now one searchable **Voice** picker, with ▶ on every voice; **Browse all voices →** and **Clone a voice** sit under it. **Characters** comes after the voice-over, **Mix** only shows while the voice-over is on, and **Timing and emotion** is folded into **Fine-tune: timing and emotion** at the bottom.
- **Style panel.** **Subtitle style** comes first, starting with **Size**, **Position** and **Bilingual**; then six presets with **More styles** for all 33, **Animation** and **Font**. **Outline**, **Shadow**, the colours, **Bold** and **Dark box behind the text** are folded into **Fine-tune the look**. **Format** and **When it doesn't fit** moved below the subtitle style.

Also: the editing steps in the status bar and the **Export** button show only in the editor, and once a video has subtitles, **Translate**'s main button reads **Redo Khmer subtitles…**.

What's new since 0.5.0:

| New in 0.6 | Where | More |
|---|---|---|
| One **Voice** picker with ▶ on every voice | **Voice** | [Choose the voice](characters-and-voices#choose-the-voice) |
| **Find characters** gives the same answer every time, keeps your names and hand-picked speakers | **Voice → Characters** | [Find characters automatically](characters-and-voices#find-characters-automatically) |
| Live animation preview, fonts shown in their own lettering, **Fine-tune the look** | **Style** | [Subtitle style](style-and-objects#subtitle-style) |
| Chips to jump to a voice group, smaller cards | The **Voices** page | [Voice library](voice-library#preset-voices) |
| Quick actions on each line: **Re-translate this line**, **Copy the translation**, **Delete line** | The **Subtitles** list | [Quick actions on each line](subtitles#quick-actions-on-each-line) |
| **Mixed script** lines flagged, with **Fix** and **Fix all**; automatic fixes during translation | The **Subtitles** list, the timeline | [The wrong-script check](translation#the-wrong-script-check) |
| Khmer lines appear while they're translated | The timeline and the **Subtitles** list | [Translate the video](translation#translate-the-video) |
| A second listen to the stretches without lines, and **Find missed lines** | Automatic; the timeline's **⋯** menu | [Listening again to the gaps](subtitles#listening-again-to-the-gaps) |
| The **Overview** bar and a clearer time ruler | Above the timeline | [The Overview bar](subtitles#the-overview-bar) |
| **Home**, **End**, **↑** / **↓**, typing a time, wheel scrolling | The timeline and the preview | [Moving around](subtitles#moving-around) |
| **Pick the latest [10] videos** of a channel | **Downloads** | [Pick the latest videos](downloading#pick-the-latest-videos) |
| **Then process them in Batch** as they download | **Downloads → Options** | [Process them as they download](downloading#process-them-as-they-download) |
| Batch waits for your running task | **Batch** | [Processing](batch#processing) |
| A tidier update card, **Getting Kroma … ready…** | Bottom right | [Updates](updates#how-it-works) |
| Mac keys never wiped by a missing or damaged `settings.json` | Automatic | [How your keys are kept safe](configuration#how-your-keys-are-kept-safe) |

## From 0.4 to 0.5: one click on a Mac

Kroma updates itself to 0.5 like any other update: when the card at the bottom right says **Restart to update**, click it. Your projects, settings, voices, styles and glossaries carry over as they are, and projects look and sound exactly as before.

**On a Mac, your API keys move to the keychain.** The first time 0.5 starts, it moves your saved keys out of `settings.json` into your login keychain (the **Kroma Studio Keys** item). macOS asks one last time whether Kroma Studio may use "Kroma Studio Safe Storage": choose **Always Allow**. After that, updates no longer ask. If you choose **Deny**, nothing is lost: the keys stay where they were, and **Settings** says *A key is saved, but this version of Kroma can't read it from the keychain* until you allow it or paste the key again. Windows and Linux don't change. See [How your keys are kept safe](configuration#how-your-keys-are-kept-safe).

Nothing moved or was renamed. What's new:

| New in 0.5 | Where | More |
|---|---|---|
| **Karaoke** captions, and word animations that follow the voice-over | **Style → Animation** | [Animation](style-and-objects#animation) |
| Overlapping lines on their own rows, the **Voice** track, and the **to fix** count | The timeline | [The timeline](subtitles#the-timeline) |
| Typing into a line, **Add subtitle**, right-click actions, snapping | The timeline | [Editing a line on the timeline](subtitles#editing-a-line-on-the-timeline) |
| **Expand: show every line in full** | The timeline's toolbar | [Seeing every line in full](subtitles#seeing-every-line-in-full) |
| Clearing translations, voice-overs, subtitles or the whole timeline | The timeline's **⋯** menu | [The ⋯ menu](subtitles#the-menu) |

The timeline is a little taller by default (220 px), and grows by itself when overlapping lines need more rows. Drag its top edge to change it, as before.

## From 0.3 to 0.4: nothing to do

Kroma updates itself to 0.4 like any other update: when the card at the bottom right says **Restart to update**, click it. Your projects, settings, keys, voices, styles and glossaries carry over as they are, and projects look and sound exactly as before.

Nothing moved or was renamed. Three things are new:

| New in 0.4 | Where | More |
|---|---|---|
| **Recap narration**: a narrator retells the video, timed to the picture | **Translate → Recap narration → Write a recap…** | [Recap narration](translation#recap-narration) |
| **One look for the whole series** | **Style → Whole series → Use this look for other episodes…**, and the **Copy the look from…** step in **Batch** | [Whole series](style-and-objects#whole-series) |
| **An emotion for each line**, each line's speed-up, **Fix long lines** and **Find emotions** | The chip and the figure on each line in **Subtitles**, and **Voice → Fine-tune: timing and emotion** | [Timing and emotion](characters-and-voices#timing-and-emotion) |

Recap narration, **Fix long lines** and **Find emotions** need a Gemini or Claude key, like translation does. Emotions are acted by **Designed** and **Cloned** voices only.

A project saved by 0.4 can hold things 0.3 doesn't know about, like a line's emotion. 0.3 still opens it, but doesn't use them.

## From 0.2 to 0.3: nothing to do

Kroma updates itself to 0.3 like any other update: when the card at the bottom right says **Restart to update**, click it. Your projects, settings, keys, voices, styles and glossaries carry over as they are.

The one new thing is the language: 0.3 can be used in Khmer. It starts in **Automatic**, so if your computer is set to Khmer, Kroma opens in Khmer after the update; otherwise it stays in English. Change it any time in **Settings → Appearance → Language**. See [Language](settings#language).

## From 0.1 to 0.2: nothing to do

If you have 0.1.1 or later, Kroma updates itself to 0.2, like any other update:

1. Kroma checks for a new version when it starts and every 4 hours.
2. It downloads 0.2 in the background. A card at the bottom right shows the progress.
3. When the card says **Restart to update**, click it when you're ready. Kroma restarts on 0.2 and your project opens again.

There's nothing to convert and nothing to set up again. Your projects, settings, keys, voices and stories carry over as they are. If **Update automatically** is off, press **Download** on the card, or **Check now** in **Settings → About**. Details for each system are on [Updates](updates).

If you still have **0.1.0**, it can't update itself: download 0.2 once from the [download page](/#download) and install it over the old one, as in [Installation](installation). On a Mac, drag it into **Applications** and choose to replace the old app.

## Two things worth checking

These aren't new in 0.2, but people coming from early 0.1 versions sometimes miss them:

- **Your API keys.** Before 0.1.11, an update could make Kroma lose a key it couldn't read from the Mac's keychain. If a key field in **Settings → Translation**, **Speech to Text** or **Posting** is empty, or says a key is saved but can't be read, paste the key again. When your Mac asks, choose **Always Allow**. From 0.1.11 on, keys are kept through updates.
- **Notifications.** 0.2 tells you when long work finishes, with a system notification and a sound. If you don't see them, open **Settings → Notifications → Not seeing them?** and allow Kroma Studio in your system's settings. See [Notifications](notifications#not-seeing-them).

## What's different in 0.2

Nothing you used is gone. Some things moved or got new names:

| In 0.1 | In 0.2 |
|---|---|
| **Objects → Cover original subtitles**, a box over the lower part of the picture | **Objects → Hide original subtitles** finds the burned-in subtitles and blurs exactly them. See [Hide original subtitles](style-and-objects#hide-original-subtitles). |
| Four presets: **Classic**, **Yellow**, **Box**, **TikTok** | 33 presets in four groups. **Box** is now called **Dark box**. Your projects keep their look. |
| **Translate missing** in **Translate → Step by step** | **Only missing** |
| **Image / logo** in **Objects** | **Image** |
| The step bar | The **status bar**: the same steps and **Next**, plus the voice engine, Batch and updates, on every page |
| One video at a time from **Media** | **Media** still downloads one video; **Downloads** (the Download Center) does whole series. See [Downloading videos](downloading). |
| Posting one file to every platform | Each platform gets its own format: YouTube 16:9, Facebook and TikTok 9:16 to start with. See [Posting](posting#formats-per-platform). |
| Khmer Voice Studio, run on its own | Kroma's own voice engine: **Settings → Voice Engine → Install voice engine**. See [The voice engine](voice-engine). |

New in the left menu: **Story**, **Downloads** and **Batch**, under **Voices**. New in the title bar: the notification bell.

## What carries over

Updating only replaces the app. Everything you made is kept, because it lives outside the app ([where files live](projects-and-files#where-files-live)):

| What | Kept? | Where it lives |
|---|---|---|
| Your projects (`.kroma` files) | Yes, with exactly the look they had | Wherever you saved them |
| The project you had open | Yes, it reopens | The autosave in Kroma's settings folder |
| Settings and API keys | Yes | `settings.json` in Kroma's settings folder |
| My styles | Yes | `my-styles.json` in Kroma's settings folder |
| The voice engine | Yes | `voice-engine` in Kroma's settings folder |
| Cloned voices and voice samples | Yes | `voices` in the Kroma Studio library folder |
| Stories, the download queue, the batch list | Yes | `stories`, `downloads`, `batch.json` in the library folder |
| Spoken lines, downloads, exports | Yes | The Kroma Studio library folder |
| Panel sizes, notification history | Yes | Kroma's own storage in the settings folder |

Projects made in any 0.1.x version open in 0.2. A project saved by 0.2 can use things 0.1 doesn't know about, like animated captions or a cover.

## Installing an older version

If a new version gives you trouble, you can go back:

1. Turn off **Settings → About → Update automatically**, so Kroma doesn't update again straight away.
2. Open [GitHub Releases](https://github.com/Heang-Dev/kroma/releases) and find the version you want.
3. Under **Assets**, download the file for your system:

| System | File |
|---|---|
| macOS | `Kroma-Studio-<version>-arm64.dmg` |
| Windows | `Kroma-Studio-Setup-<version>.exe` |
| Linux | `Kroma-Studio-<version>-<arch>.AppImage` or the `.deb` |

4. Install it over the current one, as in [Installation](installation).

Your projects and settings stay. A project saved by a newer version may use things an older version doesn't know about (an older version shows its subtitles without the animation, for example), so keep a copy of anything important before going back. Going back from 0.9 to 0.8 or older needs more care: those versions only use `Movies/Kroma Studio` (or `Videos/Kroma Studio`), not a library in the cloud, and they can't follow the `@library/…` paths that 0.9 writes in projects. Move your work back to **This computer** in **Settings → Folders** first, and expect projects saved by 0.9 to miss their videos in the older version. Read the older version's docs with the version menu at the top of the sidebar, and see what changed in the [release notes](release-notes).

Please also [report the problem](troubleshooting#reporting-a-problem), so it can be fixed.

## Moving to a new computer

If your work is in a cloud (see [Your work in Google Drive](projects-and-files#your-work-in-google-drive)), you don't need steps 4 and 5 below: install the cloud's app on the new computer, sign in, and let it sync. Your projects, voices, stories and the Batch list come with it.

1. Install Kroma on the new computer ([Installation](installation)), and on a Mac install the tools again (`brew install ffmpeg yt-dlp`).
2. Add your API keys again in [Settings](settings). Keys are encrypted with the old computer's keychain, so they can't be copied over.
3. Install the voice engine again in **Settings → Voice Engine**, if you use it.
4. To keep cloned voices, copy the `voices` folder from the old Kroma Studio library folder into the new one, at the same place. Copy `stories` too for your stories, and `my-styles.json` (in the settings folder) for your styles.
5. To bring a project, follow [Moving a project to another computer](projects-and-files#moving-a-project-to-another-computer). The project file only points to its videos and voice lines, so the library must be copied too. For a series, copy its folder in `projects`, which holds its `kroma-glossary.json`.

Your other settings (translator, folders, theme and so on) are in `settings.json`. You can copy that file into the new computer's settings folder while Kroma is closed; the keys in it won't work, so add them again.
