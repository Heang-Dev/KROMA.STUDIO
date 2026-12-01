---
title: Projects and files
group: Reference
section: 5
order: 2
---
This page explains how Kroma keeps your work: the project file, autosave, extra windows, where every file lives, and keeping your work in Google Drive (or another cloud) so it opens on any computer.

## The project file

A Kroma project is a single file that ends in **.kroma**. It's a small text file (in a format called JSON) that holds your edit:

- the project name, the frame shape (16:9, 9:16 or 1:1) and how the video fits the frame
- the list of videos you added, and where each one is on your computer
- the clips on the timeline (which part of which video, its speed and its reframing)
- every subtitle line: its time, the original text, the translation and who says it
- the subtitle style, including its font and animation
- your notes for the translator
- the voice-over settings: voices, characters, speed, volumes, and where each spoken line is saved
- objects on the video (blur boxes, images, text)
- the translation language
- the social posts written for the video, and where you posted it
- the cover settings, and the exports made in each format (so Kroma knows when one is still current)

**What it doesn't hold:** the videos, voice recordings and images themselves. The project only remembers *where* they are. A file inside your [library](#the-kroma-studio-library-folder) is written as `@library/…` (for example `@library/downloads/…/video.mp4`), so it's found wherever another computer keeps the library. Any other file is written with its full location: keep it where it is, or the project can't find it. See [Moving a project to another computer](#moving-a-project-to-another-computer).

## Saving

| Button or key | What it does |
|---|---|
| **Save project** (⌘S / Ctrl+S) | Saves to the project's file. The first time, it asks for a name and place. |
| ⇧⌘S / Ctrl+Shift+S | Saves as a new file. Always asks for a name and place. |
| **Open project** (⌘O / Ctrl+O) | Opens a `.kroma` file. |
| **New project** (⌘N / Ctrl+N) | Starts an empty project called **Untitled**. Videos you downloaded before stay in your library: add them again from [Your downloads](downloading#your-downloads) in **Media**. |

The **Save project**, **Open project** and **New project** buttons are at the top right of the window.

The save and open dialogs start in your [Kroma Studio library folder](#where-files-live), and the file name starts as the project name. When you add your first video, Kroma names the project after it. Click the name at the top to change it.

A small dot next to the project name means **Unsaved changes**: the project has changed since you last saved it to a file.

If you start a new project while the current one has never been saved to a file, Kroma asks first: *"Start a new project? The current one isn't saved to a file (it stays in autosave until you start another)."*

## Autosave and recovery

You don't need to save to keep your work safe. About a second and a half after every change, Kroma writes the open project to an autosave file.

When you open Kroma again, it reopens your last project and shows **Reopened your last project.** This also covers a crash, a power cut, or closing Kroma without saving. If the project was saved to a file, it reopens linked to that file. If not, it reopens with the unsaved dot, so you remember to save it.

Projects are saved whole or not at all (through a temporary file), so a crash while saving can't damage a project file.

Autosave keeps one project per window. Starting a new project replaces it. So for work you want to keep, use **Save project** too.

Undo history (100 steps) is not saved: after Kroma restarts, you can't undo changes from before.

## Several windows

You can work on two projects at once, each in its own window.

- **File → New Window** (⇧⌘N / Ctrl+Shift+N)
- Mac: right-click Kroma in the Dock → **New Window**
- Windows: right-click Kroma on the taskbar → **New Window**

Each window has its own project and its own autosave slot:

| Window | Autosave |
|---|---|
| The first window | `autosave.json`. Reopened when Kroma starts. |
| Each extra window | `autosave-2.json`, `autosave-3.json` … Deleted when you close that window. |

Because an extra window's autosave goes away, Kroma asks before you close an extra window whose project isn't saved to a file: **Close this window?** Choose **Cancel**, save the project, then close it.

## Only one Kroma at a time

Kroma runs only once. If you open it again while it's running (from the Dock, Start menu or a desktop shortcut), it brings the open window to the front instead of starting a second copy. This stops two copies writing the same autosave file. The taskbar's **New Window** opens a new window in the running Kroma.

On a Mac, closing every window leaves Kroma running. Click its Dock icon to open a window again. On Windows and Linux, closing the last window quits Kroma.

## Where files live

Kroma uses two folders.

### The settings folder

Your settings, keys and autosave.

| System | Folder |
|---|---|
| macOS | `~/Library/Application Support/Kroma Studio` |
| Windows | `%APPDATA%\Kroma Studio` |
| Linux | `~/.config/Kroma Studio` |

`~` means your home folder. On Windows, paste `%APPDATA%\Kroma Studio` into File Explorer's address bar to open it.

| File | What it is |
|---|---|
| `settings.json` | Everything in [Settings](settings). API keys are encrypted (see below). It's written whole or not at all, so a crash while saving can't leave half of it. |
| `settings.broken.json` | Only if `settings.json` was ever damaged: the damaged copy, kept so nothing is lost. Kroma starts with default settings (and, on a Mac, your keys from the keychain). |
| `autosave.json`, `autosave-2.json` … | The autosaved project of each window |
| `last-export-error.log` | Details of the last export that failed (see [Troubleshooting](troubleshooting#an-export-fails)) |
| `updates` | A downloaded update, on macOS and Linux `.deb` |
| `my-styles.json` | Your saved subtitle looks (**Style → Save as my style**) |
| `voice-engine` | Kroma's voice engine, once you install it (about 2 GB) |
| `whisper-models` | The models for speech to text **On this computer**, downloaded the first time you use each one (150 MB to 1.5 GB). Kept here, on this computer, so they're never uploaded to a cloud library. |

The notification history and panel sizes are kept in Kroma's own storage in this folder too.

### The Kroma Studio library folder

Your videos and everything Kroma makes from them, all in one `Kroma Studio` folder. Where it is depends on the place chosen in **Settings → Folders → Where Kroma keeps your work** (see [Your work in Google Drive](#your-work-in-google-drive)):

| Place | Folder |
|---|---|
| **Google Drive** (the default when Google Drive for desktop is installed) | `My Drive/Kroma Studio` |
| **OneDrive**, **iCloud Drive**, **Dropbox** | `Kroma Studio` in that cloud's folder |
| **This computer**, macOS | `~/Movies/Kroma Studio` |
| **This computer**, Windows | `C:\Users\<you>\Videos\Kroma Studio` |
| **This computer**, Linux | `~/Videos/Kroma Studio` |
| **Another folder** | `Kroma Studio` in the folder you chose |

**Open** on the row marked **In use**, in **Settings → Folders**, takes you straight there.

| Inside | What it is |
|---|---|
| `Exports` | Finished videos and subtitle files (unless you chose another export folder) |
| `downloads` | Videos downloaded from links. Each download from **Media** gets its own folder; the Download Center uses a folder per series. The site's subtitles sit next to the video, with a small `<video>.kroma.json` holding its title and link. **Media → Your downloads** lists them. Also the Download Center's queue (`center.json`) and its list of videos already downloaded (`archive.txt`). |
| `projects` | Projects made by the Download Center, one folder per series: `projects/<series>/07 - <title>.kroma`. Each series folder can hold its `kroma-glossary.json` ([series glossary](translation#series-glossary)) and its `characters.json` (the series' characters and their voices, see [The same voices in every episode](characters-and-voices#the-same-voices-in-every-episode)). Any folder where you save `.kroma` projects gets these files too. |
| `stories` | Your stories from **Story**, one folder each |
| `batch.json` | The Batch list and its steps |
| `voices` | Your cloned voices and the saved samples of voice templates |
| `voice-cache` | Every spoken voice-over line |
| `recordings` | Recordings you made with the microphone for cloning |
| `cache/visuals` | Timeline pictures and sound waves |
| `cache/separated` | The music-and-effects sound made by **Remove the original voices** |
| `cache/separator-models` | The voice-removal model, downloaded the first time you use it |
| `media` | Only when the library is in a cloud or another folder: videos and images you added from elsewhere (the Desktop, a USB stick), copied in so every computer has them |
| `*.kroma` | Projects you saved here (the default place) |

Exports and covers from Batch go into the export folder in a folder per series: `<series>/01 - EP1 (16x9).mp4`, with `01 - EP1 (16x9) cover.jpg` next to it.

You can move exports and downloads somewhere else in [Settings → Folders](settings#exports-and-downloads), and move the whole library with [Where Kroma keeps your work](settings#where-kroma-keeps-your-work).

## Your keys on disk

On a Mac, API keys aren't in `settings.json` at all: they're in your login keychain (the **Kroma Studio Keys** item). Kroma reads the keychain first, so a missing or damaged `settings.json` never erases them: a key is only removed when you press **Remove** in Settings. On Windows and Linux they're encrypted with your system's protection before they're written to `settings.json`. Either way they only work on the computer that saved them. On some Linux systems no keyring is available; there the keys are stored as plain text, so keep that file private.

## Your work in Google Drive

Kroma can keep its whole library in a cloud folder: **Google Drive** (15 GB free), **OneDrive** (5 GB), **iCloud Drive** (Mac only, 5 GB) or **Dropbox** (2 GB). The cloud's desktop app uploads it in the background, so your projects are kept safe online, and another computer signed in to the same account opens the same projects, Mac or Windows.

### Google Drive is the default

On a new install, if [Google Drive for desktop](https://www.google.com/drive/download/) is on the computer, Kroma keeps its library in `My Drive/Kroma Studio` from the start. You don't need to set anything up.

Google Drive for desktop exists for Mac and Windows only. On Linux, use **Dropbox** or **Another folder**.

If your work is on this computer and a cloud's app is installed, Kroma asks once, a few seconds after it opens: **Keep your work on Google Drive?** (or the cloud it found). **Set up** opens **Settings → Folders**. Nothing moves until you choose to move it.

### Moving your work

1. Open **Settings → Folders**. Under **Where Kroma keeps your work**, every place is listed; the one in use is marked **In use**.
2. Press **Move here…** on the place you want, or **Choose…** next to **Another folder** to pick any folder (an external drive, another sync app's folder). A cloud whose app isn't installed shows **Get …** instead: install it, sign in, then come back.
3. **Move your work to …?** shows where it moves **From** and **To**, and its **Size**. Press **Move here**.
4. Kroma copies the library. Its progress shows under the list, and in the status bar's [background work](the-editor#work-in-the-background). When it's done, Kroma restarts by itself ("Kroma is restarting to use it…"), so nothing more is written to the old place. **Restart now** does it at once.

After the restart, Kroma uses the new place for everything. A few things to know:

- **Your old folder is never deleted.** Under the list, Kroma says your earlier library is "still on this computer, untouched", with **Show it**. Delete it yourself once you've checked that everything opens from the new place.
- **Not copied:** `cache/visuals` and `cache/separator-models`. They're only speed-ups (the voice-removal model alone is large), and Kroma makes them again when needed.
- **Your export and download folders follow.** If you chose an export or download folder inside the old library, it's changed to the same folder in the new one.
- **Projects are updated**: projects in the library, the Batch list, the Download Center and stories are rewritten to point into the new library.
- **The newer copy of each file is kept.** When the new place already has a Kroma library (from another computer, or one you used before), Settings marks it **already has a Kroma library**. A file already there is kept when it's as new as yours or newer; an older copy there (say, in a library you moved away from weeks ago) is replaced by yours. What's missing is added.
- **A move that stopped carries on.** Moving again to the same place skips the files already copied.
- **Check the space.** The cloud's app uploads the files in the background, and big videos take a while. Make sure your plan has room for them.

### Files from outside the library

While the library is in a cloud or another folder, a video or image you add from elsewhere (a video on the Desktop, a logo image) is copied into the library's `media` folder first, so the project works on every computer. The same file added again isn't copied twice. That includes the files the Download Center makes projects from (**Import files…**, **Import a folder…**). With the library on this computer, files are used where they are.

Keep the download folder inside the library too: one outside it stays on this computer, so **Settings → Folders** warns about it (see [Exports and downloads](settings#exports-and-downloads)).

### Opening your work on another computer

1. Install Kroma and the same cloud's app on the other computer, and sign in to the same account.
2. Let the cloud's app finish syncing the `Kroma Studio` folder.
3. In Kroma there, press **Move here…** on the same cloud in **Settings → Folders**, and Kroma restarts on it. On a new install with Google Drive, it's already in use: nothing to do. Settings marks that cloud **already has a Kroma library**, and the dialog says: "There's already a Kroma library here (from another computer, or one you used before). Kroma keeps the newer copy of each file and adds what's missing." A computer with no work of its own just switches over. One that has work of its own adds what isn't there yet, and replaces a file in the cloud only where its own copy is newer (so the Batch list, `batch.json`, is whichever computer changed it last).

Projects, Batch's list, the Download Center and stories write every path inside the library as `@library/…`, so the same files open there, even on a Mac when they were made on Windows.

**Don't open the same project on two computers at the same time**, and let the cloud's app finish syncing before you open your work on the other computer. Otherwise one computer can save over the other's changes, or open a project whose videos haven't arrived yet.

Your keys and settings stay on each computer: add your keys again in [Settings](settings) on the other one.

### When the cloud folder is missing

If the cloud's folder isn't on the computer when Kroma starts (its app isn't running, or you signed out), Kroma uses this computer's library meanwhile, and **Settings → Folders** warns that "that folder isn't on this computer now". Start the cloud's app, sign in, and restart Kroma. See [Troubleshooting](troubleshooting#my-projects-are-missing).

## Moving a project to another computer

The simplest way is to keep your work in a cloud: see [Opening your work on another computer](#opening-your-work-on-another-computer).

To move it by hand instead:

1. Close Kroma on both computers.
2. Copy the whole `Kroma Studio` library folder to the new computer's library place (for example `Movies/Kroma Studio` on a Mac). Also copy any videos or images you added from outside the library, to exactly the same place they had.
3. Open the project with **Open project**.

Paths inside the library are written as `@library/…`, so they open on the new computer whatever its user name or system. Projects last saved by Kroma 0.8 or older still hold full paths: open and save them once in 0.9 or later before you move them.

If a project still can't find its files, start a new project there and bring your subtitles with you:

1. On the old computer, open the **Post** panel and, under **Subtitle files**, save the translated `.srt` (for Khmer, **Khmer .srt**).
2. On the new computer, add the video again, then use **Import an .srt file** above the subtitle list.

An `.srt` file holds one language, so this brings back the translation, not the original lines, speakers or voice-over.

Keys don't move: they're locked to the computer that saved them. Add them again in [Settings](settings) on the new computer.

## Clearing space

Kroma has no "clear cache" button, but you can delete these folders in the library folder yourself when Kroma is closed:

| Folder | Safe to delete? |
|---|---|
| `cache/visuals` | Yes, any time. Kroma makes the timeline pictures again when needed. |
| `cache/separator-models` | Yes. It's downloaded again the next time you remove voices. |
| `downloads` | Only for projects you've finished. Projects that use a deleted video can't play or export it. |
| `voice-cache` | Only for projects you've finished. Projects lose their spoken lines. |
| `cache/separated` | Only for projects you've finished. Projects that removed the original voices lose that sound. |
| `voices`, `recordings` | No. These are your cloned voices. Delete a voice from the **Voices** page instead. |
| `stories` | Delete stories from the **Story** page instead. |
| `projects`, `batch.json` | No. These are your series' projects and the Batch list. |

In the [settings folder](#the-settings-folder), `whisper-models` is safe to delete too: the speech-to-text model is downloaded again the next time you use **On this computer**.

Finished videos in `Exports` are yours to keep or delete as you like.
