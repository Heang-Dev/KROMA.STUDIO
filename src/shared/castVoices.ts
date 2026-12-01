// Who gets which voice when characters are found: chosen by Kroma from each character's description (gender and
// age), by a fixed rule, so the same character always gets the same voice; not left to the AI, whose pick can change
// from run to run. Also the series cast: the characters of every episode in a folder, with their voices.

export interface VoiceOption {
	id: string;
	label: string;
	description: string;
}

export interface CastEntry {
	name: string;
	description: string;
	voice: string;
}

type Gender = "female" | "male";
type Age = "child" | "young" | "adult" | "old";

const FEMALE = /\b(female|woman|women|girl|lady|mother|mom|mum|grandmother|grandma|granny|queen|princess|wife|sister|daughter|aunt|niece|bride|madam|miss|she|her)\b/;
const MALE = /\b(male|man|men|boy|gentleman|father|dad|grandfather|grandpa|king|prince|husband|brother|son|uncle|nephew|monk|groom|mister|sir|he|his)\b/;
const CHILD = /\b(child|children|kid|kids|boy|girl|baby|toddler|little)\b/;
const OLD = /\b(old|elderly|elder|aged|grand(?:father|mother|pa|ma)|granny|senior)\b/;
const YOUNG = /\b(young|teen|teenage|teenager|student|youth)\b/;

/** Gender and age, as far as words say (English descriptions: "old man, the grandfather"). */
export function traitsOf(text: string): { gender?: Gender; age?: Age } {
	const s = text.toLowerCase();
	// "woman" also contains "man": female words first.
	const gender: Gender | undefined = FEMALE.test(s) ? "female" : MALE.test(s) ? "male" : undefined;
	const age: Age | undefined = CHILD.test(s) ? "child" : OLD.test(s) ? "old" : YOUNG.test(s) ? "young" : /\b(adult|middle-aged|man|woman)\b/.test(s) ? "adult" : undefined;
	return { gender, age };
}

const AGE_STEP: Record<Age, number> = { child: 0, young: 1, adult: 2, old: 3 };

/**
 * The voice for a new character: the same gender (never the other), the nearest age (never a child's voice for an
 * adult or the other way round), a narrator's voice for a narrator, and one no other character has, when there is
 * one. Ties go to the first in the list, so the same character always gets the same voice.
 */
export function pickVoice(character: { name: string; description: string }, voices: VoiceOption[], taken: Set<string>): string {
	if (!voices.length) return "";
	const who = traitsOf(`${character.description} ${character.name}`);
	const narrator = /narrat|storytell/i.test(character.name);
	let best = voices[0].id;
	let bestScore = Number.NEGATIVE_INFINITY;
	for (const v of voices) {
		const voice = traitsOf(`${v.label} ${v.description}`);
		let score = 0;
		if (who.gender && voice.gender) score += who.gender === voice.gender ? 6 : -20;
		if (who.age && voice.age) {
			const gap = Math.abs(AGE_STEP[who.age] - AGE_STEP[voice.age]);
			score += (who.age === "child") !== (voice.age === "child") ? -15 : 3 - gap;
		}
		// With no age said, an adult's voice.
		if (!who.age && voice.age === "adult") score += 1;
		if (narrator) score += /narrat/i.test(`${v.label} ${v.description}`) ? 4 : /storytell/i.test(`${v.label} ${v.description}`) ? 2 : 0;
		if (!taken.has(v.id)) score += 2;
		if (score > bestScore) {
			best = v.id;
			bestScore = score;
		}
	}
	return best;
}

/** A name as compared: "Old Man", "old  man" and "OLD MAN" are the same character. */
export const nameKey = (name: string): string => name.trim().replace(/\s+/g, " ").toLowerCase();

/**
 * The cast to start from: this video's own characters, then the series' (the other episodes) that it doesn't have.
 * Its own win when both have a name (you may have changed a voice here).
 */
export function startingCast(own: CastEntry[], series: CastEntry[]): CastEntry[] {
	const have = new Set(own.map((c) => nameKey(c.name)));
	return [...own, ...series.filter((c) => !have.has(nameKey(c.name)))];
}

/** The series cast after an episode: its characters added or updated (voice and description), the rest kept. */
export function mergeSeriesCast(series: CastEntry[], episode: CastEntry[]): CastEntry[] {
	const out = new Map(series.map((c) => [nameKey(c.name), c]));
	for (const c of episode) if (c.name.trim()) out.set(nameKey(c.name), { name: c.name.trim(), description: c.description || out.get(nameKey(c.name))?.description || "", voice: c.voice });
	return [...out.values()];
}
