const DOSSIER_RITE_GUARANTEE_KC = 100;
const DOSSIER_SCROLL_NAME = 'Chasm teleport scroll';
const DOSSIER_RITE_NAME = 'Rite of vile transference';

import { bsoOpenables } from '@/lib/bso/openables/bsoOpenables.js';

import type { IFarmingContract } from '@oldschoolgg/schemas';
import { Emoji, Events, formatOrdinal } from '@oldschoolgg/toolkit';
import { percentChance, randInt } from 'node-rng';
import {
	Bank,
	BrimstoneChest,
	BronzeHAMChest,
	Dossier,
	EItem,
	ElderHoard,
	EliteMimicTable,
	ElvenCrystalChest,
	EMonster,
	GemstoneBundle,
	GemstoneCore,
	GemstoneSatchel,
	GiantEggSacFull,
	GiantsFoundryOrePack,
	GrubbyChest,
	HallowedSackTable,
	Implings,
	IntricatePouch,
	IronHAMChest,
	type Item,
	type ItemBank,
	Items,
	itemID,
	LarransChest,
	LootTable,
	MasterMimicTable,
	Monsters,
	MoonKeyChest,
	MuddyChest,
	NestBoxEmpty,
	NestBoxRing,
	NestBoxSeeds,
	OgreCoffin,
	type OpenableOpenOptions,
	resolveItems,
	SeedPack,
	SilverHAMChest,
	SinisterChest,
	SteelHAMChest,
	VolcanicMineOrePack,
	ZombiePiratesLocker
} from 'oldschooljs';

import { ClueTiers } from '@/lib/clues/clueTiers.js';
import { clueHunterOutfit } from '@/lib/data/CollectionsExport.js';
import { shadeChestOpenables } from '@/lib/shadesKeys.js';
import { nestTable } from '@/lib/simulation/birdsNest.js';
import {
	BagFullOfGemsTable,
	BuildersSupplyCrateTable,
	CasketTable,
	CrystalChestTable,
	SpoilsOfWarTable
} from '@/lib/simulation/misc.js';
import { Farming } from '@/lib/skilling/skills/farming/index.js';

const CacheOfRunesTable = new LootTable()
	.add('Death rune', [1000, 1500], 2)
	.add('Blood rune', [1000, 1500], 2)
	.add('Soul rune', [1000, 1500], 2)
	.add('Death rune', [1800, 2400], 1)
	.add('Soul rune', [1800, 2400], 1)
	.add('Death rune', [1800, 2400], 1)
	.add(
		new LootTable().add('Death rune', [2800, 3600]).add('Soul rune', [2800, 3600]).add('Blood rune', [2800, 3600])
	);

const FrozenCacheTable = new LootTable()
	.tertiary(250, 'Ancient icon')
	.tertiary(500, 'Venator shard')
	.add('Ancient essence', [1970, 2060], 4)
	.add('Ancient essence', [540, 599], 10)
	.add('Chaos rune', 480, 5)
	.add('Rune platelegs', 3, 5)
	.add("Black d'hide body", 1, 5)
	.add('Fire rune', 1964, 5)
	.add('Cannonball', 666, 5)
	.add('Dragon plateskirt', 1, 5)
	.add('Torstol seed', 4, 5)
	.add('Coal', 163, 5)
	.add('Snapdragon seed', 5, 4)
	.add('Dragon platelegs', 2, 4)
	.add('Runite ore', 18, 3)
	.add('Grimy toadflax', 55, 3)
	.add('Limpwurt root', 21, 3)
	.add('Ranarr seed', 8, 3)
	.add('Silver ore', 101, 2)
	.add('Spirit seed', 1, 2)
	.add('Rune sword');

const BaleOfFlax = new LootTable().add('Flax', 25);

export interface OpenArgs {
	quantity: number;
	user: MUser;
	self: UnifiedOpenable;
	totalLeaguesPoints: number;
	rng: RNGProvider;
	openedCountOffset?: number;
	previousLoot?: Bank;
}

export interface UnifiedOpenable {
	name: string;
	id: number;
	openedItem: Item;
	output:
		| LootTable
		| ((args: OpenArgs) => Promise<{
				bank: Bank;
				message?: string;
		  }>);
	emoji?: string;
	aliases: string[];
	allItems: number[];
	isMysteryBox?: boolean;
	smokeyApplies?: boolean;
	excludeLootFromBoxes?: boolean;
	excludeFromOpenAll?: true;
	alwaysConfirm?: boolean;
	extraCostPerOpen?: Bank;
	trickableItems?: number[];
	canOpenUntil?: (args: { user: MUser; item: Item }) => true | string;
}

const clueItemsToNotifyOf = resolveItems([
	'3rd age range coif',
	'3rd age range top',
	'3rd age range legs',
	'3rd age vambraces',
	'3rd age robe top',
	'3rd age robe',
	'3rd age mage hat',
	'3rd age amulet',
	'3rd age plateskirt',
	'3rd age platelegs',
	'3rd age platebody',
	'3rd age full helmet',
	'3rd age kiteshield',
	'3rd age longsword',
	'3rd age wand',
	'3rd age cloak',
	'3rd age bow',
	'3rd age pickaxe',
	'3rd age axe',
	'3rd age druidic robe bottoms',
	'3rd age druidic robe top',
	'3rd age druidic staff',
	'3rd age druidic cloak'
])
	.concat(ClueTiers.filter(i => Boolean(i.milestoneReward)).map(i => i.milestoneReward!.itemReward))
	.concat(
		resolveItems([
			'Dwarven blessing',
			'First age tiara',
			'First age amulet',
			'First age cape',
			'First age bracelet',
			'First age ring',
			'First age robe bottom',
			'First age robe top'
		])
	);

const clueOpenables: UnifiedOpenable[] = [];
for (const clueTier of ClueTiers) {
	const casketItem = Items.getOrThrow(clueTier.id);
	clueOpenables.push({
		name: casketItem.name,
		id: casketItem.id,
		openedItem: casketItem,
		aliases: [clueTier.name.toLowerCase()],
		output: async ({ quantity, user, self, rng }) => {
			const clueTier = ClueTiers.find(c => c.id === self.id)!;

			// BSO Clue roll code:
			const includeBuggedRolls = true;

			const loot = new Bank();
			const hasCHEquipped = user.hasEquippedOrInBank(clueHunterOutfit, 'every');
			let totalRolls = 0;
			for (let i = 0; i < quantity; i++) {
				// Calculate rolls, including bonus rolls (average 2 rolls total per casket):
				const rolls = randInt(1, 3);
				totalRolls += rolls;
				if (clueTier.name === 'Master' && percentChance(hasCHEquipped ? 3.5 : 1.5)) {
					loot.add('Clue scroll (grandmaster)');
				}
			}
			// Roll loot, and calculate how many bonus rolls were received:
			clueTier.table.roll(includeBuggedRolls ? totalRolls + quantity : totalRolls, {
				targetBank: loot,
				cl: user.cl
			});
			const extraClueRolls = totalRolls - quantity;

			let mimicNumber = 0;
			if (clueTier.mimicChance) {
				const table = clueTier.name === 'Master' ? MasterMimicTable : EliteMimicTable;
				for (let i = 0; i < quantity; i++) {
					if (rng.roll(clueTier.mimicChance)) {
						loot.add(table.roll());
						mimicNumber++;
					}
				}
			}

			let message = `${quantity}x ${clueTier.name} Clue Casket${quantity > 1 ? 's' : ''} ${
				mimicNumber > 0 ? `with ${mimicNumber} mimic${mimicNumber > 1 ? 's' : ''}` : ''
			}`;
			if (extraClueRolls > 0) {
				message += `${mimicNumber ? ' ' : ''}${extraClueRolls} extra rolls`;
			}

			const stats = await user.fetchStats();
			const nthCasket = ((stats.openable_scores as ItemBank)[clueTier.id] ?? 0) + quantity;

			let gotMilestoneReward = false;
			// If this tier has a milestone reward, and their new score meets the req, and
			// they don't own it already, add it to the loot.
			if (
				clueTier.milestoneReward &&
				nthCasket >= clueTier.milestoneReward.scoreNeeded &&
				user.allItemsOwned.amount(clueTier.milestoneReward.itemReward) === 0
			) {
				await user.addItemsToBank({
					items: new Bank().add(clueTier.milestoneReward.itemReward),
					collectionLog: true
				});
				gotMilestoneReward = true;
			}

			// Here we check if the loot has any ultra-rares (3rd age, gilded, bloodhound),
			// and send a notification if they got one.
			const announcedLoot = loot.filter(i => clueItemsToNotifyOf.includes(i.id));
			if (gotMilestoneReward) {
				announcedLoot.add(clueTier.milestoneReward?.itemReward);
			}
			if (announcedLoot.length > 0) {
				globalClient.emit(
					Events.ServerNotification,
					`**${user.badgedUsername}'s** minion, ${user.minionName}, just opened their ${formatOrdinal(
						nthCasket
					)} ${clueTier.name} casket and received **${announcedLoot}**!`
				);
			}

			if (loot.length === 0) {
				return { bank: loot };
			}

			if (mimicNumber > 0) {
				await user.incrementKC(EMonster.MIMIC, mimicNumber);
			}

			return { bank: loot, message };
		},
		emoji: Emoji.Casket,
		allItems: clueTier.allItems,
		trickableItems: clueTier.trickableItems
	});
}

const masterClue = clueOpenables.find(c => c.name === 'Reward casket (master)');
masterClue!.allItems.push(itemID('Clue scroll (grandmaster)'));

const osjsOpenables: UnifiedOpenable[] = [
	{
		name: 'Brimstone chest',
		id: 23_083,
		openedItem: Items.getOrThrow(23_083),
		aliases: ['brimstone chest', 'brimstone'],
		output: async (
			args: OpenArgs
		): Promise<{
			bank: Bank;
		}> => {
			const fishLvl = args.user.skillsAsLevels.fishing;
			const brimstoneOptions: OpenableOpenOptions = {
				fishLvl
			};
			const openLoot: Bank = BrimstoneChest.open(args.quantity, brimstoneOptions);

			return { bank: openLoot };
		},
		allItems: BrimstoneChest.table.allItems
	},
	{
		name: 'Elven crystal chest',
		id: 23_951,
		openedItem: Items.getOrThrow(23_951),
		aliases: ['elven crystal chest', 'elven chest', 'enhanced', 'enhanced crystal chest', 'elven chest', 'elven'],
		output: ElvenCrystalChest.table,
		allItems: ElvenCrystalChest.table.allItems
	},
	{
		name: 'Giant egg sac(full)',
		id: 23_517,
		openedItem: Items.getOrThrow(23_517),
		aliases: ['giant egg sac(full)', 'giant egg sac full'],
		output: GiantEggSacFull.table,
		allItems: GiantEggSacFull.table.allItems
	},
	{
		name: 'Grubby chest',
		id: 23_499,
		openedItem: Items.getOrThrow(23_499),
		aliases: ['grubby chest', 'grubby'],
		output: GrubbyChest.table,
		allItems: GrubbyChest.table.allItems
	},
	{
		name: 'Bronze HAM chest',
		id: 8867,
		openedItem: Items.getOrThrow(8867),
		aliases: ['bronze', 'bronze ham chest', 'bronze chest'],
		output: BronzeHAMChest.table,
		allItems: BronzeHAMChest.table.allItems
	},
	{
		name: 'Iron HAM chest',
		id: 8869,
		openedItem: Items.getOrThrow(8869),
		aliases: ['iron', 'iron ham chest', 'iron chest'],
		output: IronHAMChest.table,
		allItems: IronHAMChest.table.allItems
	},
	{
		name: 'Silver HAM chest',
		id: 8868,
		openedItem: Items.getOrThrow(8868),
		aliases: ['silver', 'silver ham chest', 'silver chest'],
		output: SilverHAMChest.table,
		allItems: SilverHAMChest.table.allItems
	},
	{
		name: 'Steel HAM chest',
		id: 8866,
		openedItem: Items.getOrThrow(8866),
		aliases: ['steel', 'steel ham chest', 'steel chest'],
		output: SteelHAMChest.table,
		allItems: SteelHAMChest.table.allItems
	},
	{
		name: "Larran's chest",
		id: 23_490,
		openedItem: Items.getOrThrow(23_490),
		aliases: [
			'larran big chest',
			'larrans big chest',
			"larran's big chest",
			"larran's small chest",
			'larran small chest',
			'larrans small chest',
			"larran's small chest"
		],
		output: async (
			args: OpenArgs
		): Promise<{
			bank: Bank;
		}> => {
			const fishLvl = args.user.skillsAsLevels.fishing;
			const larransOptions: OpenableOpenOptions = {
				fishLvl,
				chestSize: 'big'
			};
			const openLoot: Bank = LarransChest.open(args.quantity, larransOptions);

			return { bank: openLoot };
		},
		allItems: LarransChest.table.allItems
	},
	{
		name: 'Muddy chest',
		id: 991,
		openedItem: Items.getOrThrow(991),
		aliases: ['muddy chest', 'muddy'],
		output: MuddyChest.table,
		allItems: MuddyChest.table.allItems
	},
	{
		name: 'Nest box (empty)',
		id: 12_792,
		openedItem: Items.getOrThrow(12_792),
		aliases: ['nest box (empty)', 'empty nest box', 'nest box empty'],
		output: NestBoxEmpty.table,
		allItems: NestBoxEmpty.table.allItems
	},
	{
		name: 'Nest box (ring)',
		id: 12_794,
		openedItem: Items.getOrThrow(12_794),
		aliases: ['nest box (ring)', 'ring nest box', 'nest box ring'],
		output: NestBoxRing.table,
		allItems: NestBoxRing.table.allItems
	},
	{
		name: 'Nest box (seeds)',
		id: 12_793,
		openedItem: Items.getOrThrow(12_793),
		aliases: ['nest box (seeds)', 'seeds nest box', 'nest box seeds', 'seed nest box'],
		output: NestBoxSeeds.table,
		allItems: NestBoxSeeds.table.allItems
	},
	{
		name: 'Bird nest',
		id: 5070,
		openedItem: Items.getOrThrow(5070),
		aliases: ['bird nest', 'nest'],
		output: nestTable,
		allItems: nestTable.allItems
	},
	{
		name: 'Amylase pack',
		id: 12641,
		openedItem: Items.getOrThrow(12641),
		aliases: ['amylase pack', 'amylase'],
		output: new LootTable().every('Amylase crystal', 100),
		allItems: resolveItems(['Amylase crystal'])
	},
	{
		name: 'Ogre coffin',
		id: 4850,
		openedItem: Items.getOrThrow(4850),
		aliases: ['ogre coffin', 'ogre chest', 'ogre coffin chest'],
		output: OgreCoffin.table,
		allItems: OgreCoffin.table.allItems
	},
	{
		name: 'Seed pack',
		id: 22_993,
		openedItem: Items.getOrThrow(22_993),
		aliases: ['seed pack', 'sp'],
		output: async (
			args: OpenArgs
		): Promise<{
			bank: Bank;
			message?: string;
		}> => {
			const { plantTier } =
				(args.user.user.minion_farmingContract as IFarmingContract | null) ?? Farming.defaultFarmingContract;
			const openLoot = new Bank();
			for (let i = 0; i < args.quantity; i++) {
				openLoot.add(Farming.openSeedPack(plantTier));
			}
			return { bank: openLoot };
		},
		allItems: SeedPack.table.allItems
	},
	{
		name: 'Sinister chest',
		id: 993,
		openedItem: Items.getOrThrow(993),
		aliases: ['sinister chest', 'sinister'],
		output: SinisterChest.table,
		allItems: SinisterChest.table.allItems
	},
	{
		name: "Ore pack (Giant's Foundry)",
		id: 27_019,
		openedItem: Items.getOrThrow(27_019),
		aliases: ["ore pack (giant's foundry)", 'giants', 'foundry', 'giants foundry'],
		output: GiantsFoundryOrePack.table,
		allItems: GiantsFoundryOrePack.table.allItems
	},
	{
		name: 'Ore pack (Volcanic Mine)',
		id: 27_693,
		openedItem: Items.getOrThrow(27_693),
		aliases: ['ore pack (volcanic mine)', 'volcanic', 'volcanic mine'],
		output: VolcanicMineOrePack.table,
		allItems: VolcanicMineOrePack.table.allItems
	},
	{
		name: 'Dossier',
		id: EItem.DOSSIER,
		openedItem: Items.getOrThrow(EItem.DOSSIER),
		aliases: ['dossier'],
		canOpenUntil: ({ user, item }) => {
			if (item.name !== DOSSIER_RITE_NAME || !hasDossierRiteAvailable(user)) {
				return true;
			}

			return `You can't open until ${DOSSIER_RITE_NAME}, because you already have one in your bank.`;
		},
		output: async ({ quantity, user, rng, openedCountOffset = 0, previousLoot }) => {
			const loot = new Bank();
			if (quantity <= 0) {
				return { bank: loot };
			}

			const yamaKC = openedCountOffset === 0 ? await user.getKC(Monsters.Yama.id) : 0;

			const hasRiteAvailable = hasDossierRiteAvailable(user, previousLoot);
			const shouldGuaranteeRite =
				yamaKC >= DOSSIER_RITE_GUARANTEE_KC && !hasRiteAvailable && openedCountOffset === 0;

			let rollsFromTable = quantity;
			if (shouldGuaranteeRite) {
				rollsFromTable--;
				loot.add(DOSSIER_RITE_NAME, 1);
			}

			if (rollsFromTable > 0) {
				loot.add(Dossier.table.roll(rollsFromTable));
			}

			const ritesRolled = loot.amount(DOSSIER_RITE_NAME);
			if (ritesRolled > 0) {
				const maxRitesAllowed = hasRiteAvailable ? 0 : 1;
				const ritesToReplace = Math.max(0, ritesRolled - maxRitesAllowed);
				replaceDossierRiteWithScrolls({ loot, rng, ritesToReplace });
			}

			return { bank: loot };
		},
		allItems: Dossier.table.allItems
	},
	{
		name: 'Intricate pouch',
		id: 26_908,
		openedItem: Items.getOrThrow(26_908),
		aliases: ['intricate pouch', 'intricate'],
		output: IntricatePouch.table,
		allItems: IntricatePouch.table.allItems
	},
	{
		name: "Zombie Pirate's Locker",
		id: EItem.ZOMBIE_PIRATE_KEY,
		openedItem: Items.getOrThrow('Zombie pirate key'),
		aliases: ['zombie pirate key', 'zombie pirate locker', 'pirate locker'],
		output: ZombiePiratesLocker.table,
		allItems: ZombiePiratesLocker.table.allItems
	},
	{
		name: 'Gemstone Bundle',
		id: 75_022,
		openedItem: Items.getOrThrow('Gemstone bundle'),
		aliases: ['gemstone bundle', 'gem bundle'],
		output: GemstoneBundle.table,
		allItems: GemstoneBundle.table.allItems
	},
	{
		name: 'Gemstone Satchel',
		id: 75_023,
		openedItem: Items.getOrThrow('Gemstone satchel'),
		aliases: ['gemstone satchel', 'gem satchel'],
		output: GemstoneSatchel.table,
		allItems: GemstoneSatchel.table.allItems
	},
	{
		name: 'Gemstone Core',
		id: 75_024,
		openedItem: Items.getOrThrow('Gemstone core'),
		aliases: ['gemstone core', 'gem core'],
		output: GemstoneCore.table,
		allItems: GemstoneCore.table.allItems
	},
	{
		name: 'Elder Cache',
		id: 75_043,
		openedItem: Items.getOrThrow('Elder sigil'),
		aliases: ['elder cache', 'elder sigil'],
		output: ElderHoard.table,
		allItems: ElderHoard.table.allItems
	}
];

for (const impling of Implings) {
	osjsOpenables.push({
		name: impling.name,
		id: impling.id,
		openedItem: Items.getOrThrow(impling.id),
		aliases: [...impling.aliases, `${impling.name} jar`],
		output: impling.table,
		allItems: impling.table.allItems
	});
}

export const allOpenables: UnifiedOpenable[] = [
	{
		name: 'Birthday present',
		id: 11_918,
		openedItem: Items.getOrThrow(11_918),
		aliases: ['present', 'birthday present'],
		output: new LootTable().oneIn(10, 'War ship').every('Slice of birthday cake'),
		emoji: '<:birthdayPresent:680041979710668880>',
		allItems: resolveItems(['War ship', 'Slice of birthday cake'])
	},
	{
		name: 'Casket',
		id: 405,
		openedItem: Items.getOrThrow(405),
		aliases: ['casket'],
		output: CasketTable,
		emoji: Emoji.Casket,
		allItems: CasketTable.allItems
	},
	{
		name: 'Crystal chest',
		id: 989,
		openedItem: Items.getOrThrow(989),
		aliases: ['crystal chest'],
		output: CrystalChestTable,
		allItems: CrystalChestTable.allItems
	},
	{
		name: 'Chest (moon key)',
		id: itemID('Moon key'),
		openedItem: Items.getOrThrow('Moon key'),
		aliases: ['moon key chest', 'moon key'],
		output: async ({ quantity }) => ({ bank: MoonKeyChest.open(quantity, {}) }),
		allItems: MoonKeyChest.allItems
	},
	{
		name: 'Builders supply crate',
		id: 24_884,
		openedItem: Items.getOrThrow('Builders supply crate'),
		aliases: ['builders supply crate'],
		output: BuildersSupplyCrateTable,
		allItems: BuildersSupplyCrateTable.allItems
	},
	{
		name: 'Hallowed sack',
		id: 24_946,
		openedItem: Items.getOrThrow('Hallowed sack'),
		aliases: ['hallowed sack', 'hallow sack'],
		output: HallowedSackTable,
		allItems: HallowedSackTable.allItems
	},
	{
		name: 'Infernal eel',
		id: 21_293,
		openedItem: Items.getOrThrow('Infernal eel'),
		aliases: ['infernal eel'],
		output: new LootTable()
			.add('Tokkul', [14, 20], 86)
			.add('Lava scale shard', [1, 5], 8)
			.add('Onyx bolt tips', 1, 6),
		emoji: Emoji.Casket,
		allItems: resolveItems(['Tokkul', 'Lava scale shard', 'Onyx bolt tips'])
	},
	{
		name: 'Scaly blue dragonhide',
		id: 27_897,
		openedItem: Items.getOrThrow('Scaly blue dragonhide'),
		aliases: ['Scaly blue dragonhide'],
		output: new LootTable().add('Blue dragon scale', 50),
		emoji: Emoji.Casket,
		allItems: resolveItems(['Blue dragon scale'])
	},
	{
		name: 'Spoils of war',
		id: itemID('Spoils of war'),
		openedItem: Items.getOrThrow('Spoils of war'),
		aliases: ['Spoils of war'],
		output: SpoilsOfWarTable,
		allItems: SpoilsOfWarTable.allItems
	},
	{
		name: 'Bag full of gems',
		id: itemID('Bag full of gems'),
		openedItem: Items.getOrThrow('Bag full of gems'),
		aliases: ['bag full of gems', 'gem bag'],
		output: BagFullOfGemsTable,
		allItems: BagFullOfGemsTable.allItems
	},
	{
		name: 'Cache of runes',
		id: itemID('Cache of runes'),
		openedItem: Items.getOrThrow('Cache of runes'),
		aliases: ['cache of runes'],
		output: CacheOfRunesTable,
		allItems: CacheOfRunesTable.allItems
	},
	{
		name: 'Frozen cache',
		id: itemID('Frozen cache'),
		openedItem: Items.getOrThrow('Frozen cache'),
		aliases: ['frozen cache'],
		output: FrozenCacheTable,
		allItems: FrozenCacheTable.allItems
	},
	{
		name: 'Bale of flax',
		id: itemID('Bale of flax'),
		openedItem: Items.getOrThrow('Bale of flax'),
		aliases: ['bale of flax', 'flax bale', 'bale flax'],
		output: BaleOfFlax,
		allItems: BaleOfFlax.allItems
	},
	...clueOpenables,
	...osjsOpenables,
	...bsoOpenables,
	...shadeChestOpenables
];

for (const openable of allOpenables) {
	openable.aliases.push(openable.openedItem.name);
	openable.aliases.push(openable.id.toString());
	for (const [alias, iId] of Items.itemNameMap.entries()) {
		if (iId === openable.id) {
			openable.aliases.push(alias);
		}
	}
	openable.aliases = [...new Set(openable.aliases)];
}

export const allOpenablesIDs = new Set(allOpenables.map(i => i.id));

export function getOpenableLoot({
	openable,
	quantity,
	user,
	totalLeaguesPoints,
	rng,
	openedCountOffset,
	previousLoot
}: {
	openable: UnifiedOpenable;
	quantity: number;
	user: MUser;
	totalLeaguesPoints: number;
	rng: RNGProvider;
	openedCountOffset?: number;
	previousLoot?: Bank;
}) {
	return openable.output instanceof LootTable
		? { bank: openable.output.roll(quantity), message: null }
		: openable.output({ user, self: openable, quantity, totalLeaguesPoints, rng, openedCountOffset, previousLoot });
}

function hasDossierRiteAvailable(user: MUser, previousLoot?: Bank): boolean {
	return user.owns(DOSSIER_RITE_NAME) || Boolean(previousLoot?.has(DOSSIER_RITE_NAME));
}

function replaceDossierRiteWithScrolls({
	loot,
	rng,
	ritesToReplace
}: {
	loot: Bank;
	rng: RNGProvider;
	ritesToReplace: number;
}) {
	if (ritesToReplace <= 0) {
		return;
	}

	loot.remove(DOSSIER_RITE_NAME, ritesToReplace);
	for (let i = 0; i < ritesToReplace; i++) {
		loot.add(DOSSIER_SCROLL_NAME, rng.randInt(15, 18));
	}
}
