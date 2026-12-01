---
title: Characters & voices
group: Voices
section: 3
order: 1
---
A voice-over reads your translated subtitles aloud, each line at its own time in the video. In a drama, every character can speak with a different voice: the mother gets a warm voice, the villain a dark one, the narrator a deep one.

Everything on this page happens in the **Voice** panel (left menu). The panel has four parts, top to bottom:

1. **The voice-over**, called **Khmer voice-over** (or your language's name), or **Default voice** once you have characters. Its switch, in the heading, turns the voice-over on and off.
2. **Characters**: one short line until you use it.
3. **Mix**: what you hear under the voice-over. It only shows while the voice-over is on.
4. **Fine-tune: timing and emotion**: folded away until you open it.

You need translated subtitles first. If there are none, the panel says **Make the Khmer subtitles first.**

## The voice-over

### Turn it on and off

The switch at the right of the heading turns the voice-over on and off, in the preview and in the export. Point at it to read its state: *The voice-over is on (preview and export)* or *The voice-over is off*. Making a voice-over turns it on by itself.

### Choose the voice

The **Voice** picker holds every voice in one list. Click it to open it with a search box: type "king", "girl" or "narrator" to find a voice. The current voice has a ✓, and each voice has a line about how it sounds. The voices are in groups, in this order:

| Group | What's in it |
|---|---|
| **Your voices** | Voices you cloned (each says *Your cloned voice*). Shown only when you have some. See [Voice cloning](voice-cloning). |
| Preset groups (Narration, Palace & royalty, Heroes & fighters…) | The 36 designed Khmer voices. They need the [voice engine](voice-engine). |
| **Instant · Khmer** (or your language) | Microsoft's free voices (*Instant · ready in seconds*). They need no setup. |

The three kinds compare like this:

| Kind | What it is | Good for |
|---|---|---|
| **Instant** | Microsoft's free voices, ready in seconds | Drafts, checking timing, and every language other than Khmer |
| **Designed** | The 36 Khmer preset voices from the voice engine | Natural, expressive Khmer |
| **Cloned** | Your own voices, made from a short recording | Your own voice, or one you have permission to use |

Designed and cloned voices are slower than instant ones, so make the final voice-over once your subtitles are final.

If your video's language isn't Khmer and you pick a designed or cloned voice, the panel warns that these voices are made for Khmer and may read your language with a Khmer accent. Use an instant voice for those languages.

### Hear a voice before you choose it

Every voice in the picker has a ▶ button at its right. Press it to hear a sample without choosing the voice; press it again (■) to stop. Only one sample plays at a time. The ▶ next to the picker plays the voice you have now.

A designed voice that has no sample yet shows a wand button instead: **Make a sample to hear (once, about a minute)**. When it's done, a notification says the sample is ready (*Press ▶ to hear it.*). While the voice engine is off, the button says **Start the voice engine to make samples** and is greyed out. See [Making a sample](voice-library#making-a-sample).

Under the picker:

- **Browse all voices →** opens the [Voice library](voice-library) page, to listen to every voice side by side.
- **Clone a voice** opens the window that makes a voice from a short recording. See [Voice cloning](voice-cloning). It's greyed out while the voice engine is off. A new cloned voice becomes the project's voice.

### Speed

With an instant voice you get a **Speed** slider, from -30% to +50% in steps of 5. The default is +10%. It changes how fast the instant voices read. Designed and cloned voices don't use this slider.

### When the voice engine is off

With a designed or cloned voice chosen and the engine not running, a red note explains why and offers a button:

- "These voices need the voice engine. Install it once in Settings (about 2 GB)." with **Install the engine**,
- "The voice engine is off." with **Start engine**, or
- "Kroma can't reach your Colab voice engine. …" with **Set up the engine**,

each with **Try again**. **Make voice-over** is greyed out until the engine is on. See [The voice engine](voice-engine).

## Characters

A character is a person who speaks in the video. Each character has a name, a colour and a voice. Lines that belong to a character are spoken in that character's voice. Lines with no character are spoken by the **Default voice**.

Characters are optional (*Optional: a different voice for each person who speaks.*). A vlog or an explainer with one speaker works fine with only the default voice. Until you add characters, this part is just one line and two buttons. You don't have to find them first yourself: with no characters yet, **Make voice-over** finds them before it starts (see [Finding the characters first](#finding-the-characters-first)).

### Find characters automatically

Press **Find characters**. Kroma works out who speaks and:

- names each character the way the video does, like a name or a role ("Mother", "Boss", "Narrator"),
- writes a short description, like "old man, the grandfather",
- decides who says each line,
- gives each character a voice.

The voices are chosen by Kroma, not by the AI: from each character's description it reads the gender and the age (child, young, adult or old) and picks, by a fixed rule, a voice of the same gender and the nearest age (never a child's voice for an adult, or the other way round), a narrator's voice for a narrator, and one no other character has when there's one left. So **the same character always gets the same voice**, however many times you find them.

#### Listening or reading

How it finds them depends on your keys:

| You have | What Kroma does |
|---|---|
| A Gemini key, and the video on the timeline | **It listens to the voices.** Gemini hears the video's sound together with its lines, and tells speakers apart by their voices (a man or a woman, a child or an adult, the same voice coming back), not only by the words. This is much more accurate. |
| Only a Claude key, or no video on the timeline | **It reads the words**, as before: it guesses from the dialogue alone (about 20 seconds). A good guess, not a sure answer. |
| No AI key at all | **It tells a man's voice from a woman's by pitch.** See [Without an AI key: a man and a woman](#without-an-ai-key-a-man-and-a-woman). |

When it listens, Kroma sends the sound in pieces of about two minutes, each with the lines that start in it. You'll see `Listening to the voices · part 2/5`. The characters found in one piece are passed on to the next, so **one voice keeps one name all through the video**. It takes longer than reading the words: about one request per two minutes of video.

Some things to know:

- It works from the original lines (for example the Chinese), or from the translation when there's no original. Check the result and fix any line that's wrong.
- **It gives the same answer every time.** The same subtitles give the same characters, so pressing it again doesn't reshuffle them.
- Names are matched whatever their capitals or spaces: "Old Man", "old  man" and "OLD MAN" are one character.
- To find characters by name, it needs an AI key: your free Gemini key, or a Claude key (see [Add your keys](configuration)). Add the Gemini key to have it listen. Without any key it still works, by pitch (see below).
- It picks from the same kind of voice you already use. If your default voice is a designed voice (and the video is in Khmer), it picks designed voices. Otherwise it picks instant voices. It never picks a cloned voice.
- If it can't tell who says a line, it gives the line to whoever spoke just before.
- When it reads the words, long videos are read in parts of 250 lines. Names found in earlier parts are reused, so the same person keeps the same name.

When it's done, a message says how many characters it found. The button now says **Find again**. Pressing it again:

- **keeps your characters**: it reuses the names you already have instead of renaming everyone, and characters keep the voice you chose for them;
- **keeps the lines you set by hand**: a line whose speaker you picked yourself (see [Change who says a line](#change-who-says-a-line)) stays as you set it, and Kroma uses it to learn how that character speaks.

#### Without an AI key: a man and a woman

With no Gemini or Claude key, **Find characters** still works, without any AI and without sending anything online. It measures how high the voice is in each line (its pitch) and splits the lines into two characters, **Man** and **Woman**, each with a man's or a woman's voice. The split is worked out for each video: when the voices fall into a low and a high group, it divides between them. A line it can't tell goes to whoever spoke just before.

You'll see **Found a man's and a woman's voice** (*Told apart by how high the voices are. A free Gemini key finds each character by name.*). It doesn't give names, but it makes a dub with two voices. Rename them, add characters, or change who says a line as usual. If it can't tell the voices apart, you'll see **Couldn't tell the voices apart**, with a hint to add a free Gemini key.

### The same voices in every episode

Every project in the same folder is an episode of one series (the Download Center makes a folder per series). The series' cast is kept in that folder, in a file called `characters.json`, next to the episodes and the [series glossary](translation#series-glossary). So:

- **Every episode starts from the series' cast.** When you find characters in episode 5, the characters from earlier episodes are known by name, and they keep the voices they had.
- **Changing a character's voice updates the series.** The next episodes give that character the new voice.
- A character this video already has wins over the series' one with the same name (you may have changed its voice here).
- New characters are added to the series' cast; the others stay.

It works for projects saved as a `.kroma` file. An unsaved project has no folder, so it has no series cast.

### Add a character by hand

Press **Add manually**. A new character called "Character 1" (then "Character 2", and so on) appears, using your default voice.

- **Rename** it: click the name, type, and press Enter.
- If you rename a character to a name that already exists, the two are merged into one.
- A character with no lines shows a yellow note: "No lines yet". Give it lines from the subtitles (see below).

### Remove a character

Press the bin icon next to the character. Their lines go back to the default voice.

### Choose a voice for each character

Under each character there's the same voice picker as the default voice, with ▶ on every voice to hear it first, and a ▶ next to it for the character's current voice. To hear every voice side by side, open the [Voice library](voice-library).

Each character row also shows how many lines that character has.

### Change who says a line

Once you have characters, every line in the **Subtitles** list shows a small coloured name. Click it to open a menu:

- pick a character,
- pick **Default voice**, or
- pick **New character…** to make a new character and give it this line at once.

A speaker you pick this way is kept when you press **Find again**.

If some lines have no character, the panel says, for example, "12 lines have no character: the default voice speaks them."

## Make the voice-over

Press **Make voice-over**. Kroma speaks every translated line. When you have characters, it works through one voice at a time, so the progress shows, for example, "Voice-over 2/3: Mother".

Under the button, **Lines voiced** shows how many lines have a voice, for example "48 / 52", with **Hear the first line** to play the first voiced line.

When it's done, the voice-over's switch is on and you hear the voice-over in the preview.

You can keep editing while it works: deleting a line during **Make voice-over** doesn't stop it.

### Finding the characters first

While the video has no characters, a checkbox shows under the button: **Find the characters first** (*Each character gets their own voice. Off: one voice reads every line.*). It's on by default. With it on, **Make voice-over** first [finds the characters](#find-characters-automatically), the same as **Find characters** (listening with a Gemini key, reading the words with a Claude key, and a man's and a woman's voice by pitch with no key), so each one gets their own voice. Then it voices every line.

It doesn't look for characters:

- when the video already has characters (yours are never redone; the checkbox isn't shown then),
- when you turned **Find the characters first** off: one voice reads every line,
- in [Batch](batch), which has its own **Find characters** step,
- when only some lines are voiced again, as after [Fix long lines](#fix-long-lines).

If finding the characters fails, the voice-over still goes ahead, with one voice.

### Only changed lines are redone

Kroma remembers each recording. So:

- editing a subtitle re-voices only that line,
- changing a character's voice re-voices only that character's lines,
- changing the speed re-voices only lines read by instant voices,
- changing a line's [emotion](#emotion-for-each-line) re-voices only that line.

When some lines are new, the button says **Voice the 4 new lines** (or however many). Press it to fill only those.

If a few lines fail (for example the internet drops), you'll see "Voiced 40 lines; 3 not done. Press again to finish them." Press the button again.

### How the timing fits

A translated line is often longer than the original. Kroma never cuts a line short. Instead:

1. Each line starts when its subtitle starts.
2. If a line is too long for its gap, it's sped up, up to 1.6× its normal speed.
3. If it's still too long, it runs into the next line's time, and the next line starts a little later. The delay is caught up in the next pause.
4. If a line would end more than 1.2 seconds after the next subtitle starts, it's sped up harder, up to 2×, to stay with the picture.

The preview and the exported video use exactly the same timing.

Each voiced line shows how much it was sped up: see [Timing and emotion](#timing-and-emotion).

## Mix

The **Mix** section decides what you hear under the voice-over. It shows only while the voice-over is on.

| Setting | What it does |
|---|---|
| **Subtitles follow the voice** | Each subtitle shows while its voice-over line plays, and hides when it stops. On by default. |
| **Remove the original voices** | Takes out the original speech and keeps the music and sound effects. On by default. |
| **Quality** | **Fast** (the default) removes speech well. **Best** is the cleanest, but slower than the video's length without a strong graphics card. |
| **Music & effects** | The volume of what's left after the voices are removed. Default 100%. |
| **Original sound** | Shown when voice removal is off: the volume of the original sound under the voice-over. Default 15%. |

### Subtitles follow the voice

A voice-over line doesn't always play at exactly its subtitle's times: it can start a little later, be sped up, or end before the subtitle does. With **Subtitles follow the voice** on (*Each subtitle shows while its voice-over line plays, and hides when it stops, so nothing stays on screen while nobody speaks.*), each voiced line shows from when its voice starts to when it stops, in the preview and in the export.

- Lines with no voice-over yet keep their own times.
- The timeline still shows each line at its own times, so you can edit them as before. The **Voice** track shows when each voice really plays.
- Turn it off to show every line at its own times, whatever the voice does. It only matters while the voice-over is on.

### Removing the original voices

When you make a voice-over, Kroma removes the original voices **automatically** right after, so you don't hear the original speech under the new voice. Music and sound effects stay.

- It runs on your computer, not online. It takes about 40 seconds per 5 minutes of video on a recent Mac or PC (with **Fast**).
- The first time, it downloads the tool and the voice-removal model. This takes longer, once.
- It needs a free tool called **uv**. See [Installation](installation). Without it you'll see "Removing voices needs uv" and how to install it (on a Mac, `brew install uv`).
- It runs once per video. After that the result is saved, so it's instant.
- Changing **Quality** runs it again with the new quality.
- If you made a voice-over before this was automatic, it runs when you [export](export).

If it fails, you'll see "The original voices are still in". The original sound then plays quietly under the voice-over. Try again by turning **Remove the original voices** off and on in **Mix**.

To keep the original sound (for example, a narrator over a music video), turn **Remove the original voices** off and set the **Original sound** volume.

## Timing and emotion

**Fine-tune: timing and emotion**, at the bottom of the panel, shows which lines run too fast and lets you choose how each line is said. It appears once there are translated lines.

It's folded away until you click it (it stays open while it's working). Its heading says at a glance whether something needs you: **3 lines too fast** (in amber), or **Every line fits its time**.

### How fast each line runs

In the **Subtitles** list, every voiced line that had to be sped up shows by how much, at the right of its row, for example **1.41×**:

| Colour | Speed-up | Means |
|---|---|---|
| Grey | Up to 1.25× | Fine. |
| Amber | Over 1.25× | It may sound rushed. |
| Red | 1.6× or more | The most Kroma speeds up a line (see [How the timing fits](#how-the-timing-fits)). |

Point at the figure to read what it means. Lines that play at normal speed show nothing.

In **Fine-tune**, **Lines that run fast** says how many lines need more than 1.25× (for example *3 lines need more than 1.25× speed-up.*), and **Fastest voiced line** shows the highest figure. Lines not voiced yet are counted too, estimated from their length; the text says how many of them are estimates. When nothing is too fast it says *Every line fits its time.*

### Fix long lines

**Fix 3 long lines** (or **Fix long lines**) rewrites only the lines that need more than 1.25×:

1. Kroma asks first: *Shorten 3 lines that run too fast?*
2. The AI rewrites each one shorter, in the same language, keeping the meaning (it reads the original line and your [notes for the translator](translation#notes-for-the-translator)). It aims for a line that plays at about 1.1×.
3. Only real improvements are kept: a rewrite that isn't shorter, or mixes in another script, is dropped and that line stays as it was.
4. Lines that had a voice are voiced again, so the new wording is heard straight away.

You'll see **Shortened 3 lines**. **Undo** (`⌘Z` / `Ctrl+Z`) brings the old text back. Fixing long lines needs a Gemini or Claude key.

### Emotion for each line

Each translated line in the **Subtitles** list has an emotion chip, next to its time (a small smiley until you choose one). Click it and pick how the line is said:

**Neutral** (the voice's own way, the default), **Happy**, **Sad**, **Angry**, **Scared**, **Surprised**, **Whisper**, **Shouting**, **Crying**, **Laughing**, **Calm** or **Excited**.

For anything else, type your own word in the box under them (**Other, e.g. sarcastic**) and press **Use**. It can be up to 40 characters.

Kroma's voice engine speaks the line that way. Changing a line's emotion makes only that line new, so **Voice the 1 new lines** re-voices just it.

**Hear it before you choose.** Not sure which one fits? In the menu, point at an emotion and press its ▶ (**Hear this line angry**, for example): the voice engine says the line that way and plays it. The menu reminds you: *Point at an emotion and press ▶ to hear this line said that way.* The recording is kept, so if you then choose that emotion, the line is voiced at once.

Only **Designed** and **Cloned** voices act emotions. Microsoft's instant voices read every line the same way: on a line spoken by an instant voice, the chip is faded and its emotion crossed out, and it tells you to choose a Designed or Cloned voice to hear it. Its menu has no ▶, and says *This line's voice is an instant voice: it ignores emotions. Designed and Cloned voices act them.* The emotion is kept, so it's used if you switch the voice later.

### Find emotions

**Find emotions** has the AI read the lines and suggest an emotion for each one. Lines that already have an emotion keep it, and lines that sound neutral are left as they are. You'll see, for example, **Gave 24 lines an emotion**; change any of them from the chip on the line. It needs a Gemini or Claude key, and **Undo** works.

## Next

- Hear all the voices: [Voice library](voice-library)
- Set up designed and cloned voices: [The voice engine](voice-engine)
- Make a voice from your own recording: [Voice cloning](voice-cloning)
