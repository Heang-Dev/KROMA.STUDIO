---
title: Translation
group: Making videos
section: 2
order: 4
---
Kroma translates the meaning the way people really talk, not word by word. It uses the right politeness for who's speaking to whom, common spellings for foreign words, and keeps each line short enough to read, and to say aloud in the time it's on screen.

Everything on this page happens in the **Translate** panel, and in **Settings → Translation**.

## Choose a translator

Open **Settings → Translation** (or press the gear at the top of the **Translate** panel) and pick a **Translator**:

| Translator | Cost | Quality | Notes for the translator |
|---|---|---|---|
| **Gemini** (default) | Free tier · good Khmer | Good | Followed |
| **Google Translate** | Free · no key · basic | Literal | Not used |
| **Claude** | Paid · best Khmer | The most natural, best with names and tone | Followed |

- **Gemini**: get a free key from Google AI Studio, no card needed. Under **Model** you can pick another Gemini model. Flash models are fast and free; Pro is better but has a smaller free limit.
- **Google Translate**: works straight away. It doesn't read your notes or the earlier lines, so names and politeness may be off.
- **Claude**: paid by use with an Anthropic key. **Model** offers **Opus 5.5 · best Khmer** (default), **Sonnet 5.5 · cheaper** and **Haiku 5.5 · cheapest**.

Adding keys is covered in [Add your keys](configuration).

## Translate the video

In **Translate**:

1. Choose **Translate to**.
2. Press **Make Khmer subtitles** (the button follows your language, like **Make Thai subtitles**).

Kroma gets every original line first (see [Subtitles](subtitles)), then translates them. It sends the lines in batches of 60, each with a few earlier lines so the translator understands the scene. You'll see `Translating with Gemini · 2/6 batches`. When it's done: **Translated 312 lines to Khmer.**

**The Khmer lines appear as they're translated.** Each batch goes into the timeline and the **Subtitles** list as soon as it's in, so you can start reading (and fixing) while the rest is translated. Editing meanwhile is safe: dragging a line or trimming a clip doesn't drop the lines that arrive. The whole translation is still one **Undo**. If you cancel, the lines already translated stay; **Translate missing** (or **Only missing**) does the rest.

**Once the video has subtitles, the main button becomes Redo Khmer subtitles…** (in a plain outline), so you don't redo them by accident. It does the same as before: gets the lines again and translates them all, and Kroma asks first (*Get the subtitles again?*), because that replaces any lines you fixed by hand. **Undo** brings them back.

### Do everything

Under the main button, **Do everything: subtitles → Khmer → voices** (the button follows your language) does the whole job in one click, from wherever the video is:

1. **The subtitles**, when the video has none (the site's own subtitles when it has them, otherwise speech-to-text).
2. **The translation** of every line that doesn't have one yet.
3. **The voice-over**: it turns the voice-over on, [finds the characters](characters-and-voices#finding-the-characters-first) first when there are none, and voices every line that needs it.

It skips what's already done and stops at the first step that fails, so pressing it again carries on from there. When it's done, a notification says **Everything's ready** (*Subtitles, translation and voices are done. Have a look, then export.*), with an **Export** button. Exporting stays yours, after a look.

### Step by step

The **Step by step** section lets you redo just one part. Its bar shows how many lines are done, like **Translated 298 / 312**.

| Button | What it does |
|---|---|
| **Translate all** | Translates every line again. Your hand fixes are replaced, so Kroma asks first (Undo brings them back). |
| **Only missing** | Translates only the lines that are still empty. |

### Re-translating some lines

- **One line**: point at it in the **Subtitles** list and press **Re-translate this line** at its top right. See [Quick actions on each line](subtitles#quick-actions-on-each-line).
- **Lines mixed with another script**: press **Fix all** at the top of the **Subtitles** list, or **Re-translate 3 mixed lines** in the timeline's **⋯** menu.
- **A few chosen lines**: clear their translation in the **Subtitles** list (select the text and delete it), then press **Only missing**.

The other lines keep your changes. Kroma says, for example, **Translated 3 lines again**.

## Languages

**Translate to** offers seven languages:

| Language | Shown as |
|---|---|
| Khmer (default) | Khmer · ខ្មែរ |
| Thai | Thai · ไทย |
| Vietnamese | Vietnamese · Tiếng Việt |
| Lao | Lao · ລາວ |
| English | English |
| Indonesian | Indonesian · Bahasa Indonesia |
| Malay | Malay · Bahasa Melayu |

When you switch language:

- Lines you already translated stay as they are until you translate again.
- The **Khmer** step in the status bar takes the new language's name.
- Instant voices switch to the new language's voice of the same gender. The designed and cloned voices are made for Khmer. See [Characters & voices](characters-and-voices).
- The social posts are written in that language. See [Posting](posting).

## Notes for the translator

The **Notes for the translator** box is the best way to get names and tone right. Write the show's title, the names, who's who and how they speak. For example:

`Palace drama. 李明 is the hero, write it លី មីង. The emperor speaks formally.`

Gemini and Claude read the notes with every batch, and keep names and politeness the same across the whole video. Google Translate ignores them. The notes are saved with the project.

For names that must be the same in **every episode** of a series, use the [series glossary](#series-glossary) too.

## Series glossary

A series has the same characters in every episode, and their names should be spelled the same way every time. The **Series glossary**, in **Translate** under **Notes for the translator**, keeps one spelling for each name and term, and every episode in the same folder uses it.

Each row is the name as written in the original (like 林风) and the way it must be written in the translation (like លីនហ្វេង).

### How it fills in

- **After a series' first translation**, Kroma reads the original and translated lines and adds the characters, places and titles it finds, with the spelling the translation used. You get a notification like *Added 12 names to the series glossary*.
- **Find names** (at the top of the section) does the same for the open episode at any time. Names already in the glossary keep their spelling; only new ones are added.
- **By hand**: type the original and its translation in the empty row at the bottom and press **+**.

Finding names needs a Gemini or Claude key. Fix any spelling by clicking it and typing; it saves when you click away. The bin on a row removes it.

### How it's used

| Translator | What happens |
|---|---|
| **Gemini**, **Claude** | Each batch of lines is sent with the glossary's names that appear in it, and the translator is told to always write them exactly like that. |
| **Google Translate** | It can't follow instructions, so Kroma swaps the names in before translating. |

The glossary is kept next to the projects, in a file called `kroma-glossary.json` in the project's folder. Every project in that folder shares it, so it works best with the [Download Center](downloading#the-download-center), which puts each series' episodes in their own folder. It holds up to 300 names.

The project must be saved to a file first. An unsaved project says *Save the project first*.

## Recap narration

A recap (សម្រាយរឿង) retells a video in a narrator's voice, like the movie-recap channels: instead of translating what the characters say, one narrator tells the story over the picture. **Recap narration**, in **Translate** under the series glossary, writes that narration for you, in the project's language.

1. Put the video on the timeline. If it has subtitles, get them first (see [Subtitles](subtitles)): the AI reads them to know what's said.
2. Press **Write a recap…**.
3. Choose the options (below) and press **Write the recap**.

Kroma looks at the video, a picture every few seconds, and reads its subtitles, then writes the narrator's lines in your language, each timed to the moment it talks about. You'll see `Looking at the video` and `Writing the narration`. When it's done: **Recap ready · 86 Khmer lines**, with a **Make the voice-over** button on the notice.

### The options

| Option | Choices | What it does |
|---|---|---|
| **Tone** | **Dramatic recap** (default), **Calm storyteller**, **Suspense**, **Funny** | How the narrator tells it: big emotions and cliffhangers, warm and clear, mysterious, or playful jokes about what happens. Each tone shows a sample line of Khmer narration under it, so you can hear the difference before choosing. |
| **Narration** | **Nonstop** (default), **Between the dialogue** | **Nonstop**: the narrator tells the whole story from start to end, over the original dialogue. **Between the dialogue**: the narrator only speaks where nobody talks in the video, and the dialogue plays as it is. |
| **Look at the video every** | **5 s**, **10 s** (default), **15 s**, **20 s**, **30 s** | How often Kroma takes a picture of the video. Below it you see how many pictures and subtitle lines go to the AI. More pictures follow the action better but take longer. |
| **Narrator voice** | Any voice | Who reads the narration. For Khmer it starts on the designed voice **Narrator (deep male)**; for other languages, on the language's male instant voice. |
| **Remove the original voices** | On or off | Keeps the music and sound effects under the narrator. On for **Nonstop**, off for **Between the dialogue**. |
| **Original sound** | 0% to 100% | Shown when **Remove the original voices** is off: the volume of the original sound under the narrator. 15% for **Nonstop**, 60% for **Between the dialogue**. |

Choosing **Nonstop** or **Between the dialogue** sets the last two to suit it; you can change them after.

### What it changes

- **The subtitles.** The narration takes the place of the subtitle lines, one line per sentence the narrator says. If the project has lines, Kroma asks first: *Replace the subtitles with the recap?* **Undo** (`⌘Z` / `Ctrl+Z`) brings them back.
- **The voice-over.** It's turned on, with the **Narrator voice** for every line, and the original sound set as you chose. Press **Make the voice-over** on the notice (or **Make voice-over** in **Voice**) to hear it. See [Characters & voices](characters-and-voices).

The narrator spells names the way the [series glossary](#series-glossary) and the [notes for the translator](#notes-for-the-translator) do. A line too long to say in its time is shortened before you get it (`Shortening 3 lines that are too long to say in their time`).

### Long videos

Kroma does the video in parts of about 4 minutes, so a long episode is several requests (`Writing the narration · part 2/5`). Each part continues the story from the narration just before it. If a part fails, the rest is still put in place and the notice says, for example, **Recap written, 2 parts missing**; to fill them, undo and write the recap again.

Writing a recap needs **Gemini** or **Claude**: Google Translate can't look at video. It uses Claude when that's your translator, otherwise Gemini. Without a key you'll see *Writing a recap needs Gemini or Claude: add a key in Settings → Translation.* See [Add your keys](configuration).

## How Kroma writes Khmer

Kroma gives the translator a few Khmer rules of its own:

- **Politeness**: pronouns that fit who's speaking to whom, like បង/អូន, លោក, or ព្រះករុណា for royalty in historical dramas.
- **Foreign names**: written in Khmer script, by sound.
- **Loanwords**: well-known foreign words are spelled the way Cambodians usually write them, never a new spelling. For example: hamburger ហាំប៊ឺហ្គឺ, pizza ភីហ្សា, salad សាឡាត់, coffee កាហ្វេ, chocolate សូកូឡា, calorie កាឡូរី, vitamin វីតាមីន.
- **Only Khmer script**: everything is written in Khmer letters, names included. Brand names may stay in English letters, but never Thai, Lao, Chinese or other scripts.
- **Length**: each line is written to be said in about the time it's on screen (roughly 5 Khmer syllables a second), because it may be read aloud as a voice-over.

Thai and Vietnamese get similar rules for polite words and pronouns.

## The wrong-script check

Translators sometimes slip in a word from another language, like a Thai word inside Khmer, or leave a Chinese word untranslated. Kroma checks every translated line. Latin letters (names, brands), numbers and punctuation are always fine; letters from any other script are not.

Lines that fail are fixed automatically:

1. **One more try**, with a note telling the translator to use only that language's script. You'll see `Fixing 3 lines that mixed in another script`.
2. **Google Translate fixes what's left** (`Fixing 2 lines with Google Translate`). A name left in Chinese is replaced by its translation, and the rest of the line keeps the translator's wording. A line with letters of another script in it (Thai inside Khmer) is translated again whole.
3. A line that's **still** mixed keeps its answer and is marked: an orange dot on the timeline, a **Mixed script** chip in the **Subtitles** list, and it counts in **to fix**. A notification says, for example, **2 lines are mixed with another script**, with **Re-translate them**. Fix them with **Fix** / **Fix all** in the list (see [Lines mixed with another script](subtitles#lines-mixed-with-another-script)), or by typing.

This check runs for Gemini and Claude, for **Re-translate this line** too, and also for the lines Google Translate did when Gemini was busy (see below). It's skipped when Google Translate is your translator.

## Find and replace

When the translator spells a name or word wrong all through the video, fix it once:

1. Press **Find and replace** at the top of the **Subtitles** list. (If you typed in **Find in subtitles**, that word is filled in for you.)
2. Under **Find**, type or paste the wrong word. Kroma shows how many lines have it, like **In 14 lines**.
3. Under **Replace with**, type the right word.
4. Press **Replace in 14 lines**.

It only changes the translations, not the original lines, and it matches the exact text you typed. The whole change is one step, so **Undo** brings everything back.

**Remember for future translations** is ticked by default. It adds a line to your notes, like `Write "លី មីង", never "លីមីង".` That way, the next time you translate, Gemini or Claude spells it right from the start.

## When Gemini is busy

Gemini's free tier allows only a few requests a minute, and a set amount a day. Kroma handles this for you:

1. When Gemini says "too many requests", Kroma waits a little and tries again (**Gemini is busy, retrying in 20 s…**).
2. If it stays busy, or the free daily limit is used up, Kroma tries the lighter **Flash-Lite** model.
3. Any lines still left are translated with Google Translate (**Gemini is busy: translating 40 lines with Google Translate**).

At the end you'll see how many lines used Google Translate: *"Gemini was busy, so 40 lines used Google Translate. Press "Translate all" later for Gemini's better wording."* The free daily limit resets the next day.

If some lines couldn't be translated at all, Kroma says **Translated 280 of 312 lines**, with a **Translate missing** button on the notice. It does the same as **Only missing**.

## Common messages

| Message | What to do |
|---|---|
| *Add your free Gemini key in Settings → Translation, or choose Google Translate there.* | Add a key, or switch translator. |
| *The Gemini API key was refused.* | Check the key in **Settings → Translation**. |
| *Gemini's free daily limit is used up (it resets tomorrow).* | Switch to Google Translate, or wait until tomorrow. |
| *Claude is rate limiting this key.* | Lower **Parallel requests** in **Settings → Translation**, or wait a little. |
| *Google Translate is busy (too many requests).* | Try again in a few minutes, or use Gemini. |

More in [Troubleshooting](troubleshooting).
