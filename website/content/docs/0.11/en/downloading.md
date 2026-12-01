---
title: Downloading videos
group: Making videos
section: 2
order: 2
---
Every project starts with a video. There are two places to get one:

- The **Media** panel (the first item in the menu on the left), for **one video**: download it from a link, or import a file you already have.
- The **Download Center** (**Downloads** in the left menu), for **many videos**: a whole series, a collection, a playlist or a channel, or a folder of episodes you already have. Each video becomes its own project. See [The Download Center](#the-download-center).

The rest of this page starts with the Media panel.

## Download from a link

1. Open **Media**.
2. In **Download from a link**, paste the link into the box that says **Paste a link or a share message**.
3. Press **Get** (or press Enter).

Under the box, **Download many (series, playlist, channel) →** opens the Download Center.

Kroma downloads with **yt-dlp**, a free tool that knows over 1,000 video sites. The panel names the common ones: YouTube, Bilibili, Douyin, Youku, iQiyi, Facebook and TikTok.

While it works you'll see what's happening:

| Message | What it means |
|---|---|
| **Reading the link…** | Finding the video on the page |
| **Downloading 45% · … · … left** | The download, with its speed and time left |
| **Getting the site's subtitles…** | Saving the site's own subtitles too |
| **Joining video and audio…** | Putting the picture and sound together into one file |

Press the **×** next to the progress to cancel. When it's done, Kroma says **Downloaded.**, or **Downloaded, with the site's subtitles (zh-Hans)** (or another language code) when the site had subtitles.

If the box doesn't hold a link, Kroma says: *"Paste a link that starts with https:// (a share message with a link in it works too)."*

## Share messages

Apps like Douyin and Bilibili don't give you a plain link. Their **Share** button copies a whole message, such as:

`【Is a hamburger really junk food?】 https://b23.tv/abc123`

Paste the whole thing. Kroma finds the link inside it, and also reads the title. You'll see **Title: …** under the box before you press **Get**. That title becomes the video's name and the project's name.

Kroma understands titles inside `【…】`, `《…》`, `「…」` and `『…』`, or plain words before the link. It drops the app's extra words (like "copy and open Douyin") on its own.

Kroma also cleans the link before downloading:

- It removes the parts that only track who shared it.
- Bilibili links with a language in them (like `bilibili.com/en/video/…`) are fixed so they work.
- For a Bilibili video in several parts, the part number (`p=`) is kept, so you get the part you shared.
- A YouTube link from a playlist downloads only that one video, not the whole list.

## The site's own subtitles

Many sites have subtitles of their own. Kroma asks for them with every download, Chinese first (Simplified, then Traditional, including Bilibili's AI subtitles), and English too.

When a video comes with subtitles, its row in **Media** shows a small badge with the language codes, like `zh-Hans`.

Why it matters: when the site has subtitles, **Make Khmer subtitles** uses them and skips speech-to-text: Chinese first, then English, then any other language the site has. That's faster, and the lines are usually exact. See [Subtitles](subtitles).

If the site refuses the subtitles (this happens when it's busy), Kroma says **Retrying without the site's subtitles…** and gets the video anyway.

## Quality

Kroma picks the best version up to **1080p** and saves it as an **MP4** file when the site has one. 1080p is the size of the exports, so a bigger download wouldn't help. In the Download Center you can choose **720p** or **480p** instead.

Some sites, like Bilibili, only give 1080p when you're signed in. Others only play some videos for members. To use your logins:

1. Sign in to the site in your web browser.
2. In Kroma, open **Settings → Downloads**.
3. Under **Use my logins from**, choose your browser: **Chrome**, **Safari**, **Firefox**, **Edge** or **Brave**. The default is **None · public videos only**.

Your computer may ask you to allow this. Safari also needs Full Disk Access for Kroma.

## Where downloads go

Each download from the **Media** panel gets its own folder (named with a number) inside the download folder, together with the site's subtitles. The Download Center uses a folder per series instead (see [One project per episode](#one-project-per-episode)). The default download folder is `downloads` in your [library](projects-and-files#the-kroma-studio-library-folder), for example:

- Mac: `Movies/Kroma Studio/downloads`
- Windows and Linux: `Videos/Kroma Studio/downloads`
- With the library in Google Drive: `My Drive/Kroma Studio/downloads`

To see them, open **Settings → Folders** and press **Open** next to **Download folder**. Press **Change…** to use another folder, or **Reset** to go back to the default. See [Settings](settings).

## Import a file

Already have the video? In **Media**, press **Import** at the top right of the **Media** section. You can pick several files at once.

Kroma opens these kinds of video files: `.mp4`, `.mov`, `.m4v`, `.mkv`, `.webm`, `.avi`, `.flv` and `.ts`.

With your library on this computer, imported files stay where they are. Kroma doesn't copy them, so don't move or delete them while you're working on the project. While the library is in a cloud or another folder, they're copied into it first, so the project opens on any computer (see [Files from outside the library](projects-and-files#files-from-outside-the-library)).

A file with only sound (no picture) can't go on the video track yet. Kroma tells you: *"Audio-only files can't go on the video track yet."*

## More than one clip

The **Media** section lists every video in the project. Each row shows the name, the length, the picture size (like `1920×1080`) and the subtitle badge if it has one. When a video has a title in another language, its Khmer translation shows too, above the original: every video in the list gets its own, as soon as it's added (see [Titles in Khmer](#titles-in-khmer)).

- The **first** video you add goes onto the timeline by itself. It also names the project, and if it's a tall video the format switches to **9:16**.
- Videos you add after that only go into the list. Press the **+** on a row (**Add to the end of the timeline**) to put it after the others.
- On the timeline, drag a clip to change the order, and drag its edges to trim it. See [Subtitles](subtitles#the-timeline).

One thing to know: **Make Khmer subtitles** works on the video of the **first clip** on the timeline. For a second video, see [Subtitles](subtitles).

### The menu for each video

Each row in **Media** has a **⋯** button (**More for this video**):

| Item | What it does |
|---|---|
| **Add to the end of the timeline** | The same as the **+** on the row |
| **Show in folder** | Opens the folder with the video file, with the file selected |
| **Open the video's page** | Opens the page it was downloaded from, in your web browser. Only for downloaded videos. |
| **Copy the link** | Copies that page's link (*Link copied*). Only for downloaded videos. |
| **Translate the title again** | Translates the title anew, even when it already has one or **Translate video titles** is off (see [Titles in Khmer](#titles-in-khmer)). For the video that named the project, the project's title (and its cover's) changes with it. If it can't, it says *Couldn't translate the title*. |
| **Remove from project** | Takes the video out of the project, with its clips on the timeline |

**Remove from project** asks first when the video has clips on the timeline (*Remove this video from the project? Its clip on the timeline goes too. The file isn't deleted.*). The notice **Removed from the project** has an **Undo** button, and `⌘Z` works too. **Undo** puts the video and its clips back where they were, even after other changes since. The file itself stays where it is, and a downloaded one is still listed in [Your downloads](#your-downloads).

## Your downloads

A new project starts with an empty **Media** list, but the videos you downloaded before aren't lost. **Your downloads**, under **Media**, lists every video in your library's `downloads` folder that isn't in the open project, newest first (*Videos you downloaded before, kept in your library. Add one to this project.*).

Each row shows the video's Khmer title (with the original under it), the day it was downloaded and the file's size. Press **Add** to put it in this project's **Media** list, with its title, its link and the site's subtitles. Like any video you add, it goes onto the timeline by itself when the timeline is empty (and names an **Untitled** project); otherwise press its **+**. The arrow at the top right of the section folds the list away (**Hide**) or opens it again (**Show**).

The section shows only when there's something to add. Kroma keeps each download's title, Khmer title and link in a small file next to the video (`BV1PWYE6LEsN.mp4.kroma.json`), and the Download Center's videos use the titles from its list, so the list shows real titles rather than file names (which are often just the site's code for the video, like `BV1PWYE6LEsN.mp4`). A download that's still going, or the unfinished pieces it leaves behind, isn't listed, and each video brings only its own subtitles. Videos downloaded from **Media** by an older Kroma get their title once a project that uses them is opened. The list covers the library's `downloads` folder and, if you chose another one in **Settings → Folders**, that folder too.

## The Download Center

The **Download Center** downloads many videos at once, and makes a Kroma project for each one, ready to translate and voice. Open it with **Downloads** in the left menu. On the left you add videos; on the right is the **Queue** (or **Supported sites**).

### Add videos

1. Under **Add videos**, paste one or more links, one per line: a single video, a whole series, a collection (合集), a playlist, a multi-part upload, or a channel. Share messages work too, like `【第1集】 https://b23.tv/…`.
2. Press **Find videos** (or ⌘Enter / Ctrl+Enter).

Kroma lists every video behind each link, grouped by series or playlist, with how many it has, for example *Playlist · 40 videos · 40 picked*. Titles fill in as Kroma reads them. A long playlist or channel lists its first videos; press **Load more** for the rest.

Everything is ticked to start with. Untick what you don't want, or use the group's buttons to pick all or none. Videos already in the queue say **In queue**. Nothing downloads until you press **Download**. Until you do, a hint under the button reminds you of the steps: *1 Paste links → 2 Find videos → 3 Tick → 4 Download* (or *Tick the videos you want.* once videos are listed).

A YouTube channel link (`youtube.com/@name`) lists the channel's videos.

### Pick the latest videos

For a channel, profile or playlist, **Pick the latest [10] videos** ticks just the newest ones. Type how many in the box (10 to start with) and press **Pick**. If that's more than are listed so far, Kroma lists more pages first.

Videos you downloaded before are still skipped (**Already downloaded**), so listing the same channel again later and picking the latest fetches only the new ones.

### Douyin profiles

Douyin only shows a profile's videos to logged-in accounts, so a Douyin profile link (`douyin.com/user/…`) can't be listed. Kroma says so instead of failing: *Douyin only lists a profile's videos for logged-in accounts, so Kroma can't list this one. Paste the videos' share links instead (one per line), or use the same creator's TikTok, YouTube or Bilibili page.*

### Options

**Options** apply to the videos you download next:

| Option | Default | What it does |
|---|---|---|
| **Quality** | **1080p** | **1080p**, **720p** or **480p**. Some sites only give 1080p when you're signed in (see [Quality](#quality)). |
| **Site subtitles** | On | Downloads the site's own subtitles too, when it has them. |
| **Make a project for each video** | On | Makes a `.kroma` project for every video, with the video on the timeline. |
| **Then process them in Batch** | Off | Each video goes to [Batch](batch) as soon as it's downloaded, runs the Batch steps, and waits in **Ready to post**. See [Process them as they download](#process-them-as-they-download). |

Then press **Download … videos**.

### The queue

The **Queue** lists every video, grouped by series, with a summary like *12 done · 2 downloading · 30 waiting*. Each video shows **Waiting**, its progress with speed and time left, **Downloaded · project ready**, **Already downloaded**, or why it failed.

- **Downloads at the same time**: **1 at a time**, **2 at a time** (the default) or **3 at a time**.
- **Pause** stops new downloads from starting (those running finish); **Resume** carries on.
- **Retry failed** tries every failed video again. **Clear finished** takes finished videos off the list.
- On each video: **Open project**, **Retry** (when it failed), **Cancel**, **Show in folder**, and **Remove from the list (the files stay)**. **Retry** also starts again a video you cancelled, or one left half done when you quit.

A video whose title is in another language shows the Khmer translation, with the original under it (see [Titles in Khmer](#titles-in-khmer)).

The queue keeps going while you work on other pages, and picks up where it stopped after a restart. You get a notification for each video and a summary when the queue is done.

**Nothing downloads twice.** Kroma remembers every video it downloaded. Add the same series again and the videos you have say **Already downloaded**, so only new episodes download. Removing a video from the list lets you download it again.

**When a site asks for a break.** Downloading many videos in a row can make a site slow you down (Bilibili, or YouTube asking to confirm you're not a bot). Kroma then pauses the queue and says so: wait a while (Bilibili: a few minutes; YouTube: up to an hour) and press **Resume**, or turn on browser logins in **Settings → Downloads**.

### One project per episode

With **Make a project for each video** on, every video becomes its own project, numbered in a folder named after the series:

| What | Where |
|---|---|
| The videos | The download folder, in a folder for the series: `<series>/07 - <title> [<id>].mp4`, with the site's subtitles next to them |
| The projects | `projects/<series>/07 - <title>.kroma` in the Kroma Studio library folder |

The number keeps the episodes in order, with as many digits as the series needs (`07` in a series of 12, `007` in one of 250). Single videos have no number. The projects open ready to translate: the video is on the timeline, and a tall video starts in **9:16**.

Because every episode of a series shares a folder, they also share one [series glossary](translation#series-glossary), and covers read the episode number from the name ([Episode covers](posting#episode-covers)).

### Your own files

Already have the episodes? Under **Your own files**, press **Import files…** or **Import a folder…**. Each video becomes its own project, in natural order (EP1, EP2 … EP10, or 第2集 before 第10集).

- A folder is read directly (not the folders inside it), for `mp4`, `mov`, `mkv`, `webm`, `m4v`, `avi` and `flv` files.
- Subtitle files with the same name come with the video: `EP1.srt`, or with a language, `EP1.zh.srt`. Files with subtitles show **SRT**.
- Tick the files you want and press **Make … projects**. The projects go in `projects/<folder name>/`.
- With your library on this computer, Kroma uses the files where they are: don't move or delete them. While the library is in a cloud or another folder, they're copied into it first, so the projects open on any computer.

### Send them to Batch

Tick finished videos in the queue and press **Process … selected** to send them to [Batch](batch), which runs every step on them (subtitles, translation, voice-over, export…).

### Process them as they download

Turn on **Then process them in Batch** in **Options** before you download, and you don't have to send anything by hand: *Each video runs the Batch steps as soon as it's downloaded, then waits in Ready to post.*

- The steps Batch will run are listed under the switch, for example *Subtitles → Translate → Voice-over → Export 16:9*. **Choose the steps** opens [Batch](batch#choosing-the-steps) to change them.
- It needs **Make a project for each video** (*Needs Make a project for each video.*).
- As each video finishes, it goes to Batch and Batch starts (or the video joins the run that's going). A message says, for example, *2 downloaded videos went to Batch*.
- If you're busy with your own translation, voice-over or export in the editor, Batch waits until it's done. See [Processing](batch#processing).
- Kroma remembers which videos it handed over, so a restart neither loses nor repeats any.

Together with [Pick the latest videos](#pick-the-latest-videos), this turns a channel into ready-to-post videos in one go.

### Titles in Khmer

Chinese (and other) video titles get a Khmer translation by themselves, shown with the original: in the Download Center's queue, in **Media**, and as the title on the episode's [cover](posting#episode-covers). It's done once, in the background, with the translator you chose in **Settings → Translation**. The project and its files keep the original name.

Turn it off in **Settings → Downloads → Translate video titles**. The cover's **Title** has a **Translate** button too, to translate it whenever you like.

### Supported sites

**Supported sites** (next to **Queue**) shows the sites people ask about most, Chinese sites first, with what works on each and **Open site** to visit it:

| Site | Works |
|---|---|
| Bilibili | Videos, multi-part videos, collections (合集), series and channel uploads. 1080p and member videos need browser logins. |
| Douyin | Single videos and share messages. May need browser logins. Profiles can't be listed (see [Douyin profiles](#douyin-profiles)). |
| Ixigua / Toutiao, Xiaohongshu, Weibo, AcFun | Videos |
| Youku, iQiyi / iq.com, Tencent Video / WeTV, Mango TV | **Free only**: free episodes download; VIP episodes are locked (DRM). |
| YouTube | Videos, Shorts, playlists and whole channels. Works without installing anything else. |
| TikTok, Facebook, Instagram, X (Twitter), Vimeo, Dailymotion | Videos, and their profiles, playlists or showcases |

Under them, **Every site** lists every site the downloader can read, with **Search sites**. Protected (DRM) VIP episodes can't be downloaded by any app like this one.

## When a download fails

Kroma explains what went wrong in plain words:

| Message | What to do |
|---|---|
| *This video is protected (encrypted), so it can't be downloaded.* | The site uses DRM (copy protection), common on paid streaming. Kroma can't download these. |
| *This link isn't a video page Kroma can download from…* | Open the video itself and copy its link, not the channel or home page. |
| *This video needs you to be signed in…* | Choose your browser in **Settings → Downloads** (see [Quality](#quality)). |
| *The video isn't available any more…* | It was removed, or the link is wrong. |
| *This video isn't available from your country.* | The site blocks your country. |
| *The connection failed…* | Check your internet and try again. |

In the Download Center, the reason shows on the video in the queue, and in the [bell](notifications). If the whole queue pauses, see *When a site asks for a break* in [The queue](#the-queue).

If the top of the window says **Missing yt-dlp**, the download tool isn't installed. It shows the command to install it (on a Mac, `brew install yt-dlp`). See [Troubleshooting](troubleshooting).
