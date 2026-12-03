import { BSOEmoji } from '@/lib/bso/bsoEmoji.js';
import { calcBabyYagaHouseDroprate, clAdjustedDroprate, herbertDroprate } from '@/lib/bso/bsoUtil.js';
import { customPetsCL } from '@/lib/bso/collection-log/main.js';
import { customPetRolls, globalDroprates, plopperBaseRate } from '@/lib/bso/globalDroprates.js';
import { allIronmanMbTables, allMbTables } from '@/lib/bso/openables/mysteryBoxes.js';

import { Emoji } from '@oldschoolgg/toolkit';
import { Bank, Items, itemID } from 'oldschooljs';

import { allDcSet } from '@/lib/data/Collections.js';
import Constructables from '@/lib/skilling/skills/construction/constructables.js';
import trees from '@/lib/skilling/skills/farming/trees.js';
import Potions from '@/lib/skilling/skills/herblore/mixables/potions.js';
import { safeMessage } from '@/lib/util/smallUtils.js';

export const CUSTOM_PET_CHANCES_NAME = 'Custom Pet Chances';
export const CL_PET_CHANCES_TITLE = 'CL Increased Drop Rates';
export const STANDARD_PET_CHANCES_TITLE = 'Standard';

interface PetRoll {
	emoji: string;
	unit: string;
	base: number | string;
	current?: number | string;
	detail?: string;
}

export interface CustomPetChance extends PetRoll {
	id: number;
	name: string;
	obtained: number;
}

interface AdjustablePetRoll {
	baseRate: number;
	clIncrease: number;
}

const sampleTripMinutes = 30;
const rewardBoxPets = new Set([
	...allMbTables,
	...allIronmanMbTables,
	...['Mr. E', 'Baby venatrix', 'Blabberbeak', 'Octo'].map(itemID)
]);
const numberFormat = new Intl.NumberFormat('en-US', { maximumFractionDigits: 2 });
const magicTree = trees.find(tree => tree.name === 'Magic tree')!;
const superRestoreLevel = Potions.find(potion => potion.item.id === itemID('Super restore (3)'))!.level;
const oakTableXP = Constructables.find(object => object.id === itemID('Oak dining table'))!.xp;
const emptyCL = new Bank();

export function formatPetRate(rate: number | string) {
	return typeof rate === 'number' ? `1 in ${numberFormat.format(rate)}` : rate;
}

export function petRateHours(rate: number | string, unit: string) {
	return typeof rate === 'number' && unit === 'minute' ? (rate / 60).toFixed(2) : undefined;
}

export function getCustomPetChances(cl: Bank, farmingLevel: number, herbloreXP: number) {
	function adjusted(name: string, emoji: string, unit: string, roll: AdjustablePetRoll): PetRoll {
		return {
			emoji,
			unit,
			base: Math.floor(roll.baseRate),
			current: clAdjustedDroprate(cl, name, roll.baseRate, roll.clIncrease)
		};
	}

	function adjustedTrip(name: string, emoji: string, roll: AdjustablePetRoll): PetRoll {
		return adjusted(name, emoji, `${sampleTripMinutes}-min trip`, {
			...roll,
			baseRate: Math.floor(roll.baseRate / sampleTripMinutes)
		});
	}

	const gary = customPetRolls.gary;
	const garyLastRate = gary.shades.length * gary.baseRate;
	const adjustedEntries: [string, PetRoll][] = [
		['Doug', adjusted('Doug', '<:doug:748892864813203591>', 'minute', globalDroprates.doug)],
		['Zippy', adjusted('Zippy', BSOEmoji.Zippy, 'ferret catch', globalDroprates.zippyHunter)],
		['Shelldon', adjusted('Shelldon', '<:shelldon:748496988407988244>', 'minute', globalDroprates.shelldon)],
		['Remy', adjusted('Remy', '<:remy:748491189925183638>', 'minute', globalDroprates.remy)],
		['Klik', adjusted('Klik', '<:klik:749945070932721676>', 'minute', customPetRolls.klik)],
		['Wintertoad', adjustedTrip('Wintertoad', '<:wintertoad:749945071230779493>', customPetRolls.wintertoad)],
		['Scruffy', adjusted('Scruffy', '<:scruffy:749945071146762301>', 'minute', globalDroprates.scruffy)],
		['Zak', adjusted('Zak', '<:zak:751035589952012298>', 'minute', globalDroprates.zak)],
		['Skipper', adjusted('Skipper', BSOEmoji.Skipper, 'minute', customPetRolls.skipper)],
		['Takon', adjusted('Takon', '🦇', 'raid completion', globalDroprates.takon)],
		['Obis', adjustedTrip('Obis', '<:obis:787028036792614974>', customPetRolls.obis)],
		['Peky', adjustedTrip('Peky', '<:peky:787028037031559168>', customPetRolls.peky)],
		[
			'Plopper',
			adjusted('Plopper', '<:plopper:787310793321349120>', 'single magic tree', {
				...customPetRolls.plopper,
				baseRate: plopperBaseRate(magicTree.petChance, farmingLevel, 1)
			})
		],
		['Sandy', adjusted('Sandy', '🦎', 'gecko catch', globalDroprates.sandy)],
		['Steve', adjusted('Steve', '🐉', 'raid completion', globalDroprates.steve)],
		['Voidling', adjusted('Voidling', '<:Voidling:886284972380545034>', 'kill', globalDroprates.voidling)],
		[
			'Gary',
			{
				emoji: '🐌',
				unit: 'shade burned',
				detail: 'Urium to Loar',
				base: formatRateRange(gary.baseRate, garyLastRate),
				current: formatRateRange(
					clAdjustedDroprate(cl, 'Gary', gary.baseRate, gary.clIncrease),
					clAdjustedDroprate(cl, 'Gary', garyLastRate, gary.clIncrease)
				)
			}
		],
		['Echo', adjusted('Echo', '🦇', 'kill', globalDroprates.echo)],
		['Fungo', adjusted('Fungo', '🐾', 'zygomite harvest', globalDroprates.fungo)]
	];

	const standardEntries: [string, PetRoll][] = [
		['Lil Lamb', { emoji: BSOEmoji.LilLamb, base: Math.ceil(8000 / sampleTripMinutes), unit: '30-min alch trip' }],
		['Harry', { emoji: '<:harry:749945071104819292>', base: 1600, unit: 'minute' }],
		['Hammy', { emoji: BSOEmoji.Hammy, base: 140, unit: '51.53M sacrificed' }],
		['Ori', { emoji: '🐲', base: 3000, unit: 'kill' }],
		['Brock', { emoji: '🐍', base: 5500, unit: 'minute' }],
		['Wilvus', { emoji: '🦊', base: Math.floor(4000 / sampleTripMinutes), unit: '30-min theft trip' }],
		['Ishi', { emoji: '🐾', base: 6500, unit: 'ogress warrior' }],
		['Baby kalphite king', { emoji: '🪲', base: 3000, unit: 'kill' }],
		['Frostbite', { emoji: '🐾', base: '2M tokens', unit: 'Dg shop purchase' }],
		['Baby duckling', { emoji: '🦆', base: 'Guaranteed', unit: 'Mega Duck arrival' }],
		['Jal-MejJak', { emoji: '🐲', base: formatRateRange(75, 100), unit: 'emerged Zuk kill' }],
		['Queen black dragonling', { emoji: '🐉', base: 2500, unit: 'kill' }],
		['Nexterminator', { emoji: '🐦', base: 3000, unit: 'Nex kill', detail: 'Crafted from feather' }],
		['Phoenix eggling', { emoji: Emoji.Phoenix, base: formatRateRange(1000, 2500), unit: 'bath' }],
		['Cogsworth', { emoji: '🐾', base: 6000, unit: 'minute' }],
		['Mini moktang', { emoji: '🐾', base: 1536, unit: 'kill' }],
		['Brain lee', { emoji: '🐾', base: 'Guaranteed', unit: 'Leagues unlock' }],
		['Balloon cat', { emoji: '🐈', base: 150, unit: 'random event' }],
		[
			'Baby yaga house',
			{
				emoji: '🐔',
				base: calcBabyYagaHouseDroprate(oakTableXP, emptyCL),
				current: calcBabyYagaHouseDroprate(oakTableXP, cl),
				unit: 'oak table built'
			}
		],
		['Crush', { emoji: '🦀', base: globalDroprates.doaCrush.baseRate, unit: 'normal raid' }],
		[
			'Herbert',
			{
				emoji: '🐾',
				base: herbertDroprate(1, superRestoreLevel),
				current: herbertDroprate(herbloreXP, superRestoreLevel),
				unit: 'minute',
				detail: 'Super restore'
			}
		],
		['Doopy', { emoji: '🐾', base: formatRateRange(334_260, 739_086), unit: 'memory harvested' }],
		['Noom', { emoji: '🐾', base: 300, unit: 'Celestara kill' }],
		['Mini akumu', { emoji: '🐾', base: 1000, unit: 'kill' }],
		['Archibald', { emoji: '🐾', base: formatRateRange(2000, 4000), unit: 'Archon kill' }]
	];

	const adjustedRolls = new Map(adjustedEntries.map(([name, roll]) => [itemID(name), roll]));
	const standardRolls = new Map(standardEntries.map(([name, roll]) => [itemID(name), roll]));
	const adjustedPets: CustomPetChance[] = [];
	const standardPets: CustomPetChance[] = [];
	for (const id of customPetsCL) {
		if (rewardBoxPets.has(id) || allDcSet.has(id)) continue;
		const name = Items.getOrThrow(id).name;
		const adjustedRoll = adjustedRolls.get(id);
		const roll = adjustedRoll ?? standardRolls.get(id);
		if (!roll) continue;
		(adjustedRoll ? adjustedPets : standardPets).push({ ...roll, id, name, obtained: cl.amount(id) });
	}
	return { adjustedPets, standardPets };
}

function formatRateRange(low: number, high: number) {
	return `1 in ${numberFormat.format(low)}-${numberFormat.format(high)}`;
}

function formatPetChance(pet: CustomPetChance) {
	const rate = pet.current ?? pet.base;
	const hours = petRateHours(rate, pet.unit);
	const details = [hours && `${hours} hours`, pet.detail].filter(Boolean).join(', ');
	return `${pet.emoji} **${pet.name}:** Obtained ${pet.obtained} · Chance: ${formatPetRate(rate)} per ${pet.unit}${details ? ` (${details})` : ''}`;
}

export async function customPetChancesResponse(
	user: MUser,
	fancy: boolean,
	includeStandard = fancy,
	ephemeral = false,
	forceTextFile = false
) {
	const { adjustedPets, standardPets } = getCustomPetChances(
		user.cl,
		user.skillLevel('farming'),
		user.skillsAsXP.herblore
	);
	if (fancy) {
		const { renderCustomPetChances } = await import('@/lib/canvas/customPetChancesImage.js');
		return { files: [await renderCustomPetChances(adjustedPets, standardPets)], ephemeral };
	}
	const lines = adjustedPets.map(formatPetChance);
	if (includeStandard) {
		lines.push('', `**${STANDARD_PET_CHANCES_TITLE}**`, ...standardPets.map(formatPetChance));
	}
	const content = lines.join('\n');
	const filename = 'custom-pet-chances.txt';
	if (forceTextFile) {
		return { files: [{ name: filename, buffer: Buffer.from(content) }], ephemeral };
	}
	return { ...safeMessage(content, filename), ephemeral };
}
