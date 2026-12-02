# Changelog

Every Kroma Studio release, newest first, written for the people who use Kroma.

Each version's section is that release's notes: it's written here first, before the release, and the GitHub release on [Heang-Dev/kroma](https://github.com/Heang-Dev/kroma/releases) uses it word for word. The same notes appear on the website's [Changelog](https://heang-dev.github.io/kroma/changelog/). In Khmer: [CHANGELOG.km.md](CHANGELOG.km.md).

## 0.12.14 — 2026-12-02

One cover for a whole series, in Khmer, and no more bar jumping in while Kroma works.

- **One cover for the whole series.** In the cover designer (**Post → Cover**, or **Cover** in **Ready to post**), **Use for the whole series** gives every episode in the series' folder the same picture and design, each with its own episode number (ភាគ ១, ភាគ ២…), and remakes their covers. Use this episode's frame or **Choose a picture…** of your own; **Stop using the series cover** goes back to each episode's own frame. While it's on, changes to the design apply to every episode, and **Save covers for every episode** remakes them all.
- **Khmer titles on covers.** A series name in another language (the Chinese folder name) is translated once and used on the covers, also when **Batch** makes them. Loose videos ("Single videos") are named by their own title, not the folder's.
- **No more bar pushing the page down.** Exporting again, designing a cover and posting no longer show a bar across the top: a short message says it started, and it's listed under the running work in the footer. **Post selected** only spins while it's really posting.
- **No episode number on single videos.** A video in **Single videos** isn't an episode, so its cover no longer shows a number (its file name's "01 - " was read as one). The cover's **Label** has a new **No number** choice for any video.
- **Covers shown everywhere.** Wherever a video's picture is shown (**Batch → Process**, **Downloads → Downloaded**, the **Media** panel), its cover comes first when it has one, like in **Ready to post**.

## 0.12.12 — 2026-12-02

Kroma in Khmer, everywhere: titles, labels, voices and notifications. And covers designed right from **Ready to post**.

- **Khmer titles instead of Chinese.** The top bar, every notification (downloads, subtitles, translation, voice-over, export, posts, Batch) and Batch's rows, details and **Ready to post** now name each video by its Khmer title, with the original under it where there's room. A finished download waits a few seconds for its title to be translated before it says so.
- **The whole interface in Khmer.** Labels that were left in English (**Batch**, **Process**, **Ready to post**, **Story**, **API key**…), the 36 preset voices' names and descriptions, group names like "Single videos" and the time units now show in Khmer when Kroma's language is Khmer. The voices still sound the same.
- **Design a cover in Ready to post.** **Cover** (or **Edit cover**) on a video opens the cover designer (frame, design, episode number, title, colour) right over the page; **Done** saves it and remakes its covers.
- **A clearer status in Batch.** Each video's state is a coloured badge (ready, failed, running), and the time shown is the work it took, not the hours between a first try and a retry.
- **Bigger pictures in Batch → Process**, and the **Original**, **Voice** and **CC** switches by the player no longer run together.

## 0.12.11 — 2026-12-02

**Ready to post** keeps up with your edits, shows the Khmer titles, and sends each episode's cover as the video's thumbnail.

- **Edited after exporting?** A video you changed after it was exported now says so in **Ready to post**: "Edited since it was exported", with **Export again**. Exporting again (and posting, which re-exports an edited video by itself) now replaces the old files in your export folder instead of saving a second copy next to them, and never asks where to save in the middle of a batch.
- **The cover is the picture.** Each video in **Ready to post** shows its episode cover (**Post → Cover**'s design, with the episode number) as its picture, or **Make cover** when there's none yet. Click the picture to watch the video.
- **Covers go with the post.** When you post, each platform gets the cover in its own format as the video's thumbnail: YouTube (custom thumbnails need a verified channel), Facebook, and TikTok when your TikTok connection allows covers.
- **Khmer titles.** **Ready to post** and **Batch → Process** show each video's Khmer title, with the original under it.

## 0.12.10 — 2026-12-02

- **Find missed lines fills a video's opening.** A line speech to text made up over music (like "使用简体中文。" over the first 30 seconds) used to hide the stretch under it, so **Find missed lines** said nothing was missing. It now removes such a line first and listens to that stretch again, without touching your other lines, their characters or their voice-over. When OpenAI's Whisper hears nothing in a stretch, Whisper on this computer listens to it too. To fix a video: timeline **⋯ → Find missed lines**, then **Make voice-over** for the new lines.

## 0.12.9 — 2026-12-02

- **No more missing lines at the start of a video.** When a video opened with music, speech to text could fill its first 30 seconds with one made-up line (like "使用简体中文。", or "嗯嗯嗯…") instead of what was said, so those lines and their voice-over were missing. Lines no one could say in that time are now dropped, and that stretch is listened to again in short pieces, as Kroma already does for quiet stretches. This now also happens with **Speech to text on this computer**. For a video already made, delete the long first line, then use **Find missed lines** on the timeline (or **Redo Khmer subtitles…**).

## 0.12.8 — 2026-12-02

Pictures for voices and characters, thumbnails wherever videos are listed, a tidier subtitle list, a voice-over volume, and Upload-Post's plan limits handled before you post.

- **A picture for every voice and character.** Characters in **Voice → Characters**, every voice on the **Voices** page, the voice menus and each line in the **Subtitles** panel now show a face, on the character's own colour. Click a picture, then **Change picture…**, to use your own picture for that voice (**Use the default** goes back). A character's description now shows on the ⓘ next to its name.
- **A clearer subtitle list.** Each line shows who says it, their picture and any speed-up on one line, the time on the right, and the original and translation underneath at full width. On hover, the line's actions (emotion, re-translate, copy, delete) take the time's place instead of covering the text.
- **Thumbnails everywhere.** The **Media** panel, **Your downloads**, **Batch → Process** and **Add from downloads** now show a picture of each video, not just its title.
- **Voice-over volume.** **Voice → Mix → Voice-over** sets how loud the voice-over is, in the preview and the export.
- **Upload-Post's plan, handled.** **Settings → Posting** and **Batch → Ready to post** show your plan and how many uploads are left this month (each platform a video goes to uses one; the free plan has 10). On the free plan, TikTok is marked **Paid plan** and can't be ticked, since Upload-Post only includes TikTok on paid plans. Kroma checks there are enough uploads left before posting, and explains when the monthly limit or a platform's daily cap is reached.
- **Tidier Translate panel.** **Do everything** now reads as a title with its steps underneath, and the buttons line up in a narrow panel.

## 0.12.7 — 2026-12-02

- **Watch a downloaded video.** In **Downloads → Downloaded**, click a video's picture to play it right there, in the same player as **Ready to post**, with **Open project** next to it.
- **Series pictures show the episode.** Each video in **Downloaded** now shows the site's own cover when there is one, and otherwise a moment from inside the episode instead of the opening seconds, which in a series are often the same logo for every episode.

## 0.12.6 — 2026-12-02

- **Watch a video before posting it.** In **Batch → Ready to post**, each video now shows a picture from its export instead of a plain icon. Click it to play the video right there, and switch between the **16:9** and **9:16** exports to check both before you post.

## 0.12.5 — 2026-12-02

- **Post text for videos with only music.** In **Batch**, a video where no one speaks stopped at the last step with "Make the Khmer subtitles first." Its posts are now written from the video's title instead. To fix one that already stopped, update, then press **Retry from here** on its **Post text** step.

## 0.12.4 — 2026-12-02

**Downloads** shows pictures of the videos, and finished downloads get a tab of their own.

- **Pictures in Downloads.** The videos **Find videos** lists, and the ones in the queue, now show the site's picture next to their title (YouTube, Bilibili, Douyin and more), so it's easy to see which is which.
- **A Downloaded tab.** **Queue** now shows only what's waiting, downloading or failed. A finished video moves to **Downloaded**: a grid with a picture from each video, its length and episode number, grouped by series, newest first. From there, **Open project**, show it in its folder, search, or tick several and **Process them in Batch**. **Clear the list** takes them off the list; the videos and projects stay.

## 0.12.3 — 2026-12-02

Batch failures that came back on every retry now fix themselves, so **Retry failed** finishes them in one go.

- **Export no longer fails on a missing voice-free background.** With your library in Google Drive, Drive could lose the music-and-effects track that **Remove original voices** makes, and every export of that video then failed with "No such file or directory". These tracks are now kept on your computer, not in the cloud (they're large and can always be made again), and when one is missing, Export makes it again by itself first.
- **Lines with nothing to say no longer stop the voice-over.** A translated line of only marks (like "ា!" or "...") can't be read aloud, so the voice-over always stopped at "Voiced 32 of 38 lines". Those lines now stay silent, and in **Batch** the lines the free voice service dropped get one more try by themselves.
- **Videos with only music go through Batch.** When no one speaks, the **Subtitles** step now says "No speech in this video (music only): kept as it is" instead of failing, the speech steps are skipped, and the video is still styled and exported.
- **No made-up line over music.** Speech to text on your computer no longer turns music into a line like "歡迎收看 歡迎訂閱 按讚 分享 分享…" (Whisper's usual filler where no one speaks).

## 0.12.2 — 2026-12-02

Douyin links download again, and a Douyin collection downloads in one go.

- **Douyin links work again.** Douyin now only answers its own page, so share links failed with "Douyin only gives videos to a browser that has visited it", even after choosing a browser. Kroma now opens the video's page itself, hidden and muted, with no account and without your browser's cookies, and downloads the video in up to 1080p with its title. Share links (`v.douyin.com/…`), video pages, and videos opened from Douyin's feed or search (links with `modal_id=`) all work.
- **Whole Douyin collections.** When a video you paste is an episode of a collection (合集), **Downloads** says so under it: **Get the whole collection** lists every episode in order, all ticked, ready to download into one folder. A collection's own link (`douyin.com/collection/…`) works too.
- **A clear message when Douyin holds back.** Douyin sometimes checks for robots and stops giving videos for a while. Kroma now says so and asks you to wait a few minutes, instead of blaming your connection.

## 0.12.1 — 2026-12-01

Speech to text on your computer is much faster on a Mac with an Apple chip, and telling a man's voice from a woman's works better under music.

- **Much faster speech to text on Apple-chip Macs.** With **Settings → Speech to Text → On this computer**, a Mac with an Apple chip (M1 or later) now runs Whisper on its graphics chip: in our test, 2 minutes of speech took 5 seconds instead of more than a minute. The first time downloads the model again, once. If it can't run, Kroma uses the usual way automatically.
- **Fewer made-up lines on your computer.** Lines Whisper isn't sure of over music or silence are left out.
- **A man's and a woman's voice, told apart better under music.** When you've used **Remove original voices**, **Find characters** without a key listens to the voices alone, without the music, so loud music no longer makes a woman sound like a man. When some lines weren't clear, the message says how many, so you can check who says them.

## 0.12.0 — 2026-12-01

Works with no key at all, keeps every character's voice the same, and adds speed, reframing and a one-click job.

- **The same voice for the same character.** **Find characters** no longer gives a character a different voice from one run or one episode to the next. Kroma chooses each voice itself from the character's gender and age, by a fixed rule, and matches names whatever their capitals. Every episode in a folder starts from the series' cast (kept in `characters.json`, like the glossary), and when you change a character's voice, the next episodes use it too.
- **Speech to text on your computer, with no key.** In **Settings → Speech to Text**, choose **On this computer**: Whisper runs on your computer, free and private, with a choice of model (**Fast · 150 MB**, **Good · 500 MB**, **Best · 1.5 GB**). The first time downloads it once. If the service you chose has no key yet, Kroma uses your computer automatically.
- **A man's and a woman's voice, with no key.** Without a Gemini or Claude key, **Find characters** (and **Make voice-over**) tells a man's voice from a woman's by how high it is, and gives each their own Khmer voice.
- **Do everything in one click.** **Translate → Do everything: subtitles → Khmer → voices** gets the subtitles, translates them, finds the characters and makes the voice-over. Then you check it and export.
- **Player switches.** **Original**, **Voice** and **CC** next to the player turn the original sound, the voice-over and the subtitles on and off in the preview (the export keeps them all).
- **Clip speed and reframing.** Select a clip on the timeline: the speed menu (0.5×–2×) speeds it up or slows it down, and its lines follow. **Reframe** zooms into part of the picture and chooses which part stays, for example the person speaking when a wide video becomes a tall one.
- **Pixelate.** A blur box can show big squares instead of a soft blur: **Objects → Style → Pixelate**.
- **New docs for 0.12.**

## 0.11.1 — 2026-12-01

The Download Center remembers what you were doing, and helps when a link needs your browser.

- **Nothing is lost when you switch pages.** **Add videos** keeps your pasted links, the videos it found, what you ticked and any errors while you visit other pages.
- **Fix a link that needs your browser, right there.** Some sites (Douyin, or a video that needs a sign-in) only answer a browser. The error now shows how to fix it: **Use cookies from** your browser, **Open** the site in it once, then **Try again** for just that link. For Douyin no account is needed.
- **Try again for any link** that couldn't be read.

## 0.11.0 — 2026-12-01

Preview your video with its intro, sponsors and outro, and a voice for every character in one click.

- **Preview with your brand.** A new button in the player plays the video as it will be exported: your intro first, the video stopping for a sponsor in the middle, and your outro at the end, with their trims, volume and fades. **Skip** jumps past a part. It shows when the video has an intro, sponsor or outro (**Style → Brand**).
- **Make voice-over finds the characters first.** With no characters yet, **Make voice-over** first finds who says each line, gives each character their own voice, then makes the voice-over. Turn off **Find the characters first** (under the button) for one voice reading every line. It needs a Gemini or Claude key, and it never redoes characters you already have.
- **Moving your library is safer.** When the new place already has a Kroma library (another computer's, or one you used before), Kroma keeps the newer copy of each file instead of an older one, and Kroma restarts right after the move so nothing is saved to the old place. Channel presets keep their intro videos and logos after a move.
- **Fixes.**
  - Saving says when it fails (for example while Google Drive isn't running) instead of doing nothing.
  - **Your downloads** no longer lists half-finished downloads, and each video keeps its own title.
  - **Translate the title again** really translates again.
  - The **Undo** after **Remove from project** brings that video back.
  - Changing **Volume** no longer restarts a Brand preview.
  - Exporting says which Brand video was moved or deleted.
  - Files imported into the Download Center are kept in a cloud library too.
- **Export marks.** Kroma now recognises a finished export by its files' names, so a project opened on another computer still counts as exported. After this update, projects show as not exported once, and posting makes a new export the first time.
- **New docs for 0.11.**

## 0.10.0 — 2026-12-01

Your brand on every video: an intro, an outro and your sponsors, plus easier access to everything you've downloaded.

- **Intro and outro.** In **Style → Brand**, add an intro and an outro to your videos: **A video of mine…** (your channel's opening or end screen) or **A title card** that Kroma makes, with your logo, a **Big line** and a **Second line**, this episode's title, your **Font**, **Text colour**, **Background** colour or picture, and its **Length**. They're added when the video is exported and fitted to every format, so your timeline, subtitles and voices don't move.
- **Sponsors.** **Add a sponsor** puts a sponsor's video or title card **After the intro**, **Before the outro**, or **In the middle** of the video. One in the middle moves to the nearest gap between two lines, so it never cuts a sentence; set its moment with the **At** slider or **Use the playhead**.
- **See the whole video in order.** **Brand** shows every part as a tile (intro, your video, sponsors, outro) with its picture and length. Click one to edit it with a live preview: a video plays only the part you keep (**Starts at**, **Ends at**) at its **Volume**, and a title card plays with its fade. **Fade in and out** smooths every cut, and **Exported length** shows the final length.
- **On the timeline too.** A locked tag shows what plays before your video, an amber **Sponsor** marker shows where a sponsor plays, and a locked block after the end shows the outro. Click any of them to open **Brand**.
- **Saved with your channel.** The intro, outro and sponsors are part of the look, so channel presets, **Use this look for other episodes…** and **Batch** give them to every video. **Add them to this video** turns them off for one video.
- **Your downloads, always at hand.** **Media** now lists every video you've downloaded that isn't in the open project (**Your downloads**), with **Add**, so starting a **New project** never loses track of them. Downloads keep their titles and links.
- **A menu for each video.** The **⋯** next to a video in **Media**: **Add to the end of the timeline**, **Show in folder**, **Open the video's page**, **Copy the link**, **Translate the title again**, and **Remove from project** (with **Undo**; the file itself is never deleted).
- **New docs for 0.10.**

## 0.9.0 — 2026-12-01

Keep your work in Google Drive, and open it on any computer.

- **Your work in the cloud.** Kroma can keep everything (projects, downloaded videos, voices, exports, Batch and stories) in **Google Drive**, **OneDrive**, **iCloud Drive** or **Dropbox**, on **This computer**, or in **Another folder**. Choose in **Settings → Folders → Where Kroma keeps your work**. Google Drive is the default: with Google Drive for desktop installed, a new Kroma keeps its work in `My Drive/Kroma Studio` from the start.
- **Moving is safe.** **Move here…** shows how big your library is, copies it, then **Restart now** opens Kroma from the new place. Your old folder is never deleted; you remove it yourself once you've checked the copy. Already have work on this computer? Kroma offers the move once.
- **Open your projects on another computer.** Projects, Batch, the Download Center and stories now point to their files inside the library, not by the full path, so a project saved on your Mac opens on a Windows PC signed in to the same Google Drive. Videos and logos you add from elsewhere (like the Desktop) are copied into the library, so nothing is left behind.
- **Every video's title in Khmer.** Only a project's first video got a Khmer title; a second video downloaded or added to the same project stayed in Chinese. Now each video in **Media** gets its own translation (with the original under it) as soon as it's added, and older projects get theirs when you open **Media**.
- **New docs for 0.9.**
## 0.8.1 — 2026-12-01

Posting fixes: Facebook Pages, honest results, and a warning before long YouTube videos.

- **Post to your Facebook Page again.** With more than one Page on your Facebook account, the **Facebook Page** list in **Settings → Posting** came up empty, so Facebook posts couldn't start. It lists your Pages again, and shows **Choose a Page** until you pick the one to post to.
- **No more "Not posted" for videos that went up.** While YouTube or Facebook was still processing a video, Kroma could report **Not posted to YouTube**, even though the video appeared a few seconds later. Kroma now waits for the platform to finish, and when a post really fails, it shows the reason the platform gave.
- **A warning before long YouTube videos.** YouTube removes videos over 15 minutes from channels that haven't turned on long videos, without saying so. Before posting one, Kroma asks whether your channel has them on; **Cancel** opens YouTube's verification page. Once your channel is verified, turn on **YouTube long videos are on** in **Settings → Posting** (or answer **OK** once) and Kroma stops asking. In **Batch**, a long video stops with the reason instead.

## 0.8.0 — 2026-11-30

Channel presets: set up your channel once, then use it for every video.

- **Channel presets.** Save your channel's whole setup under a name, like "Drama Khmer": the subtitle style, logos and blur boxes, cover design, format, language and voice-over setup, together with Batch's steps (which steps run, the voices, the export formats and size). In **Style → Channel presets**, press **Save…**. Click a preset to give the open video its look (with **Undo**).
- **Presets in Batch.** **Batch** has a **Channel preset** section above the steps: one click sets every step and copies the preset's look first. Change a step and **Update …** saves it into the preset, or **Save these steps as a preset…** makes a new one.
- **See a look before you copy it.** **Use this look for other episodes** and Batch's **Copy the look from…** show a picture of the look on the video, with its format, language, voice and objects.
- **Hear an emotion before choosing it.** In a line's emotion menu, point at an emotion and press ▶ to hear the line said that way (Designed and Cloned voices). The recording is kept, so choosing it afterwards voices the line at once.
- **See everything working in the background.** The bar along the bottom shows how much is running (**2 running**), on every page. Click it for a short list: each job with its progress and where it belongs (Translate, Voice, Downloads, Batch…). Click a row to go there, or × to cancel it. Work that finished in the last 15 minutes stays listed, with what went wrong if it failed.
- **New docs for 0.8**, which also cover everything from the 0.7 updates: the player controls, Khmer titles, choosing the cover frame and the subtitle list that follows the video.

## 0.7.3 — 2026-11-30

A smoother subtitle list, and a tidier Style panel.

- **The subtitle list glides with the video.** While it plays, the list on the right scrolls smoothly, like a teleprompter, instead of jumping a line at a time. The line being spoken is highlighted and the others dim. Scroll the list yourself and it waits a moment before following again.
- **The list fits a narrow panel.** Each line's time, length and character sit on one line, and the quick actions (**Re-translate this line**, **Delete line**…) float over the line's corner when you point at it, so there are no more empty gaps between lines.
- **The animation preview is never blank.** In **Style → Animation**, the preview keeps showing the finished line between replays.
- **Style panel layout.** **My styles** and the button to use a look for other episodes no longer get cut off.

## 0.7.2 — 2026-11-30

Khmer titles, any frame for your cover, and a subtitle list that follows along.

- **Titles in Khmer.** Chinese (and other) video titles now get a Khmer translation, shown with the original: in the Download Center's queue, in **Media**, and as the cover's title. Turn it off in **Settings → Downloads → Translate video titles**. The cover's **Title** also has a **Translate** button.
- **Choose any frame for the cover.** In **Post → Cover**, drag **Or drag to choose the frame** to any moment of the video and the preview follows, next to **Auto-pick a frame** and **Use the playhead**. If the video has subtitles burned into it, the cover offers **Hide original subtitles** to blur them.
- **The subtitle list follows the video.** While it plays, the **Subtitles** list glides to keep the line being said in the middle, clearly highlighted. Scroll it yourself and it waits a moment before following again.

## 0.7.1 — 2026-11-30

A fuller player, and an undo for format changes.

- **More player controls.** Under the preview, next to play and the 5-second jumps: **Go to the start**, **Previous line** and **Next line**, **Replay this line** (**R**), **Repeat this line** (**L**, plays the line over and over while you work on it), a **Playback speed** menu from 0.5× to 2× (the voice-over follows), and **Mute** (**M**).
- **Undo for a format change.** Choosing another format (or what happens when the video doesn't fit) in **Style** shows a notice with **Undo**, in case the click was an accident.

## 0.7.0 — 2026-11-30

Catch problems before you export, fix lines that stay on too long, and characters told apart by their voices.

- **A check before you export.** **Export** first shows **Before you export** when something could still be better: lines not translated, lines mixed with another script, lines with no voice-over or spoken too fast, lines that stay on screen far too long, and long stretches with no subtitles. Each has its own fix button (**Translate them**, **Re-translate them**, **Voice them**, **Shorten them**, **Fit them to the speech**, **Find missed lines**), the list updates as you fix things, and **Export anyway** always goes ahead. When nothing's wrong, export starts straight away.
- **Fix lines that stay on too long.** Speech-to-text sometimes stretches a short line's end over the music after it (a few words lasting 24 seconds). Kroma now spots these lines, listens to them again, and moves their end to where the speech stops. It's in the export check and in the timeline's **⋯** menu (**Fit … too-long lines to their speech**).
- **Find characters listens to the voices.** With a Gemini key, **Find characters** hears the video's sound with its lines and tells speakers apart by their voices (man or woman, child or adult, the same voice coming back), not only by the words, so it's much more accurate. One voice keeps one name all through the video. Without a Gemini key it reads the words, as before.
- **Subtitles follow the voice.** With the voice-over on, each subtitle now shows while its voice-over line plays and hides when it stops, so nothing stays on screen while nobody speaks (in the preview and the export). Turn it off in **Voice → Mix → Subtitles follow the voice**.
- **The timeline glides while playing.** Instead of jumping a screen at a time, it scrolls smoothly with the playhead held a third of the way across.
- **Kroma tries again by itself.** When a voice-over, translation or download fails for a passing reason (the engine busy, a dropped connection), Kroma waits a few seconds and tries again before telling you. Choose how often in **Settings → Notifications → Try again automatically** (twice by default). A missing key or setting is still told straight away.

## 0.6.0 — 2026-11-30

Easier to use: one voice picker you can listen to, shorter panels, and previews before you choose.

- **One voice picker, with ▶ on every voice.** In **Voice**, the long list of voices is now a single searchable **Voice** picker: your cloned voices, the designed voices by group, and the instant voices. Every voice in it has ▶ to hear it before you choose (a designed voice without a sample shows the button that makes one). **Browse all voices →** opens the **Voices** page; **Clone a voice** is right there too.
- **The voice-over switch is at the top.** The voice-over turns on and off from the switch in its heading. **Mix** only shows while it's on, **Characters** is one short line until you use it, and **Timing and emotion** is folded into **Fine-tune**, with its heading saying when lines run too fast.
- **Style, most-used first.** **Size**, **Position** and **Bilingual** come first, then six presets with **More styles** for the rest. **Animation** plays a live preview of the chosen motion on a sample line, and **Font** lists each font written in its own lettering with a Khmer sample. Outline, shadow and colours are folded into **Fine-tune the look**, and **Format** moved below.
- **Every panel opens at its top.** Switching panels no longer leaves you halfway down.
- **Cleaner pages.** The editing steps and **Export** show only in the editor. The **Voices** page has chips to jump to a voice group, smaller cards, and no row of greyed-out buttons when the voice engine is off. Once a video has subtitles, **Translate**'s main button becomes **Redo … subtitles…**, so you don't redo them by accident. Each **Tone** in **Recap narration** shows a sample line.
- **Greyed-out buttons say why.** **Post**, **Generate story** and **Download** say what's missing next to them.

## 0.5.6 — 2026-11-30

Fixes from a full check of the app: your keys are safe, characters stay put, and nothing you do gets lost.

- **Your API keys can't be erased on a Mac.** If Kroma's settings file went missing or got damaged, the next start could save an empty set of keys over the ones in your keychain. Now the keychain is always read first, a key goes only when you remove it, and a damaged settings file is kept as `settings.broken.json` instead of lost.
- **Find characters gives the same answer every time.** It no longer guesses differently on each run, it reuses the characters you already have instead of renaming them, and a line whose speaker you picked by hand stays as you set it.
- **Batch waits for your work.** A batch (for example one started by **Then process them in Batch**) no longer takes the editor while your own translation, voice-over or export is running: it starts when that finishes. **Stop** stops only the batch.
- **Nothing lost while you edit.** Dragging a line or trimming a clip while a translation or voice-over is filling in no longer drops the lines that arrive meanwhile. Deleting a line during **Make voice-over** no longer stops it.
- **Exporting for posting leaves your format alone.** Exporting another format from **Post** no longer switches the project's format (and the preview) while it exports.
- **Post texts in Ready to post are saved safely.** Editing a post text no longer overwrites what posting saved, and the last thing you typed is saved when you close the row.
- **Undo does what you expect.** Clicking into a line or the title without changing anything no longer adds an empty undo step or clears **Redo**.
- **The preview shows every line.** A long line with several short lines starting inside it no longer disappears from the preview.
- **Downloads keep titles and files right.** Chinese and Khmer titles no longer come out with `�`, a download no longer fails with "no video file was found" because of a long file name, and **Retry** right after cancelling (or quitting mid-download) starts it again.
- **More fixes.** Stopping and starting the voice engine quickly works; lines Gemini couldn't do (and Google Translate did) still get the mixed-script check; **Add image** works on Windows; arrow keys on a focused slider no longer move the playhead; projects are saved whole, so a crash while saving can't damage them.

## 0.5.5 — 2026-11-30

A tidier update card.

- **The update card reads better.** Its icon sits next to the title only, so the text, the progress bar and the buttons use the card's whole width.
- **No more "Downloading" at 100 %.** While the new version is being set up after the download, the card says **Getting Kroma … ready…** ("Almost there: setting up the new version"), then **Restart to update**.

## 0.5.4 — 2026-11-30

Every line of the video first, then the translation: speech that speech-to-text used to miss is found.

- **No more stretches without subtitles.** Speech-to-text used to drop real dialogue when there was background music (cartoons, dramas with a score), leaving gaps of 10–50 seconds with no lines. It now keeps a line unless it's both probably not speech and unsure of the words, and after the first pass it listens again to every stretch of 5 seconds or more that has no lines, in short pieces, and adds what it hears. Only then does **Make Khmer subtitles** translate, so every line gets translated.
- **Site subtitles are checked too.** When a video's own subtitles (Bilibili's automatic ones, for example) leave more than half a minute uncovered and you have a speech-to-text key, Kroma listens to those stretches as well before translating.
- **Fill the gaps in a project you already have.** In the timeline's **⋯** menu, **Find missed lines** listens only to the stretches without lines (it says how many), adds the lines it finds, and translates them straight away. The **Overview** bar shows where the gaps are.

## 0.5.3 — 2026-11-30

Quick actions on every subtitle line, and one-click fixes for lines mixed with another script.

- **Quick actions on each line.** In the **Subtitles** list, each line has **Re-translate this line**, **Copy the translation** (or **Copy the original** before it's translated) and **Delete line** at its top right: they show when you point at the line, and stay on the selected one. A re-translated line gets the same automatic fix as a full translation: if it comes back mixed with another script, Google Translate fixes it.
- **Mixed lines flagged in the list.** A line with letters of another language in it (Chinese left in, Thai inside Khmer) shows a **Mixed script** chip with **Fix**, and a bar at the top of the list counts them with **Fix all**. Projects translated before 0.5.2 can be cleaned up in one click this way.
- **Copy works every time.** **Copy** buttons (in the subtitle list and in **Post**) no longer fail when the window isn't in front.

## 0.5.2 — 2026-11-30

Translations that show up as they come and stay in one script, and a timeline that's easy to move around in long videos.

- **Khmer lines appear while they're translated.** Each batch of translated lines goes into the timeline and the **Subtitles** list as soon as it's in, instead of all at the end. The whole translation is still one **Undo**, and if you cancel, the lines already translated stay (**Translate missing** does the rest).
- **No more Chinese or Thai left in Khmer lines.** The translator is told to write everything in Khmer script, names included. A line that still comes back mixed is fixed automatically: a name left in Chinese is replaced by its Khmer, and a line with Thai letters in it is translated again. Lines that are still mixed get an orange dot on the timeline and count in **to fix**, and the **⋯** menu has **Re-translate {n} mixed lines** to fix just those, without translating everything again.
- **An overview of the whole video.** Above the ruler, the **Overview** bar shows the whole video: where the subtitles are, a marker for every line that needs work (yellow: not translated, orange: mixed, red: no voice-over), the playhead, and a box for the part on screen. Drag the box to scroll, or click anywhere to jump there.
- **Faster ways to move.** **Home** and **End** go to the start and the end; **↑** and **↓** go to the previous or next subtitle line. Click the time under the preview and type a time (like `12:30`) to go there. The mouse wheel scrolls along the timeline (**Shift** + wheel scrolls the rows). The timeline now follows the playhead wherever it jumps, for example when you click a line in the **Subtitles** list.
- **A clearer time ruler.** Labelled marks with smaller marks between them, spaced for the zoom (tenths of a second when zoomed in, hours for long videos), and the exact time under the pointer with a guide line through the tracks.
- **The timeline keeps its zoom.** Coming back from another page no longer squeezes the whole video into the screen: the zoom and position stay as you left them. A new project opens zoomed so its lines can be read.

## 0.5.1 — 2026-11-30

The newest videos of a channel in one go, processed as they download.

- **Pick the latest videos.** When you list a channel, profile or playlist in **Downloads**, **Pick the latest [10] videos** ticks just the newest ones (Kroma lists more pages when it needs to). Videos you downloaded before are still skipped, so listing the same channel again later fetches only the new ones.
- **Process them as they download.** Turn on **Then process them in Batch** in the Download Center's **Options**: each video goes to Batch as soon as it's downloaded, runs the Batch steps (for example subtitles, translation, the Khmer voice-over and export), and waits in **Ready to post**. The steps are listed under the switch; **Choose the steps** changes them. It needs **Make a project for each video**.
- **Douyin profiles explained.** Douyin only shows a profile's videos to logged-in accounts, so a Douyin profile link can't be listed. It now says so, and suggests pasting the videos' share links (one per line) or using the creator's TikTok, YouTube or Bilibili page.

## 0.5.0 — 2026-11-30

Karaoke captions that follow the voice, a timeline you can really edit, and no more keychain question after updates.

- **Karaoke captions.** In **Style → Animation**, **Karaoke** fills each word with colour as it's said and keeps it filled, so the colour sweeps across the line. The colour is **Spoken word colour**. The preview and the exported video match.
- **Word animations follow the voice-over.** When a line has a voice-over, **Karaoke**, **Spoken word** and **Word by word** follow the voice itself: when that line's voice starts, how fast it plays, and when it ends. Before the voice starts no word is lit; once it ends the whole line is. Without a voice-over they follow the subtitle's time, as before.
- **Every subtitle line visible on the timeline.** Lines that overlap now sit on rows of their own instead of covering each other. Each one shows the Khmer with the original line under it, the speaker's colour on its edge, and its full text, times and speaker when you hover it. The timeline grows to keep the **Voice** and **Video** tracks in view.
- **See what's missing.** A line that isn't translated yet is dashed with a yellow dot; a line with no voice-over has a red dot and a striped block in the new **Voice** track. The **to fix** chip in the timeline's toolbar counts them, and its arrows jump to the previous or next one. When nothing's left it says **Every line is ready**.
- **The Voice track.** It shows when each voice line really plays, with its speed (for example **1.3×**), red when it runs past the next line. Click one to go to its line.
- **Edit right on the timeline.** Double-click a line to type into it (Enter saves, Esc cancels). **Add subtitle** adds a line at the playhead. Right-click a line for **Edit the text**, **Split at the playhead**, **Merge with the next line**, **Duplicate** and **Delete**. **S** splits the selected line when the playhead is on it. Dragging a line snaps to other lines and the playhead, and shows its times while you drag.
- **Expand the timeline.** The **Expand: show every line in full** button makes the rows taller and zooms in so whole lines are readable; press it again to go back.
- **Clear things from the timeline.** The **⋯** menu has **Clear the Khmer text…**, **Remove all voice-overs…**, **Delete all subtitles…** and **Clear the timeline…** (your files stay in **Media**). Each asks first and can be undone. The same menu chooses what the timeline shows: the original line, the voice-over track, and snapping.
- **An empty timeline says what to do.** Before there's a video, it shows **Add a video to start** with an **Add a video** button.
- **On a Mac, no more keychain question after updates.** 0.4.1 didn't stop it after all: the keychain trusts each exact build of Kroma unless it's signed with a paid Apple Developer ID. Kroma now keeps your API keys in the keychain through macOS's own `security` tool, which never changes. The first time 0.5.0 starts, it moves your keys over and macOS asks one last time; choose **Always Allow**. Windows and Linux never asked and don't change.

## 0.4.1 — 2026-11-30

No more keychain question after every update, and a steady update card.

- **The keychain stops asking after updates.** Until now, after each update your Mac asked whether Kroma Studio may use "Kroma Studio Safe Storage" (where your API keys are kept). Kroma is now signed the same way in every release, so after this update choose **Always Allow** one last time, and later updates won't ask again.
- **The update card no longer flickers.** Pressing **Download** on the update card made it vanish and come back before the download started. It now goes straight to downloading.

## 0.4.0 — 2026-11-30

A narrator for story recaps, one look for a whole series, and voices with feeling.

- **Recap narration.** In **Translate → Recap narration**, **Write a recap…** has Kroma watch the video (a frame every few seconds, set in **Look at the video every**) and read its subtitles, then write a Khmer narration that retells the story, timed to the picture. Choose the **Tone** (**Dramatic recap**, **Calm storyteller**, **Suspense**, **Funny**), **Nonstop** narration or only **Between the dialogue**, and the **Narrator voice**. Names follow the series glossary. Kroma replaces the subtitles with the narration (undo brings them back), lowers or removes the original voices, and the finished notice offers **Make the voice-over**. Needs Gemini or Claude.
- **One look for the whole series.** In **Style → Whole series**, **Use this look for other episodes…** gives the other episodes in the same folder this episode's look: the subtitle style, logo, text and blur boxes, the cover design, the format, the language and the voice-over settings. Each episode keeps its own subtitles and voice lines. **Batch** has the same as its first step: **Copy the look from…**.
- **An emotion for each line.** Each subtitle line has an emotion chip: **Happy**, **Sad**, **Angry**, **Scared**, **Surprised**, **Whisper**, **Shouting**, **Crying**, **Laughing**, **Calm**, **Excited**, or your own word. Kroma's voice engine speaks the line that way, and changing it re-voices only that line. Microsoft's instant voices can't do emotions; their chip says so.
- **See which lines run too fast, and fix them.** Each voiced line shows how much it's sped up (for example **1.41×**), amber when it's quick and red at the limit. In **Voice → Timing and emotion**, **Fix long lines** rewrites only the lines that are too long into shorter ones that mean the same, then re-voices them, and **Find emotions** suggests an emotion for each line. Both need Gemini or Claude, and undo works.

## 0.3.0 — 2026-11-28

Kroma in Khmer.

- **Use Kroma in Khmer.** Choose the language in **Settings → Appearance → Language**: **ខ្មែរ**, **English**, or **Automatic** (Khmer when your computer is set to Khmer). Every panel, page, setting, button, notification, error and the Mac menu bar switch at once, without restarting, and your project stays open. Brand names, the page names **Batch**, **Story**, **Download Center** and **Ready to post**, and the designed voice names stay in English.
- **The left menu fits short windows.** On a window less than 800 px tall, the items sit a little closer and the menu scrolls, so **Batch** and **Settings** are never cut off.

## 0.2.3 — 2026-11-28

Notification banners on the Mac.

- **Notification banners on the Mac.** Kroma now asks your Mac for permission to show notifications, and appears in **System Settings → Notifications** as **Kroma Studio**. Before, macOS refused Kroma's notifications without asking. After updating, press **Send test** in **Settings → Notifications** and choose **Allow** when your Mac asks; then pick **Banners** for Kroma Studio in System Settings.
- **Kroma tells you when notifications are blocked.** If your computer refuses Kroma's notifications, a notice says so with **Open settings**, and **Settings → Notifications** shows a warning until one gets through.

## 0.2.2 — 2026-11-28

Cancelling a voice-over really stops it.

- **Fixed: a cancelled voice-over kept the voice engine busy.** Before, pressing cancel stopped it in Kroma, but the voice engine went on voicing every remaining line, so your next voice-over sat at **Waiting in line** until it finished. Now the engine stops after the line it's speaking, and the next voice-over starts straight away.

## 0.2.1 — 2026-11-28

Notifications you hear and see, even when your Mac hides them.

- **The notification sound always plays.** On the Mac, Kroma now plays the sound you chose in **Settings → Notifications** itself, inside Kroma and while you're in another app, even when macOS mutes Kroma's notifications. You never hear it twice.
- **Unread count on the Dock icon.** Kroma's icon shows how many notifications you haven't seen, so finished or failed work stands out even without banners. It bounces once when something fails while you're in another app.
- **Help when banners don't pop up.** **Settings → Notifications → Not seeing them?** explains the alert style (**Banners** or **Alerts**) and Focus, and **Notification log** shows what Kroma sent and whether your computer showed it.

## 0.2.0 — 2026-11-28

Tools for whole series: hide the original subtitles automatically, animated captions, one spelling for every name, your own styles, and numbered episode covers.

- **Hide original subtitles.** In **Objects**, **Hide original subtitles** now finds the Chinese subtitles burned into the video and puts a blur box exactly over them for the whole video, whether the video uses **Blur**, **Bars** or **Crop**. If it finds none it says so. Batch can do it too: turn on **Hide original subtitles** in its steps.
- **Animated captions.** In **Style → Subtitle style → Animation**, choose how each line appears: **Fade in**, **Pop** or **Slide up**. Or let the words follow the voice: **Spoken word** lights up the word being said (pick its colour in **Spoken word colour**), and **Word by word** shows words as they're said. The preview and the exported video move the same way.
- **Series glossary.** In **Translate → Series glossary**, names and terms get one spelling that every episode in the same folder uses. Kroma fills it in after a series' first translation, **Find names** adds more, and you can fix or remove any name. Gemini and Claude follow it; with Google Translate, the names are swapped in before translating.
- **Save as my style.** In **Style**, **Save as my style** keeps your whole subtitle look (font, colours, size, position, animation) under **My styles**, for every project and for Batch.
- **Episode covers.** In **Post → Cover**, make a thumbnail with the episode number (**ភាគ ៥**, **EP 5**, **Part 5** or your own word) and the series title, in four designs (**Badge**, **Big number**, **Banner**, **Minimal**) and any colour. The number is read from the episode's name ("05 - …", "EP12", "第27集"). Kroma picks a sharp frame, keeps hidden subtitles blurred, and **Save covers** saves 16:9 (YouTube) and 9:16 (TikTok, Reels) covers next to the exported videos. Batch can make covers for a whole series with **Make covers**.

## 0.1.13 — 2026-11-28

Many more subtitle styles, with Khmer display fonts, shadows and glows.

- **33 subtitle styles** in **Style → Subtitle style → Preset**, in four groups: **Outlined**, **Glow**, **Khmer fonts** and **On a box**. Each one shows as a small preview, drawn exactly as it will look in your exported video. Picking one changes the colours, outline, box, shadow and font; your size, position and **Bilingual** setting stay as they are.
- **Khmer display fonts.** Seven fonts now come with Kroma: Koulen, Moul, Battambang, Bayon, Dangrek, Fasthand and Hanuman. Choose one in **Font**, or pick a style that uses it, such as **Moul gold**, **Poster**, **Comic**, **Serif** or **Handwritten**.
- **Shadow and glow.** A new **Shadow** slider adds a soft shadow under the text. **Shadow colour** turns it into a glow, as in **Gold glow**, **Fire**, **Ice** and **Magic**.
- More boxes: **Light box**, **White box**, **Highlight**, **Violet box**, **Red box**, **News**, **Blue box** and **Green box**.
- **Batch** offers every style in its **Subtitle style** list.
- Your existing projects keep exactly the look they had.

## 0.1.12 — 2026-11-28

More reliable updates on the Mac.

- **Updates download once.** Checking for updates while a download is already running no longer starts a second download of the same file, which could make the progress jump back and forth and spoil the download.
- **A damaged download is caught.** Kroma checks the downloaded update against the one on GitHub, and downloads it again instead of installing a broken copy.
- **A downloaded update survives a restart.** If you quit Kroma before pressing **Restart to update**, the update is ready straight away next time, without downloading it again.
- **If an update can't be installed, Kroma says why.** When your Mac doesn't let Kroma replace itself in Applications, Kroma reopens as before, tells you what happened, and opens the new Kroma Studio in Finder so you can drag it into Applications. You can also allow Kroma Studio in **System Settings → Privacy & Security → App Management**.

## 0.1.11 — 2026-11-28

Your API keys stay saved through updates, Kroma opens where you work, and notifications can make a sound.

- **API keys no longer disappear after an update.** If a new version of Kroma can't read a saved key from the Mac's keychain, the key is kept instead of being lost, and **Settings** says so. Paste it again, or choose **Always Allow** when your Mac asks. If your keys went missing after an earlier update, paste them once more in **Settings → Translation**, **Speech to Text** and **Posting**.
- **Kroma opens where you work.** **Settings → Translation** now opens only the very first time you start Kroma, not after every restart or update.
- **Notification sounds.** In **Settings → Notifications**, choose a sound for **When work is done** and **When something fails** (on the Mac, from its own sounds), and press **Play** to hear it. Notices shown inside Kroma play the sound too.
- **Not seeing notifications?** **Settings → Notifications → Not seeing them?** opens your system's notification settings, where you can allow Kroma Studio and its sound.
- The notification bell now sits after **New**, **Open** and **Save** in the title bar.

## 0.1.10 — 2026-11-27

**Batch: process many videos at once**

- New **Batch** page. Add videos from the Download Center (or any project files), choose the steps once: subtitles, translate, find characters, voice-over, remove original voices, subtitle style, export, post text. Then press **Process**. Each video goes through every step, one after another, while you do something else.
- It stops before posting, so you check each video first. Finished videos wait in **Ready to post**.
- Follow every video's progress step by step. If a step fails, Kroma says why and you can **Retry from here** or **Fix by hand**. The list is kept, so after a restart you see where things stopped.
- In the Download Center, tick finished downloads and send them to Batch.
- You get a notification for each video and a summary when the batch is done.

**The right format for each platform**

- When posting, choose the format for each platform: YouTube 16:9, and TikTok, Facebook and Reels 9:16 by default. Kroma exports each format it needs and uploads the right file to each platform. This works in the Post panel and in Ready to post.

**Nicer empty pages**

- Pages with nothing in them yet now show a small illustration and say what to do next.

Only post videos you have the right to use, and only clone voices with the speaker's permission.

## 0.1.9 — 2026-11-27

Notifications, and a better list of supported sites.

- **Notifications.** A bell in the title bar keeps everything that finished or failed — downloads, subtitles, translation, voice-overs, exports, posts, stories — with a button to retry or open it. When Kroma is in the background, your computer tells you too.
- **Settings → Notifications**: turn notifications or their sound off, only be told about failures, choose which kinds you want, and send a test.
- **Supported sites** is now a grid: Chinese sites first, what works on each, and **Open site** to visit it.
- **Check for updates follows "Update automatically".** With it off, checking only tells you a new version is out; you choose when to download.


## 0.1.8 — 2026-11-27

Dropdowns you can search, and adding characters to a story.

- **Every dropdown can be searched.** Lists open with a search box: type "king", "girl" or "narrator" to find a voice. The current choice has a ✓ and is shown straight away; voices are grouped (your voices, then the presets by kind, then instant voices) with a line about how each one sounds.
- **Story → Add character.** Type a name in the Cast panel and press Add: a new line starts for them in the script, with a fitting voice you can change.
- A character shows up in the cast as soon as you start their line.


## 0.1.7 — 2026-11-27

The Download Center, and one look for every page.

- **Download Center** (Downloads in the left menu). Paste links — a Bilibili, Douyin or YouTube video, a whole series, a collection, a multi-part upload or a channel; share messages work too. **Find videos** lists them all; tick the ones you want, choose the quality, and **Download**. Each video becomes **its own project**, numbered in a folder for the series, ready to translate and voice.
- **The queue** downloads 1–3 at a time with speed and time left, keeps going while you work, picks up after a restart, never downloads the same video twice, and waits when a site asks it to slow down.
- **Import files / a folder**: episodes you already have become one project each, in the right order (EP1, EP2 … EP10), with their .srt subtitles.
- **Supported sites**: Chinese sites first; ✓ means it works, **Free only** means free episodes download and VIP episodes are locked.
- **YouTube** works without installing anything else.
- **One look for every page**: the same header on Voices, Story and Downloads; Voices has filters and search; a wider left menu so every label fits.


## 0.1.6 — 2026-11-27

Kroma's own voice engine, and a cleaner, steadier interface.

- **The voice engine is built in.** Settings → Voice Engine → **Install voice engine** sets it up once (about 2 GB, a few minutes); then **Start**. Nothing else to install or run. The first start downloads the voice model (about 5 GB). Turn on **Start the engine with Kroma** to have voices ready every time.
- **Free Colab GPU, in one click.** Choose **Google Colab** and press **Open in Colab**; paste the address it prints.
- **Story studio, laid out like an editor.** Your stories on the left; **Write** (the script with Insert Pause and speaker buttons, and the cast beside it) and **Listen** (the player and every line with ↻ to speak it again).
- **Voice engine status in the status bar** on every page: start it from there.
- **Settings → Voice Engine** shows what to do next: Install, Start, Stop, Update or Remove.
- **Everything lines up**: one height for every button, field and dropdown, borders instead of shadows, side panels that open wide enough and stretch their switches, button labels that fit, long names that end in "…".
- The **status bar is on every page**, and the voice players look the same everywhere.
- Importing from Khmer Voice Studio is gone: Kroma has everything itself, and makes its preset voice samples on its own.


## 0.1.5 — 2026-11-27

Story studio, and updates you can follow.

- **Story studio.** A new **Story** page in the left menu: write a story one line per speaker (`Sokha: …` or `សុខា៖ …`), give every character their own voice and style, and Kroma reads it with the Khmer Voice Studio engine. Add `[pause 2s]` for a pause and `Sokha (whisper): …` for one line's own style. Not happy with one line? Press ↻ to speak just that line again; the rest stays the same and the earlier version is kept. Save the audio (with its .srt subtitles) wherever you like.
- **Updates you can follow.** The update card shows the speed and time left, and a dropped connection picks up where it stopped instead of starting over. Minimize the card into the status bar and keep working; click it to open it again.
- **Check for updates** from the status bar at any time.
- **Settings** in the left menu has its label like the other items, and the Settings page shows which version you're running.
- **The purple Kroma icon** in the title bar. After an update, the Dock and Finder show the new icon straight away.
- The **Next** hint sits right after the steps in the status bar.


## 0.1.4 — 2026-11-27

A new look, and fixes that matter when Kroma runs on your computer.

- **New logo.** The purple Kroma Studio icon.
- **Your edits are safe.** **Get subtitles**, **Translate all** and **Import .srt** now ask before replacing lines you already have (and Undo brings them back).
- **Any language from the site.** Kroma uses the site's own subtitles in English or other languages too, not only Chinese.
- **Words follow your language.** "Make Thai subtitles", "the original line above the translation", and so on.
- **Shortcuts on Windows and Linux** show Ctrl, Shift and Backspace. **Save as a new file** and **New window** are listed in Settings → Shortcuts.
- **Khmer Voice Studio import** has its own folder setting in **Settings → Voice Engine**.
- The **Export** step stays ticked after a restart. Deleting a cloned voice moves the project and its characters to an instant voice.

Kroma updates itself: this version downloads in the background and asks you to restart.


## 0.1.3 — 2026-11-27

A cleaner editor, laid out like Orca.

- **Steps at the bottom.** The step bar (Video → Subtitles → Khmer → Characters → Voices → Style → Export) is now a slim status bar along the bottom of the window, with **Next** at the right end.
- **Updates in a card.** New versions now show in a card in the bottom-right corner: download progress, then **Restart to update** or **Later**. After **Later**, a small **Restart to update** stays in the status bar.
- Notices sit just above the status bar.

Kroma updates itself: if you have 0.1.1 or 0.1.2, this version downloads in the background and asks you to restart.


## 0.1.2 — 2026-11-27

Fixes automatic updates on Windows and Linux (AppImage). macOS updates were already working.

From now on Kroma updates itself: it downloads new versions in the background and shows **Restart to update** in the title bar.


## 0.1.1 — 2026-11-27

Automatic updates: Kroma now checks for new versions, downloads them in the background and shows **Restart to update** in the title bar. From this version on, you'll never need to download Kroma again by hand.

- Settings → About → Updates: check now, update automatically on or off
- The code is open source (MIT): https://github.com/Heang-Dev/KROMA.STUDIO

If you have 0.1.0, download this version once; after that updates come by themselves.


## 0.1.0 — 2026-11-27

First release for macOS (Apple silicon), Windows 10/11 and Linux.

- Download from 1,000+ sites, subtitles from the site or cloud speech-to-text
- Translate to Khmer (or Thai, Vietnamese, Lao, English, Indonesian, Malay)
- Characters with their own voices: 36 Khmer preset voices, voice cloning, instant voices
- Remove the original voices, blur burned-in subtitles, add logos and text
- Export Small / Standard / High, and post to YouTube, Facebook and TikTok in one click
- Free translation and speech to text: Gemini (free tier) or Google Translate, with Groq or OpenAI Whisper for speech to text
- Find who says each line, record your own voice to clone, and timing that never cuts a voice line short
- Paste a share message and Kroma pulls out the link and the title; download errors are explained in plain words
- A timeline that shows frames of the video and its waveform
- Light, dark or system theme, interface zoom (⌘ + / − / 0), resizable panels, and several windows at once

The installers aren't code-signed yet: see the README for opening them on each system.
