// Khmer for recap (English text → Khmer). See ../index.ts.
// Recap narration (សម្រាយរឿង): the Translate panel's Recap narration section, its dialog, and its progress and notices.
const km: Record<string, string> = {
	// ── The section and the dialog ──
	"Recap narration": "និទានសម្រាយរឿង",
	"Turns the video into a story recap: Kroma watches it, reads the subtitles and writes a {language} narration for one narrator, timed to the picture.":
		"ធ្វើវីដេអូឱ្យទៅជាសម្រាយរឿង៖ Kroma មើលវីដេអូ អានអក្សររត់ ហើយសរសេរការនិទានជាភាសា{language} សម្រាប់អ្នកនិទានម្នាក់ ឱ្យត្រូវនឹងរូបភាព។",
	"Write a recap…": "សរសេរសម្រាយរឿង…",
	"Kroma looks at the video and reads its subtitles, then writes what a narrator says in {language}, timed to the picture. The narration replaces the subtitles; undo brings them back.":
		"Kroma មើលវីដេអូ និងអានអក្សររត់របស់វា រួចសរសេរពាក្យដែលអ្នកនិទាននិយាយជាភាសា{language} ឱ្យត្រូវនឹងរូបភាព។ ការនិទាននេះជំនួសអក្សររត់ ហើយការត្រឡប់វិញ (Undo) នាំវាមកវិញ។",
	Tone: "បែបនិទាន",
	// shared/recap RECAP_TONES
	"Dramatic recap": "សម្រាយរឿងបែបរំជួលចិត្ត",
	"Big emotions, cliffhangers, like recap channels": "អារម្មណ៍ខ្លាំង ទុកឱ្យចង់ដឹងបន្ត ដូចឆានែលសម្រាយរឿង",
	"Calm storyteller": "អ្នកនិទានបែបស្ងប់",
	"Warm and clear, like telling a story at night": "កក់ក្ដៅ និងច្បាស់ ដូចនិទានរឿងពេលយប់",
	Suspense: "បែបអាថ៌កំបាំង",
	"Mysterious, keeps people guessing": "អាថ៌កំបាំង ធ្វើឱ្យអ្នកមើលចង់ដឹងតទៅទៀត",
	Funny: "បែបកំប្លែង",
	"Playful jokes about what happens": "និយាយលេងសើចពីអ្វីដែលកើតឡើង",
	Nonstop: "និទានជាប់ៗ",
	"Between the dialogue": "ចន្លោះការសន្ទនា",
	"The narrator tells the whole story from start to end, over the original dialogue.": "អ្នកនិទាននិទានរឿងទាំងមូលពីដើមដល់ចប់ ពីលើការសន្ទនាដើម។",
	"The narrator only speaks where nobody talks in the video; the dialogue plays as it is.": "អ្នកនិទាននិយាយតែនៅកន្លែងដែលគ្មាននរណានិយាយក្នុងវីដេអូ ហើយការសន្ទនាដើមលេងដដែល។",
	"Look at the video every": "មើលវីដេអូរៀងរាល់",
	"{frames} pictures and {lines} subtitle lines go to the AI. More pictures follow the action better but take longer.": "រូបភាព {frames} និងអក្សររត់ {lines} ឃ្លា ត្រូវផ្ញើទៅ AI។ រូបភាពកាន់តែច្រើន តាមដានសកម្មភាពបានល្អជាង ប៉ុន្តែយូរជាង។",
	"{n} s": "{n} វិ",
	"Narrator voice": "សំឡេងអ្នកនិទាន",
	"Keeps the music and sound effects under the narrator.": "ទុកតន្ត្រី និងសំឡេងបរិយាកាស នៅក្រោមសំឡេងអ្នកនិទាន។",
	"Write the recap": "សរសេរសម្រាយរឿង",
	"Writing a recap needs Gemini or Claude: add a key in Settings → Translation.": "ការសរសេរសម្រាយរឿងត្រូវការ Gemini ឬ Claude៖ បន្ថែម key នៅក្នុង ការកំណត់ → ការបកប្រែ។",

	// ── Confirm, progress and notices ──
	"Replace the subtitles with the recap?": "ជំនួសអក្សររត់ដោយសម្រាយរឿងឬ?",
	"The narration takes the place of the {n} subtitle lines (it reads them first). Undo (⌘Z / Ctrl+Z) brings them back.": "ការនិទាននឹងជំនួសអក្សររត់ {n} ឃ្លា (វាអានពួកវាជាមុនសិន)។ ការត្រឡប់វិញ (⌘Z / Ctrl+Z) នាំពួកវាមកវិញ។",
	"part {part}/{parts}": "ផ្នែក {part}/{parts}",
	"Looking at the video": "កំពុងមើលវីដេអូ",
	"Looking at the video · {part}": "កំពុងមើលវីដេអូ · {part}",
	"Writing the narration": "កំពុងសរសេរការនិទាន",
	"Writing the narration · {part}": "កំពុងសរសេរការនិទាន · {part}",
	"Shortening 1 line that is too long to say in its time": "កំពុងបង្រួមឃ្លា 1 ដែលវែងពេកនិយាយមិនទាន់ពេលរបស់វា",
	"Shortening {n} lines that are too long to say in their time": "កំពុងបង្រួម {n} ឃ្លា ដែលវែងពេកនិយាយមិនទាន់ពេលរបស់វា",
	"Claude declined to narrate this part.": "Claude បដិសេធមិននិទានផ្នែកនេះ។",
	"The AI wrote no narration for this video.": "AI មិនបានសរសេរការនិទានណាមួយសម្រាប់វីដេអូនេះទេ។",
	"Couldn't write the recap": "មិនអាចសរសេរសម្រាយរឿងបានទេ",
	"Recap ready · {n} {language} lines": "សម្រាយរឿងរួចរាល់ · {n} ឃ្លាភាសា{language}",
	"Recap written, {n} parts missing": "បានសរសេរសម្រាយរឿង ខ្វះ {n} ផ្នែក",
	"{error} To fill them, undo and write the recap again.": "{error} ដើម្បីបំពេញវា សូមត្រឡប់វិញ (Undo) ហើយសរសេរសម្រាយរឿងម្ដងទៀត។",
	"Make the voice-over": "ធ្វើការដាក់សំឡេង",
};

export default km;
