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

	// ── Channel presets (Style → Channel presets, Batch → Channel preset) ──
	"Channel preset": "ការកំណត់ឆានែល",
	"Channel presets": "ការកំណត់ឆានែល",
	"Your saved setups. One click sets every step below, and copies the preset's look first.": "ការកំណត់ដែលអ្នកបានរក្សាទុក។ ចុចតែម្តង ដើម្បីកំណត់ជំហានទាំងអស់ខាងក្រោម ហើយចម្លងរូបរាងរបស់វាជាមុន។",
	"Preset: {name}": "ការកំណត់៖ {name}",
	"A deleted preset": "ការកំណត់ដែលបានលុបហើយ",
	"Preset with the look": "ការកំណត់ដែលមានរូបរាង",
	"Delete the preset {name}": "លុបការកំណត់ {name}",
	"Delete this preset": "លុបការកំណត់នេះ",
	"This video has the look of {name}": "វីដេអូនេះមានរូបរាងរបស់ {name} ហើយ",
	"Subtitle style, whole-video objects, cover design, format, language and voice-over setup.": "រចនាប័ទ្មអក្សររត់ វត្ថុពេញវីដេអូ ការរចនាគម្រប ទម្រង់ ភាសា និងការកំណត់ការដាក់សំឡេង។",
	"Your channel's whole setup saved under a name: this look, and Batch's steps. Use it for any video, or for a whole batch.": "ការកំណត់ទាំងមូលរបស់ឆានែលអ្នក រក្សាទុកក្រោមឈ្មោះមួយ៖ រូបរាងនេះ និងជំហានរបស់ Batch។ ប្រើវាសម្រាប់វីដេអូណាមួយ ឬសម្រាប់វីដេអូច្រើនក្នុង Batch។",
	"Save…": "រក្សាទុក…",
	"Save this video's look as a preset, to use it for your next videos in one click.": "រក្សាទុករូបរាងវីដេអូនេះជាការកំណត់ ដើម្បីប្រើវាសម្រាប់វីដេអូបន្ទាប់ៗរបស់អ្នក ដោយចុចតែម្តង។",
	"Saved the channel preset {name}": "បានរក្សាទុកការកំណត់ឆានែល {name}",
	"Couldn't save the preset": "មិនអាចរក្សាទុកការកំណត់បានទេ",
	"Save as a channel preset": "រក្សាទុកជាការកំណត់ឆានែល",
	"Everything below is saved under one name. Use it from Style for one video, or from Batch for many.": "អ្វីៗខាងក្រោមត្រូវបានរក្សាទុកក្រោមឈ្មោះមួយ។ ប្រើវាពី Style សម្រាប់វីដេអូមួយ ឬពី Batch សម្រាប់វីដេអូច្រើន។",
	"Batch steps": "ជំហាន Batch",
	"Preset name": "ឈ្មោះការកំណត់",
	"Preset name, e.g. Drama Khmer": "ឈ្មោះការកំណត់ ឧ. Drama Khmer",
	"Replaces your preset {name}.": "ជំនួសការកំណត់ {name} របស់អ្នក។",
	"Replace preset": "ជំនួសការកំណត់",
	"Save preset": "រក្សាទុកការកំណត់",
	"No presets yet. Set the steps below, then save them with a look as a preset.": "មិនទាន់មានការកំណត់នៅឡើយ។ កំណត់ជំហានខាងក្រោម រួចរក្សាទុកវាជាមួយរូបរាងមួយជាការកំណត់។",
	"Update {name}…": "ធ្វើបច្ចុប្បន្នភាព {name}…",
	"Save these steps as a preset…": "រក្សាទុកជំហានទាំងនេះជាការកំណត់…",
	"Steps changed since you chose {name}.": "ជំហានបានផ្លាស់ប្តូរ តាំងពីអ្នកជ្រើស {name}។",
	"Using {name}.": "កំពុងប្រើ {name}។",
	'Delete the channel preset "{name}"? Videos that used it keep their look.': "លុបការកំណត់ឆានែល \"{name}\" ឬ? វីដេអូដែលបានប្រើវា រក្សារូបរាងរបស់វាដដែល។",
	"This look": "រូបរាងនេះ",
	"voice {name}": "សំឡេង {name}",
	"{n} object": "វត្ថុ {n}",
	"{n} objects": "វត្ថុ {n}",
	"The channel preset was deleted. Choose another in the steps.": "ការកំណត់ឆានែលត្រូវបានលុបហើយ។ ជ្រើសមួយផ្សេងទៀតក្នុងជំហាន។",
	"Look from the preset {name}": "រូបរាងពីការកំណត់ {name}",
	"My channel": "ឆានែលរបស់ខ្ញុំ",
};

export default km;
