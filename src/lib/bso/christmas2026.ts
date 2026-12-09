import { BSOItem } from '@/lib/bso/BSOItem.js';
import { renderChristmasGoalImage } from '@/lib/bso/christmas2026Image.js';

import type { FileHandle } from 'node:fs/promises';
import { mkdir, open, readFile, rename, stat, unlink, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { Bank, type ItemBank } from 'oldschooljs';

import { fetchUserStats } from '@/lib/util/fetchUserStats.js';
import type { ChatBoxAct } from '@/mahoji/lib/chatBoxAct.js';

const imagePath = path.resolve('icon_cache/christmas-2026-goals.png');
const timestampPath = path.resolve('icon_cache/christmas-2026-goals.timestamp');
const hour = 60 * 60_000;
const minute = 60_000;
const day = 24 * hour;
export const christmasStart = Date.parse('2026-12-03T00:00:00Z');
const christmasDeadline = Date.parse('2026-12-27T00:00:00Z');
export const christmasEventEnd = Date.parse('2027-01-04T00:00:00Z');
const dailySnowLimit = 10 * 60;
let activeGeneration: Promise<Buffer> | undefined;
let memoryCache: { timestamp: number; image: Buffer } | undefined;

export interface Christmas2026Data {
	[key: string]: any;
	claimed: Bank;
	daysClaimed?: number;
	lastClaimDay?: number;
	claimedGoals?: number[];
	personalSnow?: number;
	awardedPastSnowy?: boolean;
	ornamentsClaimed?: boolean;
	ornamentsBrokenAt?: number;
	tinselClaimed?: boolean;
	tinselTangledAt?: number;
	holly_kills?: { count: number; last: number };
	examinedHollyAsh?: boolean;
	hollyAshHints?: number[];
	snowMinutesByDay?: Record<string, number>;
}

export type StoredChristmas2026Data = Omit<Christmas2026Data, 'claimed'> & {
	claimed?: ItemBank;
};

type TwelveDaysRewards = { item: string; message: string; qty?: number };
export const christmasDayRewards: TwelveDaysRewards[] = [
	{ item: 'Solstice tree stand', message: 'A sturdy little stand to keep your Christmas spirit upright.' },
	{ item: 'Elf on a bench', message: 'Sorry if you wanted a mensch on a shelf!' },
	{ item: 'Gobbles', message: 'A frosty clue for the grandmaster challenge.' },
	{ item: 'Chocolate advent calendar', message: 'A sweet surprise for every remaining day.' },
	{ item: 'Holiday mystery box', qty: 5, message: 'Good luck getting a Holiday rare item ❤️' },
	{ item: 'Solstice tree skirt', message: 'A fresh blanket of snow for a very festive foundation.' },
	{ item: 'Christmas mystery box', message: 'A crunchy treat for a hungry reindeer.' },
	{ item: 'Raindeer snack', message: 'A tasty treat for your Deer friends when it rains!' },
	{ item: "Santa's cookie plate", message: 'A nice plate of cookies and warm milk for Santa!' },
	{ item: 'Broken Toy Soldier', message: 'A battle-worn toy with plenty of holiday spirit left.' },
	{ item: 'Pack of trading cards', message: 'A frosty little collection from the winter wilds.' },
	{ item: 'Star tree-topper', message: 'A bright Star tree-topper to finish the season.' }
] as const;

type TreePartName = 'base' | 'skirt' | 'tree' | 'ornaments' | 'tinsel' | 'topper';
type TreeItemChoice = { item: number | string; pairsWith?: number | string };
type TreeRequirement = { referredAs: string; choices: TreeItemChoice[] };

export const winterSolsticeTreePartOrder: TreePartName[] = ['base', 'skirt', 'tree', 'ornaments', 'tinsel', 'topper'];
export const winterSolsticeTreeRequirements: Record<TreePartName, TreeRequirement> = {
	base: { referredAs: 'a stand', choices: [{ item: BSOItem.SOLSTICE_TREE_STAND }] },
	skirt: { referredAs: 'a skirt', choices: [{ item: BSOItem.SOLSTICE_TREE_SKIRT }] },
	tree: { referredAs: 'a tree', choices: [{ item: BSOItem.SOLSTICE_TREE }] },
	ornaments: {
		referredAs: 'some ornaments',
		choices: [
			{ item: BSOItem.SPARKLING_ORNAMENTS, pairsWith: BSOItem.GOLDEN_TINSEL },
			{ item: BSOItem.SHATTERED_ORNAMENTS, pairsWith: BSOItem.TANGLED_TINSEL }
		]
	},
	tinsel: {
		referredAs: 'a touch of tinsel',
		choices: [
			{ item: BSOItem.TANGLED_TINSEL, pairsWith: BSOItem.SHATTERED_ORNAMENTS },
			{ item: BSOItem.GOLDEN_TINSEL, pairsWith: BSOItem.SPARKLING_ORNAMENTS }
		]
	},
	topper: { referredAs: 'a topper', choices: [{ item: BSOItem.CHRISTMAS_TREE_STAR }] }
};

export function getClaimedDaysFromLoot(claimed: Bank) {
	let claimedCount = 0;

	const clonedClaimed = claimed.clone();
	for (const daily of christmasDayRewards) {
		const itemTest = new Bank().add(daily.item, daily.qty);
		if (clonedClaimed.has(itemTest)) {
			clonedClaimed.remove(itemTest);
			claimedCount++;
		}
	}
	return claimedCount;
}

export function getUserChristmas(user: MUser): Christmas2026Data {
	const storedData = (user.user.christmas_2026 ?? {}) as StoredChristmas2026Data;
	return { ...storedData, claimed: new Bank(storedData.claimed) };
}

export async function setUserChristmas(user: MUser, data: Christmas2026Data) {
	const storedData: StoredChristmas2026Data = { ...data, claimed: data.claimed.toJSON() };
	await user.rawUpdate({ data: { christmas_2026: storedData as any } });
}

export const christmasGoalRewards: { snow: number; name: string; item: number | string }[] = [
	{ snow: 15_000, name: 'Grandmaster clue', item: BSOItem.CLUE_SCROLL_GRANDMASTER },
	{ snow: 30_000, name: 'Pack of Trading Cards', item: BSOItem.PACK_OF_TRADING_CARDS },
	{ snow: 50_000, name: 'Starlight essence', item: BSOItem.SOLSTICE_SPARK_ESSENCE },
	{ snow: 75_000, name: 'Christmas mystery box', item: BSOItem.CHRISTMAS_MYSTERY_BOX }
] as const;

export async function getChristmasSnow() {
	return (await Cache.getChristmasSnowTotal()) ?? 0;
}

export function getUserChristmasSnow(user: MUser) {
	return Number(getUserChristmas(user).personalSnow ?? 0);
}

function christmasFletchRewardAct(item: number | null, message: string, broken: boolean): ChatBoxAct {
	return {
		metadata: { theme: 'christmas' },
		scenes: [
			{
				animatedChatHead: 'elf',
				message: 'After furiously fletching away for many hours...',
				buttons: [{ type: 'NEXT', name: 'Yes???' }]
			},
			broken || item === null
				? {
						animatedChatHead: 'elf-sad',
						message,
						buttons: [{ type: 'OK', name: '....!' }]
					}
				: {
						awardedItem: item,
						message,
						buttons: [{ type: 'OK', name: 'Yay!' }]
					}
		]
	};
}
function christmasCraftRewardAct(item: number, message: string, broken: boolean): ChatBoxAct {
	return {
		metadata: { theme: 'christmas' },
		scenes: [
			{
				animatedChatHead: 'elf',
				message: 'After furiously crafting away for many hours...',
				buttons: [{ type: 'NEXT', name: 'Yes???' }]
			},
			broken
				? {
						animatedChatHead: 'elf-sad',
						message,
						buttons: [{ type: 'OK', name: '....!' }]
					}
				: {
						awardedItem: item,
						message,
						buttons: [{ type: 'OK', name: 'Yay!' }]
					}
		]
	};
}

export async function claimChristmasFletchReward(user: MUser, interaction?: MInteraction) {
	const eventData = getUserChristmas(user);
	if (eventData.tinselTangledAt) {
		const dur = 24 * 60 * 60 * 1000 - (Date.now() - eventData.tinselTangledAt);
		if (dur > 0) {
			return false;
		}
	}
	const snow = eventData.personalSnow ?? 0;
	if (snow >= 750 && !user.cl.has(BSOItem.TANGLED_TINSEL)) {
		const tangled = user.equippedPet?.name === 'Zippy';
		const item = tangled ? BSOItem.TANGLED_TINSEL : BSOItem.GOLDEN_TINSEL;
		if (tangled) {
			void Logging.logNote({
				event: 'twisted the shiny strands into Tangled Tinsel',
				username: user.username ?? 'Unknown',
				userId: user.id,
				interaction,
				data: { item_id: item, pet: 'Zippy', reward_claim: 1 }
			}).catch(error => Logging.logError(error));
		}
		if (!tangled && user.cl.has(BSOItem.GOLDEN_TINSEL)) return;
		await user.transactItems({ itemsToAdd: new Bank().add(item), collectionLog: true });
		await setUserChristmas(user, { ...eventData, tinselClaimed: true, tinselTangledAt: tangled ? Date.now() : 0 });
		return christmasFletchRewardAct(
			item,
			tangled
				? 'Zippy twisted the shiny foil into a new, tangled garland.'
				: 'A golden shimmer to wrap around the holidays.',
			false
		);
	}
}
export async function claimChristmasCraftReward(user: MUser, interaction?: MInteraction) {
	const settings = getUserChristmas(user);
	const snow = getUserChristmasSnow(user);
	if (snow >= 500 && (!settings.ornamentsClaimed || !settings.ornamentsBrokenAt)) {
		const broken = user.usingPet('Zak');
		const item = broken ? BSOItem.SHATTERED_ORNAMENTS : BSOItem.SPARKLING_ORNAMENTS;
		await user.transactItems({ itemsToAdd: new Bank().add(item), collectionLog: true });
		if (broken)
			void Logging.logNote({
				event: 'shattered the Christmas tree ornaments',
				username: user.username ?? 'Unknown',
				userId: user.id,
				interaction,
				data: { item_id: item, pet: 'Zak', reward_claim: 1 }
			}).catch(error => Logging.logError(error));
		await setUserChristmas(user, {
			...settings,
			ornamentsClaimed: true,
			...(broken ? { ornamentsBrokenAt: Date.now() } : {})
		});
		return christmasCraftRewardAct(
			item,
			broken
				? "Zak the Yak got into the decorations and smashed the ornaments. Let him make it up to you in two days. Or maybe you shouldn't"
				: 'You have found the wonderful sparkling ornaments!',
			broken
		);
	}
	if (snow >= 500 && settings.ornamentsBrokenAt && Date.now() >= settings.ornamentsBrokenAt + 2 * day) {
		const broken = user.usingPet('Zak');
		const item = broken ? BSOItem.SHATTERED_ORNAMENTS : BSOItem.SPARKLING_ORNAMENTS;
		await user.transactItems({ itemsToAdd: new Bank().add(item), collectionLog: true });
		if (broken)
			void Logging.logNote({
				event: 'shattered the Christmas tree ornaments',
				username: user.username ?? 'Unknown',
				userId: user.id,
				interaction,
				data: { item_id: item, pet: 'Zak', reward_claim: 2 }
			}).catch(error => Logging.logError(error));
		await setUserChristmas(user, { ...settings, ornamentsBrokenAt: broken ? Date.now() : 0 });
		return christmasCraftRewardAct(
			item,
			broken
				? 'Zak the Yak smashed the replacement ornaments too. Give him a few more days to find another set.'
				: 'You finally have a fresh set of ornaments for the branches.',
			broken
		);
	}

	return undefined;
}

export async function addUserSnow(user: MUser, qty: number, extraData: Partial<Christmas2026Data> = {}) {
	if (qty <= 0) {
		return;
	}
	const eventData = getUserChristmas(user);
	await setUserChristmas(user, {
		...eventData,
		...extraData,
		personalSnow: Number(eventData.personalSnow ?? 0) + qty
	});
	await Cache.addChristmasSnowTotal(qty);
}

export async function awardChristmasSnow({
	userId,
	duration,
	finishDate,
	rng
}: {
	userId: string;
	duration: number;
	finishDate: number;
	rng: { roll: (denominator: number) => boolean };
}) {
	const startDate = finishDate - duration;
	if (duration <= 0 || startDate >= christmasDeadline || finishDate <= christmasStart) return null;
	const eligibleStart = Math.max(startDate, christmasStart);
	const eligibleEnd = Math.min(finishDate, christmasDeadline);
	if (eligibleEnd <= eligibleStart) return null;
	const clippedAtDeadline = finishDate > christmasDeadline;
	const eligibleMinutes = clippedAtDeadline
		? Math.ceil((eligibleEnd - eligibleStart) / minute)
		: Math.floor((eligibleEnd - eligibleStart) / minute);
	if (eligibleMinutes <= 0) return null;

	await fetchUserStats(userId);
	const user = await mUserFetch(userId);
	const eventData = getUserChristmas(user);
	const minutesByDay = eventData.snowMinutesByDay ?? {};
	const quotaDate = new Date(Math.min(finishDate, christmasDeadline - 1));
	const quotaIndex = quotaDate.getUTCFullYear() + quotaDate.getUTCMonth() + quotaDate.getUTCDate();

	const alreadyUsed = Math.max(0, Number(minutesByDay[quotaIndex] ?? 0));
	const rolledMinutes = Math.min(eligibleMinutes, Math.max(0, dailySnowLimit - alreadyUsed));
	minutesByDay[quotaIndex] = alreadyUsed + rolledMinutes;
	let snow = 0;
	for (let i = 0; i < rolledMinutes * 3; i++) if (rng.roll(25)) snow++;
	await addUserSnow(user, snow, { snowMinutesByDay: minutesByDay });
	return {
		snow,
		personalSnow: Number(eventData.personalSnow ?? 0) + snow,
		ornamentsClaimed: Boolean(user.cl.has(BSOItem.SHATTERED_ORNAMENTS)),
		tinselClaimed: Boolean(user.cl.has(BSOItem.TANGLED_TINSEL)),
		quotaReached: minutesByDay[quotaIndex] >= dailySnowLimit,
		resetTimestamp: Math.floor(
			Date.UTC(
				new Date(quotaDate).getUTCFullYear(),
				new Date(quotaDate).getUTCMonth(),
				new Date(quotaDate).getUTCDate() + 1
			) / 1000
		)
	};
}

export async function getCachedChristmasImage(): Promise<Buffer | null> {
	if (memoryCache && Date.now() - memoryCache.timestamp < hour) return memoryCache.image;
	try {
		const [image, timestampText] = await Promise.all([readFile(imagePath), readFile(timestampPath, 'utf8')]);
		const timestamp = Number(timestampText);
		if (Date.now() - timestamp < hour) {
			memoryCache = { timestamp, image };
			return image;
		}
	} catch {}
	return null;
}

export function generateChristmasImage(total: number): Promise<Buffer> {
	if (activeGeneration) return activeGeneration;
	activeGeneration = (async () => {
		await mkdir(path.dirname(imagePath), { recursive: true });
		const cachedImage = await getCachedChristmasImage();
		if (cachedImage) return cachedImage;
		const lockPath = imagePath + '.lock';
		let lock: FileHandle | undefined;
		for (let i = 0; i < 120 && !lock; i++) {
			try {
				lock = await open(lockPath, 'wx');
			} catch {
				try {
					if (Date.now() - (await stat(lockPath)).mtimeMs > 120_000) {
						await unlink(lockPath);
						continue;
					}
				} catch {}
				const updatedCache = await getCachedChristmasImage();
				if (updatedCache) return updatedCache;
				await new Promise(resolve => setTimeout(resolve, 1_000));
			}
		}
		if (!lock) throw new Error('Timed out waiting for the Christmas progress image lock.');
		try {
			const image = await renderChristmasGoalImage(total);
			const timestamp = Date.now();
			const tempPath = imagePath + '.' + process.pid + '.tmp.png';
			await writeFile(tempPath, image);
			await rename(tempPath, imagePath);
			await writeFile(timestampPath, String(timestamp));
			memoryCache = { timestamp, image };
			return image;
		} finally {
			await lock.close();
			await unlink(lockPath);
		}
	})().finally(() => {
		activeGeneration = undefined;
	});
	return activeGeneration;
}
