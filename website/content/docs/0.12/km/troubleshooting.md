---
title: ដោះស្រាយបញ្ហា
group: ឯកសារយោង
section: 5
order: 5
---
រកសារដែលអ្នកឃើញ ឬបញ្ហាដែលអ្នកជួប ហើយធ្វើតាមជំហាន។ សារក្នុងសញ្ញាសម្រង់ គឺដូចដែល Kroma បង្ហាញបេះបិទ (ជាភាសាអង់គ្លេស)។

ពេលការងារមួយបរាជ័យ Kroma បង្ហាញសារពណ៌ក្រហមនៅខាងក្រោមវីនដូ ដែលមានចំណងជើងដូចជា **Download failed** ឬ **Export failed** និងមូលហេតុនៅខាងក្រោម។ វាក៏ត្រូវបានរក្សាទុកក្នុង[កណ្តឹង](notifications)នៅរបារចំណងជើង ដើម្បីឱ្យអ្នកអានពេលក្រោយ ហើយជាញឹកញាប់មានប៊ូតុង **Retry**។ ផ្នែកខាងក្រោមត្រូវបានរៀបតាមការងារនោះ។

## ការដំឡើង និងការបើក

### macOS៖ «Kroma Studio is damaged» ឬបើកមិនឡើង

Kroma មិនទាន់មានហត្ថលេខាវិញ្ញាបនបត្ររបស់ Apple នៅឡើយទេ ដូច្នេះ macOS រារាំងវានៅលើកដំបូង។ ផ្លាស់វាទៅក្នុង **Applications** រួចដំណើរការពាក្យបញ្ជានេះម្តងក្នុង Terminal៖

```bash
xattr -cr "/Applications/Kroma Studio.app"
```

រួចបើកវាម្តងទៀត។ មើល [ការដំឡើង](installation)។

### Windows៖ «Windows protected your PC»

កម្មវិធីដំឡើងមិនទាន់មានហត្ថលេខាកូដនៅឡើយទេ។ ចុច **More info** រួចចុច **Run anyway**។

### Linux៖ AppImage មិនធ្វើអ្វីសោះ

ធ្វើឱ្យវាអាចដំណើរការបានជាមុនសិន៖

```bash
chmod +x Kroma-Studio-*.AppImage && ./Kroma-Studio-*.AppImage
```

ឬដំឡើងកញ្ចប់ `.deb` ជំនួសវិញ។

### ខ្ញុំបើក Kroma ប៉ុន្តែគ្មានវីនដូថ្មីលេចឡើង

Kroma ដំណើរការតែម្តងប៉ុណ្ណោះ។ ការបើកវាម្តងទៀត នាំវីនដូដែលកំពុងបើកមកខាងមុខ។ ដើម្បីធ្វើការលើគម្រោងទីពីរ សូមប្រើ **File → New Window** (⇧⌘N / Ctrl+Shift+N)។ មើល [គម្រោង និងឯកសារ](projects-and-files#kroma-តែមួយក្នុងពេលតែមួយ)។

លើ Mac Kroma នៅតែដំណើរការ បន្ទាប់ពីអ្នកបិទវីនដូចុងក្រោយរបស់វា។ ចុចរូបតំណាងក្នុង Dock ដើម្បីបើកវីនដូមកវិញ។

## បាត់ FFmpeg ឬ yt-dlp

របារពណ៌ក្រហមនៅខាងលើកម្មវិធីកែសម្រួលសរសេរថា **Missing ffmpeg, ffprobe, yt-dlp. Install with:** ហើយបង្ហាញពាក្យបញ្ជាសម្រាប់ប្រព័ន្ធរបស់អ្នក។ **Settings → About → Tools** បង្ហាញដូចគ្នា ម្តងមួយឧបករណ៍ៗ។

| ប្រព័ន្ធ | អ្វីដែលត្រូវធ្វើ |
|---|---|
| macOS | ដំឡើង [Homebrew](https://brew.sh) រួចដំណើរការ `brew install ffmpeg yt-dlp`។ |
| Windows | វាមកជាមួយ Kroma ស្រាប់។ បើវាបាត់ សូមដំឡើង Kroma ឡើងវិញ ឬដំណើរការ `winget install Gyan.FFmpeg` និង `winget install yt-dlp.yt-dlp`។ |
| Linux | វាមកជាមួយ Kroma ស្រាប់។ បើវាបាត់ សូមដំណើរការ `sudo apt install ffmpeg yt-dlp`។ |

បើក Kroma ឡើងវិញ បន្ទាប់ពីដំឡើង។ Kroma ស្វែងរកនៅកន្លែងដំឡើងធម្មតា (Homebrew, WinGet, Scoop, Chocolatey, `/usr/local/bin` និងកន្លែងផ្សេងទៀត) ដូច្នេះអ្នកមិនចាំបាច់ប្តូរការកំណត់ប្រព័ន្ធណាមួយទេ។

អ្នកក៏អាចឃើញ "ffmpeg is not installed. Install it with: …" (ឬដូចគ្នាសម្រាប់ yt-dlp) ពេលការងារមួយត្រូវការឧបករណ៍នោះ។

## ការទាញយកពីតំណ

| សារ | អ្វីដែលត្រូវធ្វើ |
|---|---|
| "Paste a link that starts with https:// (a share message with a link in it works too)." | ចម្លងតំណពេញ។ សារចែករំលែកពី Douyin ឬ Bilibili ក៏ប្រើបានដែរ ឱ្យតែវាមានតំណនៅក្នុង។ |
| "This link isn't a video page Kroma can download from. Open the video itself and copy its link, or check the site is supported." | អ្នកបានចម្លងតំណទៅឆានែល ការស្វែងរក ឬទំព័រដើម។ បើកវីដេអូ ហើយចម្លងតំណរបស់វាផ្ទាល់។ |
| "This video needs you to be signed in. Choose your browser in Settings → Downloads, sign in to the site there, then try again." | ជ្រើសកម្មវិធីរុករករបស់អ្នកក្នុង [Settings → Downloads](settings#downloads) ចូលគណនីគេហទំព័រនោះក្នុងកម្មវិធីរុករកនោះ ហើយសាកម្តងទៀត។ |
| "This video is protected (encrypted), so it can't be downloaded." | វីដេអូនេះប្រើ DRM។ Kroma មិនអាចទាញយកវាបានទេ។ |
| "The video isn't available any more (removed, or the link is wrong)." | ពិនិត្យតំណនោះក្នុងកម្មវិធីរុករករបស់អ្នក។ |
| "This video isn't available from your country." | គេហទំព័ររារាំងវានៅកន្លែងដែលអ្នកនៅ។ |
| "The connection failed. Check your internet and try again." | ពិនិត្យអ៊ីនធឺណិតរបស់អ្នក ហើយសាកម្តងទៀត។ |
| "The download finished but no video file was found." | សាកម្តងទៀត។ បើវានៅតែកើតឡើង សូមរាយការណ៍ (មើលខាងក្រោម)។ ចាប់ពី 0.5.6 ចំណងជើងវែង លែងបង្កបញ្ហានេះទៀតហើយ។ |

គន្លឹះបន្ថែម៖

- **ទទួលបានត្រឹម 720p ឬទាបជាងពី Bilibili?** Bilibili ផ្តល់ 1080p តែពេលអ្នកចូលគណនីប៉ុណ្ណោះ។ ជ្រើសកម្មវិធីរុករករបស់អ្នកក្នុង **Settings → Downloads**។
- **ការចូលគណនីពី Safari មិនដំណើរការ?** Safari ត្រូវការ Full Disk Access ផងដែរ៖ macOS **System Settings → Privacy & Security → Full Disk Access** បើក Kroma Studio។
- **គេហទំព័រដែលធ្លាប់ដំណើរការ ឈប់ដំណើរការ?** គេហទំព័រផ្លាស់ប្តូរញឹកញាប់។ លើ Windows និង Linux សូមធ្វើបច្ចុប្បន្នភាព Kroma៖ yt-dlp របស់វាត្រូវបានធ្វើបច្ចុប្បន្នភាពជាមួយ។ លើ Mac ដំណើរការ `brew upgrade yt-dlp`។
- បើទាញយកអក្សររត់របស់គេហទំព័រមិនបាន Kroma បង្ហាញ "Retrying without the site's subtitles…" ហើយទាញយកវីដេអូដដែល។ អ្នកអាចបង្កើតអក្សររត់ដោយការបំប្លែងសំឡេងទៅជាអក្សរជំនួសវិញ។

### Download Center

| អ្វីដែលអ្នកឃើញ | អ្វីដែលត្រូវធ្វើ |
|---|---|
| "No links found. Paste links that start with https://, one per line." | បិទភ្ជាប់តំណពេញ (ឬសារចែករំលែកដែលមានតំណ) មួយបន្ទាត់មួយតំណ។ |
| ជួររង់ចាំផ្អាក៖ "The site wants a break (too many downloads in a row)…" | Bilibili ឬ YouTube កំពុងបន្ថយល្បឿនអ្នក។ រង់ចាំ (Bilibili៖ ពីរបីនាទី YouTube៖ រហូតដល់មួយម៉ោង) ហើយចុច **Resume** ឬបើកការចូលគណនីពីកម្មវិធីរុករកក្នុង **Settings → Downloads**។ |
| **Already downloaded** | Kroma បានទាញយកវីដេអូនោះពីមុនរួចហើយ ដូច្នេះវាមិនទាញយកពីរដងទេ។ ដើម្បីយកវាម្តងទៀត ដកវាចេញពីបញ្ជីសិន (**Remove from the list (the files stay)**) រួចបន្ថែមវាម្តងទៀត។ |
| "No video files in that folder" | **Import a folder…** មើលតែក្នុងថតនោះផ្ទាល់ (មិនមែនថតខាងក្នុងវាទេ) រកឯកសារ mp4, mov, mkv, webm, m4v, avi និង flv។ |
| "No video in this file (sound only)." ឬ "Kroma can't read this file (damaged, or not a video)." | ឯកសារនោះមិនអាចក្លាយជាគម្រោងបានទេ។ ដោះធីកវាចេញ។ |
| "Douyin only lists a profile's videos for logged-in accounts, so Kroma can't list this one…" | profile Douyin មិនអាចរាយបានទេ។ បិទភ្ជាប់តំណចែករំលែករបស់វីដេអូនីមួយៗ (មួយបន្ទាត់មួយ) ឬប្រើទំព័រ TikTok, YouTube ឬ Bilibili របស់អ្នកបង្កើត។ មើល [profile Douyin](downloading#profile-douyin)។ |
| ចំណងជើងបង្ហាញ `�` | បានកែក្នុង 0.5.6៖ ចំណងជើងភាសាចិន និងខ្មែរ ចេញមកត្រឹមត្រូវ។ ទាញយកវីដេអូម្តងទៀត ដើម្បីបានចំណងជើងរបស់វា។ |
| **Free only** ក្បែរគេហទំព័រ | ភាគឥតគិតថ្លៃទាញយកបាន ភាគ VIP ត្រូវបានការពារ (DRM) ហើយមិនអាចទាញយកដោយកម្មវិធីប្រភេទនេះណាមួយបានទេ។ |

## key AI និងកម្រិតប្រើប្រាស់

### បាត់ key

| សារ | អ្វីដែលត្រូវធ្វើ |
|---|---|
| "Add your free Gemini key in Settings → Translation, or choose Google Translate there." | បន្ថែម key Gemini ឬប្តូរអ្នកបកប្រែទៅ Google Translate។ មើល [បន្ថែម key របស់អ្នក](configuration)។ |
| "Add your Anthropic API key in Settings to translate with Claude." | បន្ថែម key Claude ឬជ្រើសអ្នកបកប្រែផ្សេង។ |
| "Add your free Gemini key in Settings → Translation (speech to text uses it too), or choose Groq in Settings → Speech to Text." | ការបំប្លែងសំឡេងទៅជាអក្សរប្រើ Gemini ជាលំនាំដើម។ បន្ថែម key ជ្រើស Groq ឬដំឡើង uv៖ ជាមួយ uv Kroma បំប្លែងសំឡេងទៅជាអក្សរ[លើកុំព្យូទ័រនេះ](settings#on-this-computer) ពេលគ្មាន key។ |
| "Add your speech-to-text API key in Settings → Speech to Text (Groq is free to start)." | បន្ថែម key Groq ឬ OpenAI របស់អ្នក ឬដំឡើង uv ដើម្បីប្រើ **On this computer**។ |
| "Speech to text on this computer needs uv. Install it with: …" | ដំឡើង uv ដោយពាក្យបញ្ជាដែលបង្ហាញ (លើ Mac `brew install uv`)។ មើល [ការដំឡើង](installation#ជម្រើស-uv-សម្រាប់ដកសំឡេង-និងបំប្លែងសំឡេងទៅជាអក្សរ)។ |
| "Writing posts needs an AI: add a free Gemini key (or a Claude key) in Settings → Translation." | Google Translate មិនអាចសរសេរការបង្ហោះបានទេ។ បន្ថែម key Gemini ឬ Claude។ |
| "Couldn't tell the voices apart" | ពេលគ្មាន key AI Kroma បែងចែកតួអង្គតាមកម្ពស់សំឡេង ហើយលើកនេះវាមិនអាចបែងចែកបាន។ បន្ថែម Gemini key ឥតគិតថ្លៃ ដើម្បីរកតួអង្គដោយស្តាប់ ឬឱ្យឃ្លាទៅតួអង្គដោយដៃ។ |

### អាន key មិនបាន

*A key is saved, but this version of Kroma can't read it from the keychain.* key នៅតែរក្សាទុក តែ Kroma ច្បាប់នេះមិនត្រូវបានអនុញ្ញាតឱ្យអានវា (នៅលើ Mac រឿងនេះអាចកើតឡើងម្តង ពេល key ត្រូវបានផ្លាស់ទៅ keychain)។ បិទភ្ជាប់វាម្តងទៀត ឬបើក Kroma ម្តងទៀត ហើយជ្រើស **Always Allow** ពេល Mac សួរ។ បើ key បាត់ទាំងស្រុងក្រោយការធ្វើបច្ចុប្បន្នភាពពីកំណែមុន 0.1.11 សូមបិទភ្ជាប់វាម្តងទៀតក្នុង **Settings → Translation**, **Speech to Text** ឬ **Posting**។

### ការកំណត់របស់ខ្ញុំត្រូវបានកំណត់ឡើងវិញ

បើ `settings.json` របស់ Kroma បាត់ ឬខូច Kroma ចាប់ផ្តើមជាមួយការកំណត់លំនាំដើម។ នៅលើ Mac API key របស់អ្នកមានសុវត្ថិភាព៖ វាត្រូវបានអានពី keychain ដូច្នេះវានៅតែមាន (មុន 0.5.6 ឯកសារការកំណត់ដែលខូច អាចនាំឱ្យ key ត្រូវបានលុប)។ ឯកសារដែលខូចត្រូវបានរក្សាទុកជា `settings.broken.json` នៅក្នុងថតការកំណត់របស់ Kroma (មើល [គម្រោង និងឯកសារ](projects-and-files#ថតការកំណត់)) ដូច្នេះអ្នកអាចមើលថាមានអ្វីនៅក្នុងនោះ។ ជ្រើសការកំណត់របស់អ្នកម្តងទៀត។ នៅលើ Windows និង Linux សូមបិទភ្ជាប់ key របស់អ្នកម្តងទៀត។

### key ត្រូវបានបដិសេធ

| សារ | អ្វីដែលត្រូវធ្វើ |
|---|---|
| "The Gemini API key was refused. Check it in Settings → Translation." | ចម្លង key ម្តងទៀតពី Google AI Studio ហើយប្រើ **Replace**។ |
| "The Anthropic API key was refused. Check it in Settings." | ចម្លង key ម្តងទៀតពី Claude console។ |
| "The speech-to-text API key was refused. Check it in Settings." | ចម្លង key Groq ឬ OpenAI របស់អ្នកម្តងទៀត។ |
| "This Gemini key can't use that model. Pick another model in Settings → Translation." | ជ្រើសម៉ូដែល Flash។ |
| "That Gemini model isn't available. Pick another one in Settings → Translation." | ជ្រើសម៉ូដែលផ្សេងពីបញ្ជី។ |

### "Trying again in … s"

ការងារបានបរាជ័យដោយមូលហេតុបណ្តោះអាសន្ន (សេវារវល់ ការតភ្ជាប់ដាច់ ឬយូរពេក) ហើយ Kroma កំពុងសាកម្តងទៀតដោយខ្លួនឯង ឧទាហរណ៍ *… Trying again in 10 s (2/2)…*។ រង់ចាំ ឬចុច **Cancel**។ ចំនួនដងដែលវាសាក គឺ **Try again automatically** ក្នុង **Settings → Notifications**។ មើល [ព្យាយាមម្តងទៀតដោយស្វ័យប្រវត្តិ](notifications#ព្យាយាមម្តងទៀតដោយស្វ័យប្រវត្តិ)។

### Gemini រវល់ ឬអស់សំណើឥតគិតថ្លៃ

| សារ | អត្ថន័យ |
|---|---|
| "Gemini is busy, retrying in … s…" | ធម្មតាសម្រាប់កម្រិតឥតគិតថ្លៃ។ Kroma រង់ចាំ ហើយសាកម្តងទៀតដោយខ្លួនឯង។ |
| "Gemini's free daily limit is reached, using the lighter Flash-Lite model…" | Kroma បានប្តូរទៅម៉ូដែលស្រាលជាង ដើម្បីបន្តការងារ។ |
| "Gemini was busy, so … lines used Google Translate." | ការងាររួចរាល់ ប៉ុន្តែបន្ទាត់ខ្លះប្រើ Google Translate។ ពេលក្រោយ ចុច **Translate all** ដើម្បីបានពាក្យពេចន៍ល្អជាងរបស់ Gemini។ |
| "Gemini's free limit is used up for now. Wait a minute, lower 'Parallel requests', or switch to Google Translate." | រង់ចាំ ឬកំណត់ **Parallel requests** ទៅ 2 ក្នុង [Settings → Translation](settings#speed)។ |
| "Gemini's free daily limit is used up (it resets tomorrow). Switch to Google Translate, or add a Groq key for speech to text." | ថ្ងៃនេះប្រើ Google Translate ឬ Claude ហើយប្រើ Groq សម្រាប់ការបំប្លែងសំឡេងទៅជាអក្សរ។ |
| "Gemini is very busy right now. Try again in a few minutes." | ម៉ាស៊ីនមេរបស់ Google ផ្ទុកលើសចំណុះ។ រង់ចាំបន្តិច។ |
| "Gemini didn't answer in time (it's very busy right now)." | ដូចគ្នា។ សាកម្តងទៀតពេលក្រោយ។ |

សេវាផ្សេងទៀត៖

- "Claude is rate limiting this key. Lower 'parallel requests' in Settings or try again shortly."
- "Google Translate is busy (too many requests). Try again in a few minutes, or use Gemini."

### បន្ទាត់ខ្លះមិនទាន់បានបកប្រែ

"Translated … of … lines" ជាមួយ "… need another try."។ ចុច **Translate missing** នៅលើសារ ឬ **Only missing** ក្នុង **Translate → Step by step**។ វាផ្ញើតែបន្ទាត់ដែលនៅទទេប៉ុណ្ណោះ។

### "No speech was found."

ការបំប្លែងសំឡេងទៅជាអក្សរ មិនឮអ្វីដែលវាអាចសរសេរបានទេ។ ពិនិត្យថាវីដេអូមានការនិយាយ ហើយ **Spoken language** ក្នុងផ្ទាំង **Translate** ត្រឹមត្រូវ។

### ផ្នែកខ្លះនៃវីដេអូគ្មានអក្សររត់

ការបំប្លែងសំឡេងទៅជាអក្សរ អាចខកខានការនិយាយនៅពីក្រោមតន្ត្រីខ្លាំងៗ។ Kroma ស្តាប់ម្តងទៀតរួចហើយ នូវគ្រប់ចន្លោះដែលវែង ៥ វិនាទី ឬលើស ដែលគ្មានឃ្លា ពេលវាបង្កើតអក្សររត់។ សម្រាប់គម្រោងដែលធ្វើមុន 0.5.4 ឬដើម្បីសាកម្តងទៀត ជ្រើស **Find missed lines** ក្នុងម៉ឺនុយ **⋯** របស់ timeline៖ វាស្តាប់តែចន្លោះទាំងនោះ បន្ថែមអ្វីដែលវារកឃើញ ហើយបកប្រែវា។ របារ **Overview** នៅពីលើ timeline បង្ហាញថាចន្លោះនៅឯណា។ មើល [រកឃ្លាដែលខកខាន](subtitles#រកឃ្លាដែលខកខាន)។

### ឃ្លាមួយនៅលើអេក្រង់យូរពេកណាស់

ឃ្លាខ្លីមួយដែលនៅលើអេក្រង់ ២០ វិនាទី ឬលើសនេះ ពីលើតន្ត្រី ឬភាពស្ងាត់ គឺជាកំហុសនៃការបំប្លែងសំឡេងទៅជាអក្សរ៖ ចុងនៃឃ្លាត្រូវបានពន្លូតហួសពីពាក្យរបស់វា។ ជ្រើស **Fit … too-long lines to their speech** ក្នុងម៉ឺនុយ **⋯** របស់ timeline ឬ **Fit them to the speech** ក្នុងការពិនិត្យមុនពេលនាំចេញ។ Kroma ស្តាប់ឃ្លាទាំងនោះម្តងទៀត ហើយបញ្ចប់ឃ្លានីមួយៗ នៅកន្លែងដែលការនិយាយឈប់។ វាត្រូវការ key បំប្លែងសំឡេងទៅជាអក្សររបស់អ្នក (Groq ឬ Gemini ពេលជ្រើសក្នុង **Settings → Speech to Text**) ឬ uv ដើម្បីស្តាប់លើកុំព្យូទ័រនេះ។ មើល [ឃ្លាដែលនៅលើអេក្រង់យូរពេក](subtitles#ឃ្លាដែលនៅលើអេក្រង់យូរពេក)។

### អក្សរចិន ឬថៃក្នុងឃ្លាខ្មែរ

Kroma កែឃ្លាទាំងនេះដោយខ្លួនឯង ប៉ុន្តែឃ្លាមួយនៅតែអាចត្រឡប់មកវិញដោយលាយ។ វាមានចំណុចពណ៌ទឹកក្រូចលើ timeline និងស្លាក **Mixed script** ក្នុងបញ្ជី **Subtitles**។ ចុច **Fix** លើឃ្លានោះ ឬ **Fix all** នៅខាងលើបញ្ជី ឬវាយពាក្យត្រឹមត្រូវដោយខ្លួនឯង។ មើល [ឃ្លាដែលលាយអក្សរភាសាផ្សេង](subtitles#ឃ្លាដែលលាយអក្សរភាសាផ្សេង)។

## សំឡេង

### "Can't reach the voice engine at …"

សំឡេងរចនា និងសំឡេងចម្លង ត្រូវការម៉ាស៊ីនសំឡេងឱ្យកំពុងដំណើរការ។ បើក [Settings → Voice Engine](settings#voice-engine) ហើយចុច **Start engine** (ឬ **Install voice engine** ជាមុនបើវាថា "Not installed") រួចចុច **Check**។ បើអ្នកប្រើ Colab សូមទុក notebook ឱ្យដំណើរការ ហើយពិនិត្យអាសយដ្ឋាន។ អាសយដ្ឋាន Colab ប្តូររាល់ពេលអ្នកចាប់ផ្តើម notebook ដូច្នេះសូមបិទភ្ជាប់អាសយដ្ឋានថ្មី។ ឬប្រើសំឡេងរហ័ស ដែលមិនត្រូវការម៉ាស៊ីននេះ។ មើល [ម៉ាស៊ីនសំឡេង](voice-engine)។

### "The voice engine refused the token."

ចម្លង token ដែល notebook Colab បោះពុម្ព ទៅក្នុង **Settings → Voice Engine → Token**។

### សំឡេងរហ័សមិនដំណើរការ

"The voice service didn't answer. Check your internet and try again." ឬ "The voice service timed out"។ សំឡេងរហ័សមកពីសេវាអនឡាញ។ ពិនិត្យអ៊ីនធឺណិតរបស់អ្នក ហើយចុច **Make voice-over** ម្តងទៀត។ បន្ទាត់ដែលធ្វើរួចហើយ នៅដដែល។

### "Voiced … lines; … not done. Press again to finish them."

ចុចប៊ូតុងសំឡេងបញ្ចូលក្នុងផ្ទាំង **Voice** ម្តងទៀត (ពេលនោះវាសរសេរថា **Voice the … new lines**)។ វាធ្វើតែបន្ទាត់ដែលនៅខ្វះប៉ុណ្ណោះ។

### ខ្ញុំនៅតែឮសំឡេងនិយាយដើម

- ពិនិត្យថា **Voice → Mix → Remove the original voices** បានបើក។
- ការដកសំឡេងត្រូវការ [uv](installation)។ បើគ្មានវា អ្នកឃើញ "Removing voices needs uv. Install it with: …"។ **Settings → About → Tools** បង្ហាញពាក្យបញ្ជាសម្រាប់ប្រព័ន្ធរបស់អ្នក។
- លើកដំបូង Kroma ទាញយកឧបករណ៍ និងម៉ូដែលដកសំឡេង។ វាអាចចំណាយពេលយូរបន្តិច៖ សូមរង់ចាំឱ្យវារួច។
- បើការដកសំឡេងបរាជ័យ Kroma សរសេរថា "The original voices are still in"។ សាកម្តងទៀតពី **Voice → Mix** រួចនាំចេញម្តងទៀត។

### មីក្រូហ្វូនមិនដំណើរការ (Mac)

"Kroma isn't allowed to use the microphone. Turn it on in System Settings → Privacy & Security → Microphone, then try again."។ ចុច **Open Microphone settings** បើក Kroma Studio ហើយសាកម្តងទៀត។

## ការនាំចេញ

### ការនាំចេញបរាជ័យ

ពេលការនាំចេញបរាជ័យ Kroma រក្សាទុកព័ត៌មានលម្អិតពេញលេញក្នុងឯកសារឈ្មោះ `last-export-error.log` នៅក្នុងថតការកំណត់របស់វា៖

| ប្រព័ន្ធ | ឯកសារ |
|---|---|
| macOS | `~/Library/Application Support/Kroma Studio/last-export-error.log` |
| Windows | `%APPDATA%\Kroma Studio\last-export-error.log` |
| Linux | `~/.config/Kroma Studio/last-export-error.log` |

ការនាំចេញដែលបរាជ័យនីមួយៗ ជំនួសឯកសារនេះ។ ភ្ជាប់វាពេលអ្នក[រាយការណ៍បញ្ហា](#ការរាយការណ៍បញ្ហា)។

អ្វីដែលត្រូវពិនិត្យមុន៖

- **"The timeline is empty."** បន្ថែមវីដេអូទៅលើ timeline។
- **វីដេអូ រូបភាព ឬឯកសារសំឡេងត្រូវបានផ្លាស់ទី ឬលុប។** គម្រោងគ្រាន់តែចង្អុលទៅឯកសាររបស់វា។ ដាក់វានៅកន្លែងដើមវិញ។ មើល [គម្រោង និងឯកសារ](projects-and-files#ឯកសារគម្រោង)។
- **"A video in Style → Brand was moved or deleted (…). Choose it again, or remove it."** វីដេអូផ្នែកបើក អ្នកឧបត្ថម្ភ ឬផ្នែកបិទមួយ មិននៅកន្លែងដើមរបស់វាទៀតទេ។ ក្នុង **Style → Brand** ចុចប្រអប់របស់វា ហើយចុច **Replace** ឬដកវាចេញ។ មើល [Brand](style-and-objects#brand)។
- **ថាសពេញ។** បង្កើនទំហំទំនេរ ឬ[សម្អាត cache របស់ Kroma](projects-and-files#បង្កើនទំហំទំនេរ)។
- **"Some lines have no voice yet; they'll be silent."** នេះមិនមែនជាកំហុសទេ។ ចុច **Make voice-over** មុនពេលនាំចេញ ដើម្បីបំពេញវា។

ការដែល **Before you export** បើកឡើងជំនួសការនាំចេញ ក៏មិនមែនជាកំហុសដែរ៖ វារាយអ្វីដែលអាចល្អជាងនេះ ហើយនីមួយៗមានការកែរបស់វា។ ចុច **Export anyway** ដើម្បីបន្ត។ មើល [ការពិនិត្យមុនពេលនាំចេញ](export#ការពិនិត្យមុនពេលនាំចេញ)។

### គម្រោងដែលខ្ញុំបាននាំចេញ បង្ហាញថាមិនទាន់នាំចេញ

ក្រោយពេលធ្វើបច្ចុប្បន្នភាពទៅ 0.11 គម្រោងដែលបាននាំចេញដោយ Kroma ចាស់ បង្ហាញថាមិនទាន់នាំចេញម្តង ព្រោះឥឡូវនេះ Kroma ស្គាល់ការនាំចេញតាមឈ្មោះឯកសាររបស់វា។ នាំចេញគម្រោងម្តងទៀត (ឬបង្ហោះវា ដែលនាំចេញវា) ហើយចាប់ពីពេលនោះ វាត្រូវគ្នា នៅលើកុំព្យូទ័រណាក៏ដោយ។ មើល [នាំចេញ](export)។

### ការនាំចេញយឺត

**High** ចំណាយពេលប្រហែលបីដងនៃ **Standard**។ លើ Mac **Standard** លឿនបំផុត ព្រោះវាប្រើបន្ទះឈីបវីដេអូរបស់ Mac។ មើល [នាំចេញ](export)។

## ការងាររបស់អ្នកនៅក្នុងពពក

### គម្រោងរបស់ខ្ញុំបាត់

គម្រោង វីដេអូទាញយក សំឡេង និងបញ្ជី Batch របស់អ្នកស្រាប់តែបាត់ ហើយ **Settings → Folders** ប្រាប់ថា៖ "Your library is set to …, but that folder isn't on this computer now. Is its app running and signed in? Until it's back, Kroma uses this computer's library."

គ្មានអ្វីបាត់បង់ទេ។ បណ្ណាល័យរបស់ Kroma នៅក្នុងថតពពក (Google Drive, OneDrive, iCloud Drive ឬ Dropbox) ដែលមិនមាននៅលើកុំព្យូទ័រឥឡូវនេះ ដូច្នេះ Kroma បានបើកបណ្ណាល័យនៅលើកុំព្យូទ័រនេះបណ្តោះអាសន្ន។

1. បើកកម្មវិធីរបស់ពពកនោះ (ឧទាហរណ៍ Google Drive for desktop) ហើយចូលគណនីដដែល។
2. រង់ចាំរហូតដល់ថតរបស់វាលេចឡើងក្នុង Finder ឬ File Explorer។
3. បិទ Kroma ហើយបើកវាម្តងទៀត។

ការងារដែលអ្នកបានធ្វើក្នុងពេលនោះ នៅក្នុងបណ្ណាល័យនៅលើកុំព្យូទ័រនេះ (`Movies/Kroma Studio` លើ Mac និង `Videos/Kroma Studio` លើ Windows និង Linux)។ មើល [ពេលថតពពកបាត់](projects-and-files#ពេលថតពពកបាត់)។

### គម្រោងនៅលើកុំព្យូទ័រផ្សេង រកវីដេអូរបស់វាមិនឃើញ

គម្រោងត្រូវបានបើក មុនពេលកម្មវិធីពពកធ្វើសមកាលកម្មរួចរាល់ ដូច្នេះវីដេអូ ឃ្លាសំឡេង ឬរូបភាពរបស់វាមិនទាន់មកដល់។ បិទគម្រោង រង់ចាំរហូតដល់កម្មវិធីពពកប្រាប់ថាអ្វីៗទាំងអស់ធ្វើសមកាលកម្មរួច រួចបើកវាម្តងទៀត។

- ត្រូវប្រាកដថា Kroma នៅលើកុំព្យូទ័រនោះប្រើពពកដដែល៖ **Settings → Folders** ត្រូវបង្ហាញវាថា **In use**។
- កុំបើកគម្រោងដដែលនៅលើកុំព្យូទ័រពីរក្នុងពេលតែមួយ៖ មួយអាចរក្សាទុកជាន់ការផ្លាស់ប្តូររបស់មួយទៀត។
- គម្រោងដែលរក្សាទុកចុងក្រោយដោយ Kroma 0.8 ឬចាស់ជាងនេះ ឬឯកសារដែលបានបន្ថែមខណៈបណ្ណាល័យនៅលើកុំព្យូទ័រនេះ អាចនៅតែចង្អុលទៅផ្លូវពេញនៅលើកុំព្យូទ័រទីមួយ។ បើកគម្រោងនៅទីនោះ រក្សាទុកវាម្តងក្នុង 0.9 ឬថ្មីជាងនេះ ហើយទុកឱ្យវាធ្វើសមកាលកម្ម។ មើល [ផ្លាស់គម្រោងទៅកុំព្យូទ័រផ្សេង](projects-and-files#ផ្លាស់គម្រោងទៅកុំព្យូទ័រផ្សេង)។

### ខ្ញុំបានផ្លាស់ទៅបណ្ណាល័យដែលខ្ញុំធ្លាប់ប្រើ

ពេលកន្លែងដែលអ្នកផ្លាស់ទៅ មានបណ្ណាល័យ Kroma រួចហើយ (ពីកុំព្យូទ័រផ្សេង ឬមួយដែលអ្នកធ្លាប់ប្រើ) Kroma រក្សាច្បាប់ចម្លងថ្មីជាងនៃឯកសារនីមួយៗ៖ ការងារថ្មីជាងរបស់អ្នក ជំនួសច្បាប់ចម្លងចាស់ជាងនៅទីនោះ ឯកសារដែលថ្មីជាងនៅទីនោះត្រូវបានរក្សាទុក ហើយអ្វីដែលខ្វះត្រូវបានបន្ថែម។ បន្ទាប់មក Kroma បើកឡើងវិញលើកន្លែងថ្មី។ មើល [ការផ្លាស់ការងាររបស់អ្នក](projects-and-files#ការផ្លាស់ការងាររបស់អ្នក)។

### "… isn't on this computer. Install its app and sign in first."

អ្នកបានព្យាយាមផ្លាស់ការងាររបស់អ្នកទៅពពកមួយ ដែលកម្មវិធីរបស់វាមិនទាន់ដំឡើង ឬមិនទាន់ចូលគណនី។ ដំឡើងវា (ប៊ូតុង **Get …** បើកទំព័រទាញយករបស់វា) ចូលគណនី រួចចុច **Move here…** ម្តងទៀត។

## Batch និងឧបករណ៍រឿងភាគ

| អ្វីដែលអ្នកឃើញ | អ្វីដែលត្រូវធ្វើ |
|---|---|
| **Failed at …** លើវីដេអូមួយ | ចុច **See why** ដើម្បីមើលមូលហេតុ។ ដោះស្រាយវា រួចចុច **Retry from here** ឬ **Fix by hand** ដើម្បីបើកគម្រោងនៅជំហាននោះ។ ជំហានដែលធ្វើរួចទាំងអស់ត្រូវបានរក្សាទុក។ មើល [Batch](batch#ព័ត៌មានលម្អិតនៃជំហាន)។ |
| "The project file was moved or deleted." | Batch បើកគម្រោងនីមួយៗពីឯកសាររបស់វា។ ដាក់វាត្រឡប់មកវិញ ឬដកវីដេអូចេញពីបញ្ជី ហើយបន្ថែមគម្រោងម្តងទៀត។ |
| "That saved style was deleted. Choose another subtitle style in the steps." | រចនាប័ទ្មដែលបានជ្រើសក្នុង **Subtitle style** ត្រូវបានលុបចេញពី **My styles**។ ជ្រើសមួយផ្សេង។ |
| **Stopped at …** | អ្នកបានចុច **Stop** ឬ Kroma បានបិទកំឡុងពេល batch។ ចុច **Resume**។ |
| New, Open និង Save ជាពណ៌ប្រផេះ | batch មួយកំពុងប្រើកម្មវិធីកែ។ រង់ចាំវា ឬចុច **Stop** នៅរបារខាងលើ។ |
| "Batch starts when your current task finishes." | ការបកប្រែ ការដាក់សំឡេង ឬការនាំចេញរបស់អ្នកផ្ទាល់ កំពុងដំណើរការ។ Batch ចាប់ផ្តើមដោយខ្លួនឯង ពេលវារួច។ |
| "No burned-in subtitles found" | Kroma រកមិនឃើញអក្សររត់ដិតជាប់ក្នុងវីដេអូទេ។ បើមាន សូមផ្លាស់ប្រអប់ដែលវាបានដាក់ទៅលើវាដោយដៃ។ ក្នុង Batch នេះមិនមែនជាកំហុសទេ។ |
| "Finding names needs Gemini or Claude: add a key in Settings → Translation." | សទ្ទានុក្រមរឿងភាគរកឈ្មោះដោយ Gemini ឬ Claude។ ជាមួយ Google Translate សូមបន្ថែមឈ្មោះដោយដៃ។ |
| "Save the project first: the glossary is shared by the projects in its folder." | រក្សាទុកគម្រោង (⌘S) ក្នុងថតរឿងរបស់វា។ |
| គម្របគ្មានលេខភាគ | ឈ្មោះគម្រោងគ្មានលេខដែល Kroma ស្គាល់។ វាយវាក្នុង **Post → Cover → Episode** ឬដាក់ឈ្មោះគម្រោងដូចជា `05 - Title`។ |

## ការជូនដំណឹង

**គ្មានការជូនដំណឹងរបស់ប្រព័ន្ធ ឬគ្មានសំឡេង?** ចុច **Send test** ក្នុង **Settings → Notifications**។ បើគ្មានអ្វីបង្ហាញនៅក្រៅ Kroma បើក **Not seeing them?** ហើយអនុញ្ញាត Kroma Studio ក្នុងការកំណត់ការជូនដំណឹងរបស់ប្រព័ន្ធ ព្រមទាំងសំឡេង។ ពិនិត្យផងដែរថា Focus ឬ Do Not Disturb បិទ។ មើល [ការជូនដំណឹង](notifications#មិនឃើញការជូនដំណឹង)។

## ការបង្ហោះ

| សារ | អ្វីដែលត្រូវធ្វើ |
|---|---|
| "Connect your accounts first" / "Add your Upload-Post API key in Settings → Posting first." | បន្ថែម key របស់អ្នកក្នុង [Settings → Posting](settings#posting)។ |
| "Upload-Post refused the API key. Copy it again from app.upload-post.com → API Keys into Settings → Posting." | ចម្លង key ម្តងទៀត។ |
| "This month's Upload-Post uploads are used up (the free plan has 10). Upgrade the plan or wait for next month." | ដំឡើងគម្រោង Upload-Post របស់អ្នក ឬរង់ចាំ។ |
| "Choose your Facebook Page" | ជ្រើស Page ក្នុង **Settings → Posting → Facebook Page**។ |
| "Can't reach Upload-Post. Check your internet connection." | ពិនិត្យអ៊ីនធឺណិតរបស់អ្នក។ |
| "Upload-Post didn't answer in time. Check your internet and try again." | សាកម្តងទៀត។ Kroma មិនដែលបង្ហោះវីដេអូដដែលពីរដងសម្រាប់ការសាកល្បងមួយទេ។ |
| "Still processing on the platform. Check it there in a few minutes." | ការផ្ទុកឡើងបានជោគជ័យ វេទិកានៅកំពុងរៀបចំវា។ ពិនិត្យ YouTube, Facebook ឬ TikTok ពេលក្រោយ។ |
| "Stopped following the post. It may still finish on the platforms." | អ្នកបានបោះបង់ ខណៈ Kroma កំពុងរង់ចាំ។ ការបង្ហោះអាចនៅតែលេចឡើង។ |

គណនីដែលសរសេរថា "sign-in expired: press Connect" ក្នុង **Settings → Posting** ត្រូវការឱ្យអ្នកចុច **Connect** ហើយចូលគណនីម្តងទៀត។ TikTok ត្រូវការគម្រោង Basic របស់ Upload-Post។ មើល [ការបង្ហោះ](posting)។

## ការធ្វើបច្ចុប្បន្នភាព

| សារ | អ្វីដែលត្រូវធ្វើ |
|---|---|
| "Couldn't reach GitHub to check for updates." | ពិនិត្យអ៊ីនធឺណិតរបស់អ្នក រួច **Settings → About → Check now**។ |
| "No releases found yet." | គ្មានអ្វីត្រូវដំឡើងទេ។ សាកម្តងទៀតពេលក្រោយ។ |
| "Kroma can't replace itself in …. Drag the new Kroma Studio from the window that opened into Applications." | Mac៖ Kroma មិននៅក្នុងថត Applications របស់អ្នកទេ (ឧទាហរណ៍ អ្នកបានបើកវាពីឯកសារ disk image)។ អូសកម្មវិធីថ្មីទៅក្នុង **Applications** ហើយបើកវាពីទីនោះ។ |
| "The downloaded update is missing. Check for updates again." | ចុច **Check now** ក្នុង **Settings → About**។ |
| "The update couldn't be installed"៖ "macOS didn't let Kroma replace itself…" | Mac៖ អនុញ្ញាត Kroma Studio ក្នុង **System Settings → Privacy & Security → App Management** ហើយធ្វើបច្ចុប្បន្នភាពម្តងទៀត ឬអូស Kroma Studio ថ្មីពីបង្អួច Finder ទៅក្នុង **Applications**។ មើល [ការធ្វើបច្ចុប្បន្នភាព](updates#លើ-mac)។ |
| "The download was damaged. It will download again on the next check." | មិនចាំបាច់ធ្វើអ្វីទេ៖ Kroma ទាញយកវាម្តងទៀត។ |

**មិនឃើញកំណែថ្មីលេចឡើង?** Kroma ពិនិត្យប្រហែល ៨ វិនាទីបន្ទាប់ពីវាចាប់ផ្តើម ហើយបន្ទាប់មករៀងរាល់ ៤ ម៉ោងម្តង។ ចុច **Check now** ដើម្បីពិនិត្យភ្លាម។ បើ **Update automatically** បិទ Kroma គ្រាន់តែប្រាប់អ្នកថាមានកំណែថ្មី ទោះអ្នកចុច **Check now** ក៏ដោយ៖ ចុច **Download** លើប្រអប់នៅខាងស្តាំខាងក្រោម។ កំណែ 0.1.0 មិនអាចធ្វើបច្ចុប្បន្នភាពដោយខ្លួនឯងបានទេ៖ ដំឡើងកំណែថ្មីជាងនេះដោយដៃម្តង។ មើល [ការធ្វើបច្ចុប្បន្នភាព](updates) និង[ការណែនាំអំពីការដំឡើងកំណែ](upgrade)។

**Linux `.deb`៖** កំណែថ្មីបើកក្នុងកម្មវិធីដំឡើងរបស់ប្រព័ន្ធ ហើយសុំពាក្យសម្ងាត់របស់អ្នក។ Kroma មិនអាចបញ្ចប់វាជំនួសអ្នកបានទេ។

## ការរាយការណ៍បញ្ហា

បើគ្មានអ្វីខាងលើជួយបាន សូម[បើក issue នៅលើ GitHub](https://github.com/Heang-Dev/KROMA.STUDIO/issues)។ បញ្ជាក់៖

1. កំណែ Kroma របស់អ្នក៖ **Settings → About** បង្ហាញវា ឧទាហរណ៍ **Kroma Studio 0.2.0**។
2. ប្រព័ន្ធរបស់អ្នក៖ macOS, Windows ឬ Linux និងកំណែរបស់វា។
3. អ្វីដែលអ្នកបានធ្វើ អ្វីដែលអ្នករំពឹង និងសារពិតប្រាកដដែល Kroma បានបង្ហាញ។
4. សម្រាប់បញ្ហានាំចេញ ភ្ជាប់ `last-export-error.log` (មើល [ការនាំចេញបរាជ័យ](#ការនាំចេញបរាជ័យ))។
5. សម្រាប់បញ្ហាទាញយក តំណដែលអ្នកបានប្រើ បើវាជាតំណសាធារណៈ។

Kroma មិនរក្សាឯកសារកំណត់ហេតុផ្សេងទៀតទេ ដូច្នេះសារនៅលើអេក្រង់ គឺជារបស់មានប្រយោជន៍បំផុតដែលត្រូវចម្លង។

**កុំ**បិទភ្ជាប់ API key របស់អ្នកក្នុង issue ហើយកុំភ្ជាប់ឯកសារ `settings.json`។
