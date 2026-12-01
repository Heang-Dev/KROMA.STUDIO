---
title: Voice library
group: Voices
section: 3
order: 2
---
The voice library is where you listen to every voice Kroma has, side by side, and pick one for your project. Open it with **Voices** in the left menu (below the editor's tools), or with **Browse all voices →** in the **Voice** panel.

You can also hear any voice without leaving the editor: every voice in the **Voice** panel's picker has its own ▶. See [Hear a voice before you choose it](characters-and-voices#hear-a-voice-before-you-choose-it).

At the top right are the voice engine's status and a button:

- **Clone voice** makes a new voice from a short recording. See [Voice cloning](voice-cloning). It's greyed out until the [voice engine](voice-engine) is on.

The page has three sections: **Your voices**, **Preset voices** and **Instant voices**. Under the header:

- **All**, **Yours**, **Presets** and **Instant** show one section at a time, with how many voices each has.
- **Find a voice** filters the cards as you type.

When the voice engine is off, a note says that your voices and the presets need it (instant voices work without it), with a button to install or start it. The preset cards without a sample then just say **no sample yet**, with no button, until the engine is on.

## Voice cards

Every voice is a small card, several to a row on a wide window. A card shows:

- the voice's name,
- a short line under it: the sample's length (for example "12.4 s"), "cloned", "instant · Khmer" or **no sample yet**,
- a green **Ready** badge when the voice has a sample you can play,
- a waveform player (see below),
- the text the sample says, or a description of the voice, in two lines (point at it to read all of it).

The **⋯** button on a card opens a menu:

- **Use in this project** makes this the project's voice (the default voice in the **Voice** panel) and turns the voice-over on. A message confirms it, for example: "Narrator (deep male)" is the voice for this project.
- **Delete** (for your voices) or **Delete the sample** (for preset voices). Deleting a cloned voice asks you to confirm first. If the open project or its characters used it, they switch to an instant voice.

To give a voice to one character instead, use the voice menu next to that character in the **Voice** panel. See [Characters & voices](characters-and-voices).

## The waveform player

Each card has a small player:

- Press the round ▶ button to play. Press it again to pause.
- The bars show the shape of the sound. They fill in as it plays.
- Click anywhere on the bars to jump to that point.
- The times under the bars show where you are and how long the sample is.

Only one sample plays at a time. Starting one stops any other.

## Your voices

Voices you cloned. The section reminds you: "Only use voices you have permission to use."

Each card shows the length of the recording and the words it says. If you have none yet, it says "No cloned voices yet."

Cloned voices need the [voice engine](voice-engine) to speak.

## Preset voices

A voice for every kind of character. Each is a saved sample, so it sounds the same in every video. Kroma makes the samples itself: press **Make a sample (once)** when the voice engine is on. There are 36 designed Khmer voices, sorted into seven groups.

At the top of the section, a chip for each group, with how many voices it has (**Narration 6**, **Palace & royalty 10**…), jumps straight to that group.

| Group | Voices |
|---|---|
| **Narration** (6) | Narrator (deep male), Narrator (clear female), News anchor (male), News anchor (female), Storyteller (warm grandfather), Storyteller (kind grandmother) |
| **Palace & royalty** (10) | King (majestic), Emperor (cold), Queen (elegant), Empress dowager (stern), Prince (young noble), Princess (gentle), Concubine (scheming), Minister (old official), Eunuch (palace servant), Maid (timid servant) |
| **Heroes & fighters** (5) | Young man (hero), Young woman (heroine), General (bold warrior), Swordswoman (fierce), Assassin (cold killer) |
| **Modern drama** (4) | CEO (cold boss), Secretary (office woman), Rich young master (arrogant), Shopkeeper (cheerful) |
| **Family & elders** (4) | Father (strict), Mother (caring), Old man (village elder), Old monk (wise) |
| **Children & teens** (4) | Young boy, Young girl, Teenage boy (cheeky), Teenage girl (cheerful) |
| **Villains & mood** (3) | Villain (dark, slow), Villainess (cruel), Ghost story (whisper) |

When the voice engine is connected, Kroma shows the engine's own list. If the engine offers voices that aren't in these groups, they appear under **More**.

### Making a sample

A preset voice is designed from a written description, for example "A middle-aged man with a deep, clear, confident male narrator voice". The first time, the engine makes a sample of about 10 seconds from that description. That sample is then saved on your computer and used every time, so the voice **sounds the same in every video**.

On a card with **no sample yet**, press **Make a sample (once)**. It takes about a minute. The button says **Making the sample…** while it works. Kroma checks that the result has the right pitch for the character (a man sounds like a man, a child like a child), and tries again if not.

If the engine isn't on, the card has no button: it says **no sample yet**, and the note at the top of the page tells you how to start the engine.

You don't have to make samples by hand. If you use a preset voice in a voice-over before it has a sample, Kroma makes the sample first ("Preparing the voice … (once)").

**Delete the sample** removes the saved sample. The next time you use the voice, a new one is made, and it may sound a little different.

## Instant voices

Microsoft's free voices. They're ready in seconds and need no key and no engine, only an internet connection. For Khmer they're good for drafts. For the other languages they're the voice-over.

There are two voices, one female and one male, for each language:

| Language | Voices |
|---|---|
| Khmer · ខ្មែរ | Sreymom (female), Piseth (male) |
| Thai · ไทย | Premwadee (female), Niwat (male) |
| Vietnamese · Tiếng Việt | Hoài My (female), Nam Minh (male) |
| Lao · ລາວ | Keomany (female), Chanthavong (male) |
| English | Ava (female), Andrew (male) |
| Indonesian · Bahasa Indonesia | Gadis (female), Ardi (male) |
| Malay · Bahasa Melayu | Yasmin (female), Osman (male) |

The first time you press ▶ on an instant voice, Kroma asks Microsoft for a short sample, so it takes a moment. After that it plays straight away.

## Instant, designed or cloned?

| | Instant | Designed (preset) | Cloned |
|---|---|---|---|
| Needs | Internet only | The [voice engine](voice-engine) | The [voice engine](voice-engine) and a recording |
| Speed | Seconds | Slower | Slower |
| Languages | 7 | Made for Khmer | Made for Khmer |
| Speed slider | Yes | No | No |
| Best for | Drafts, other languages | Dramas with many characters | Your own voice |

## Where voices are kept

Your cloned voices and saved samples are kept in the `voices` folder of your [Kroma Studio library](projects-and-files#the-kroma-studio-library-folder) (in your Movies folder, or Videos on Windows, unless you keep it in a cloud). The voice engine doesn't keep them. Kroma sends the recording along with each job.
