// Khmer for look (English text → Khmer). See ../index.ts.
// Copy the look to the whole series: Style → Whole series, its dialog, and Batch's "Copy the look from…" step.
const km: Record<string, string> = {
	// ── Style → Whole series ──
	"Whole series": "រឿងភាគទាំងមូល",
	"Styled this episode? Give the other episodes in its folder the same look.": "បានរចនាភាគនេះហើយឬ? ផ្តល់រូបរាងដូចគ្នាទៅភាគផ្សេងទៀតក្នុងថតរបស់វា។",
	"Other episodes": "ភាគផ្សេងទៀត",
	"Use this look for other episodes": "ប្រើរូបរាងនេះសម្រាប់ភាគផ្សេងទៀត",
	"Use this look for other episodes…": "ប្រើរូបរាងនេះសម្រាប់ភាគផ្សេងទៀត…",
	"Subtitle style, whole-video logos, text and blur boxes, cover design, format, language and voice-over setup.": "រចនាប័ទ្មអក្សររត់ ឡូហ្គោ អត្ថបទ និងប្រអប់ព្រិលពេញវីដេអូ ការរចនាគម្រប ទម្រង់ ភាសា និងការកំណត់ការដាក់សំឡេង។",
	"Save this project first, in the series' folder.": "រក្សាទុកគម្រោងនេះជាមុនសិន ក្នុងថតរបស់រឿងភាគ។",

	// ── The dialog ──
	"The episodes you tick get this project's subtitle style, the logos, text and blur boxes shown for the whole video, the cover design, the format, the language and the voice-over setup. Their own subtitles, voice lines, characters and episode numbers stay.":
		"ភាគដែលអ្នកធីកនឹងទទួលបានរចនាប័ទ្មអក្សររត់ ឡូហ្គោ អត្ថបទ និងប្រអប់ព្រិលដែលបង្ហាញពេញវីដេអូ ការរចនាគម្រប ទម្រង់ ភាសា និងការកំណត់ការដាក់សំឡេងរបស់គម្រោងនេះ។ អក្សររត់ សំឡេងតាមបន្ទាត់ តួអង្គ និងលេខភាគរបស់វានៅដដែល។",
	"Save this project first": "រក្សាទុកគម្រោងនេះជាមុនសិន",
	"Save it in the series' folder: the other episodes are the projects next to it.": "រក្សាទុកវាក្នុងថតរបស់រឿងភាគ៖ ភាគផ្សេងទៀតគឺជាគម្រោងដែលនៅជាប់វា។",
	"Couldn't list the episodes": "មិនអាចរាយភាគបានទេ",
	"Looking for the other episodes…": "កំពុងរកភាគផ្សេងទៀត…",
	"No other episodes here": "គ្មានភាគផ្សេងទៀតនៅទីនេះទេ",
	"The other episodes are the projects in the same folder ({folder}). The Download Center puts a playlist's episodes in one folder.":
		"ភាគផ្សេងទៀតគឺជាគម្រោងក្នុងថតដដែល ({folder})។ Download Center ដាក់ភាគរបស់បញ្ជីចាក់មួយក្នុងថតតែមួយ។",
	"Find an episode": "រកភាគ",
	"{n} episodes in {folder}": "{n} ភាគក្នុង {folder}",
	"{n} already have this look": "{n} មានរូបរាងនេះរួចហើយ",
	Episodes: "ភាគ",
	"Can't read": "អានមិនបាន",
	"Has this look": "មានរូបរាងនេះ",
	"No episode matches “{search}”": "គ្មានភាគត្រូវនឹង “{search}” ទេ",
	"Give {n} episode this look": "ផ្តល់រូបរាងនេះទៅ {n} ភាគ",
	"Give {n} episodes this look": "ផ្តល់រូបរាងនេះទៅ {n} ភាគ",

	// ── Results ──
	"Gave {n} episode this look": "បានផ្តល់រូបរាងនេះទៅ {n} ភាគ",
	"Gave {n} episodes this look": "បានផ្តល់រូបរាងនេះទៅ {n} ភាគ",
	"Couldn't give the episodes this look": "មិនអាចផ្តល់រូបរាងនេះទៅភាគទាំងនោះបានទេ",
	"Skipped {n} that couldn't be changed:": "បានរំលង {n} ដែលមិនអាចកែបាន៖",
	"Not a Kroma project": "មិនមែនជាគម្រោង Kroma ទេ",
	"Couldn't read this project": "មិនអាចអានគម្រោងនេះបានទេ",

	// ── Batch: Copy the look from… ──
	"Copy the look from…": "ចម្លងរូបរាងពី…",
	"First gives every video one project's subtitle style, whole-video logos and blur boxes, cover design, format, language and voice-over setup.":
		"ជាដំបូង ផ្តល់ទៅវីដេអូនីមួយៗនូវរចនាប័ទ្មអក្សររត់ ឡូហ្គោ និងប្រអប់ព្រិលពេញវីដេអូ ការរចនាគម្រប ទម្រង់ ភាសា និងការកំណត់ការដាក់សំឡេង ពីគម្រោងមួយ។",
	"Project with the look": "គម្រោងដែលមានរូបរាង",
	"No project chosen": "មិនទាន់ជ្រើសគម្រោង",
	"This is the project the look comes from": "នេះជាគម្រោងដែលរូបរាងមកពី",
	"The project to copy the look from was moved or deleted. Choose another in the steps.": "គម្រោងដែលត្រូវចម្លងរូបរាងពី ត្រូវបានផ្លាស់ទី ឬលុប។ ជ្រើសគម្រោងផ្សេងក្នុងជំហាន។",
	"Look from {name}": "រូបរាងពី {name}",
	// shared/batch step names (shown through t(variable))
	"Copying the look": "កំពុងចម្លងរូបរាង",
	"copying the look": "ការចម្លងរូបរាង",
	Look: "រូបរាង",
};

export default km;
