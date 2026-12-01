// Khmer for voicefit (English text → Khmer). See ../index.ts.
// Emotion per subtitle line, each voiced line's speed-up, "Fix long lines" and "Find emotions" (Voice panel and the subtitle list).
const km: Record<string, string> = {
	// ── Shown from constants (t(variable)): shared/voicefit EMOTIONS labels ──
	Neutral: "ធម្មតា",
	Happy: "សប្បាយ",
	Sad: "សោកសៅ",
	Angry: "ខឹង",
	Scared: "ភ័យខ្លាច",
	Surprised: "ភ្ញាក់ផ្អើល",
	Whisper: "ខ្សឹប",
	Shouting: "ស្រែក",
	Crying: "យំ",
	Laughing: "សើច",
	Calm: "ស្ងប់",
	Excited: "រំភើប",
	// runTask labels
	"Fix long lines": "កែឃ្លាវែង",
	"Find emotions": "រកអារម្មណ៍",

	// ── Subtitle list: the emotion chip and the speed badge ──
	Emotion: "អារម្មណ៍",
	"Emotion: {name}": "អារម្មណ៍៖ {name}",
	"Emotion: {name}. Microsoft's instant voices read every line the same way: choose a Designed or Cloned voice to hear it.":
		"អារម្មណ៍៖ {name}។ សំឡេងរហ័សរបស់ Microsoft អានគ្រប់ឃ្លាដូចគ្នា៖ ជ្រើសសំឡេង Designed ឬ Cloned ដើម្បីឮវា។",
	"Other emotion": "អារម្មណ៍ផ្សេងទៀត",
	"Other, e.g. sarcastic": "ផ្សេងទៀត ឧ. ចំអក",
	Use: "ប្រើ",
	"This line's voice is an instant voice: it ignores emotions. Designed and Cloned voices act them.":
		"ឃ្លានេះប្រើសំឡេងរហ័ស៖ វាមិនសម្ដែងអារម្មណ៍ទេ។ សំឡេង Designed និង Cloned ទើបសម្ដែងវាបាន។",
	"Sped up {speed} to fit its time: the most Kroma speeds up a line. Shorten it (Voice → Fix long lines).":
		"បានពន្លឿន {speed} ឱ្យសមនឹងពេលវេលារបស់វា៖ នេះជាកម្រិតខ្ពស់បំផុតដែល Kroma ពន្លឿនឃ្លាមួយ។ សូមកាត់វាឱ្យខ្លី (សំឡេង → កែឃ្លាវែង)។",
	"Sped up {speed} to fit its time: it may sound rushed. Shorten it (Voice → Fix long lines).":
		"បានពន្លឿន {speed} ឱ្យសមនឹងពេលវេលារបស់វា៖ វាអាចស្ដាប់ទៅប្រញាប់ពេក។ សូមកាត់វាឱ្យខ្លី (សំឡេង → កែឃ្លាវែង)។",
	"Sped up {speed} to fit its time.": "បានពន្លឿន {speed} ឱ្យសមនឹងពេលវេលារបស់វា។",

	// ── Voice panel: Timing and emotion ──
	"Timing and emotion": "ពេលវេលា និងអារម្មណ៍",
	"Lines too long for their time are sped up. Shorten them so they sound natural, and choose how each line is said.":
		"ឃ្លាដែលវែងជាងពេលវេលារបស់វា ត្រូវបានពន្លឿន។ កាត់វាឱ្យខ្លី ដើម្បីឱ្យស្ដាប់ទៅធម្មជាតិ ហើយជ្រើសរបៀបនិយាយឃ្លានីមួយៗ។",
	"Lines that run fast": "ឃ្លាដែលលឿនពេក",
	"1 line needs more than {speed} speed-up.": "ឃ្លា 1 ត្រូវពន្លឿនលើសពី {speed}។",
	"{n} lines need more than {speed} speed-up.": "ឃ្លា {n} ត្រូវពន្លឿនលើសពី {speed}។",
	"{n} of them are estimated from their length (not voiced yet).": "{n} ក្នុងចំណោមនោះ ជាការប៉ាន់ស្មានតាមប្រវែង (មិនទាន់មានសំឡេង)។",
	"Every line fits its time.": "គ្រប់ឃ្លាសមនឹងពេលវេលារបស់វា។",
	"Fastest voiced line: {speed}": "ឃ្លាដែលលឿនជាងគេ៖ {speed}",
	"Fix {n} long lines": "កែឃ្លាវែង {n}",
	Emotions: "អារម្មណ៍",
	"{n} lines have an emotion. Change one from the chip on the line in the subtitle list. Only Designed and Cloned voices act them.":
		"ឃ្លា {n} មានអារម្មណ៍។ ប្ដូរវាពីប៊ូតុងតូចនៅលើឃ្លា ក្នុងបញ្ជីអក្សររត់។ មានតែសំឡេង Designed និង Cloned ទេដែលសម្ដែងវាបាន។",
	"Choose a line's emotion from the chip on the line in the subtitle list. Only Designed and Cloned voices act them.":
		"ជ្រើសអារម្មណ៍របស់ឃ្លា ពីប៊ូតុងតូចនៅលើឃ្លា ក្នុងបញ្ជីអក្សររត់។ មានតែសំឡេង Designed និង Cloned ទេដែលសម្ដែងវាបាន។",

	// ── Messages ──
	"No line needs shortening: every line fits its time.": "គ្មានឃ្លាណាត្រូវកាត់ខ្លីទេ៖ គ្រប់ឃ្លាសមនឹងពេលវេលារបស់វា។",
	"Shortening lines needs Gemini or Claude: add a key in Settings → Translation.": "ការកាត់ឃ្លាឱ្យខ្លីត្រូវការ Gemini ឬ Claude៖ បន្ថែម key នៅក្នុង ការកំណត់ → ការបកប្រែ។",
	"Shorten 1 line that runs too fast?": "កាត់ឃ្លា 1 ដែលលឿនពេកឱ្យខ្លីឬ?",
	"Shorten {n} lines that run too fast?": "កាត់ឃ្លា {n} ដែលលឿនពេកឱ្យខ្លីឬ?",
	"The AI rewrites them shorter in the same language, keeping the meaning. Lines that had a voice are voiced again. Undo (⌘Z / Ctrl+Z) brings the old text back.":
		"AI នឹងសរសេរវាឡើងវិញឱ្យខ្លីជាងមុន ជាភាសាដដែល ដោយរក្សាអត្ថន័យ។ ឃ្លាដែលមានសំឡេងហើយ នឹងត្រូវដាក់សំឡេងម្ដងទៀត។ Undo (⌘Z / Ctrl+Z) អាចយកអត្ថបទចាស់មកវិញ។",
	"Couldn't shorten the lines": "មិនអាចកាត់ឃ្លាឱ្យខ្លីបានទេ",
	"The AI found no shorter way to say these lines.": "AI រកមិនឃើញរបៀបនិយាយឃ្លាទាំងនេះឱ្យខ្លីជាងនេះទេ។",
	"Shortened 1 line": "បានកាត់ឃ្លា 1 ឱ្យខ្លី",
	"Shortened {n} lines": "បានកាត់ឃ្លា {n} ឱ្យខ្លី",
	"{n} lines stayed as they were.": "ឃ្លា {n} នៅដដែល។",
	"Finding emotions needs Gemini or Claude: add a key in Settings → Translation.": "ការរកអារម្មណ៍ត្រូវការ Gemini ឬ Claude៖ បន្ថែម key នៅក្នុង ការកំណត់ → ការបកប្រែ។",
	"Couldn't find the emotions": "មិនអាចរកអារម្មណ៍បានទេ",
	"Gave 1 line an emotion": "បានដាក់អារម្មណ៍ឱ្យឃ្លា 1",
	"Gave {n} lines an emotion": "បានដាក់អារម្មណ៍ឱ្យឃ្លា {n}",
	"Change any of them from the chip on the line in the subtitle list.": "ប្ដូរណាមួយបាន ពីប៊ូតុងតូចនៅលើឃ្លា ក្នុងបញ្ជីអក្សររត់។",
	"The AI gave no answer. Try again.": "AI មិនបានឆ្លើយទេ។ សូមសាកម្ដងទៀត។",
	"Shortening {n} lines": "កំពុងកាត់ឃ្លា {n} ឱ្យខ្លី",
	"Reading {n} lines for their emotion": "កំពុងអានឃ្លា {n} ដើម្បីរកអារម្មណ៍",
	"Hear this line {emotion}": "ស្តាប់បន្ទាត់នេះបែប{emotion}",
	"Point at an emotion and press ▶ to hear this line said that way.": "ដាក់កណ្តុរលើអារម្មណ៍មួយ ហើយចុច ▶ ដើម្បីស្តាប់បន្ទាត់នេះនិយាយបែបនោះ។",
	"Hearing the line": "កំពុងរៀបចំស្តាប់បន្ទាត់",
	// ── Make voice-over: find the characters first ──
	"Find the characters first": "ស្វែងរកតួអង្គជាមុនសិន",
	"Each character gets their own voice. Off: one voice reads every line.": "តួអង្គនីមួយៗទទួលបានសំឡេងផ្ទាល់ខ្លួន។ បិទ៖ សំឡេងតែមួយអានគ្រប់ឃ្លា។",
	"One voice for every line": "សំឡេងតែមួយសម្រាប់គ្រប់ឃ្លា",
	"Finding the characters needs a Gemini or Claude key (Settings → Translation).": "ការស្វែងរកតួអង្គត្រូវការ key របស់ Gemini ឬ Claude (Settings → Translation)។",
};

export default km;
