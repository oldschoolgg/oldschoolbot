import { christmasDayRewards, getUserChristmas, setUserChristmas } from '@/lib/bso/christmas2026.js';
import {
	defaultIslandContributions,
	defaultIslandUpgrades,
	defaultLastCollected,
	defaultMaintenanceTimestamps,
	type IslandUpgradeTiers,
	type UpgradeCategory
} from '@/lib/bso/commands/islandUpgrades.js';
import { elderRequiredClueCLItems, elderSherlockItems } from '@/lib/bso/elderClueRequirements.js';
import { ignecarusBISGear } from '@/lib/bso/gear/ignecarusGear.js';
import { type Nursery, TameSpeciesID, tameFeedableItems } from '@/lib/bso/tames/tames.js';

import { EmbedBuilder, userMention } from '@oldschoolgg/discord';
import { noOp, stringMatches, Time, uniqueArr } from '@oldschoolgg/toolkit';
import {
	Bank,
	convertLVLtoXP,
	type ItemBank,
	ItemGroups,
	Items,
	itemID,
	MAX_INT_JAVA,
	resolveItems
} from 'oldschooljs';

import { xp_gains_skill_enum } from '@/prisma/main.js';
import {
	bitfieldCanUserManipulate,
	changeBitFieldForUser,
	getBitFieldData,
	listBitFields
} from '@/lib/bitFieldUtils.js';
import { allStashUnitsFlat, allStashUnitTiers } from '@/lib/clues/stashUnits.js';
import { CombatAchievements } from '@/lib/combat_achievements/combatAchievements.js';
import { BitField, BitFieldData, globalConfig, MAX_LEVEL, MAX_XP } from '@/lib/constants.js';
import { expertCapesCL, spiritAnglerOutfit } from '@/lib/data/CollectionsExport.js';
import { Eatables } from '@/lib/data/eatables.js';
import { TOBMaxMageGear, TOBMaxMeleeGear, TOBMaxRangeGear } from '@/lib/data/tob.js';
import { effectiveMonsters } from '@/lib/minions/data/killableMonsters/index.js';
import potions from '@/lib/minions/data/potions.js';
import { MAX_QP, quests } from '@/lib/minions/data/quests.js';
import { allOpenables } from '@/lib/openables.js';
import { Minigames } from '@/lib/settings/minigames.js';
import { Farming } from '@/lib/skilling/skills/farming/index.js';
import {
	farmingPatchNames,
	getFarmingKeyFromName,
	userGrowingProgressStr
} from '@/lib/skilling/skills/farming/utils/farmingHelpers.js';
import { getFarmingInfoFromUser } from '@/lib/skilling/skills/farming/utils/getFarmingInfo.js';
import { Skills } from '@/lib/skilling/skills/index.js';
import { slayerMasterChoices } from '@/lib/slayer/constants.js';
import { slayerMasters } from '@/lib/slayer/slayerMasters.js';
import { SlayerRewardsShop } from '@/lib/slayer/slayerUnlocks.js';
import { allSlayerMonsters } from '@/lib/slayer/tasks/index.js';
import { Gear } from '@/lib/structures/Gear.js';
import type { SafeUserUpdateInput } from '@/lib/user/update.js';
import { parseStringBank } from '@/lib/util/parseStringBank.js';
import { fetchBingosThatUserIsInvolvedIn } from '@/mahoji/commands/bingo.js';
import { gearViewCommand } from '@/mahoji/lib/abstracted_commands/gearCommands.js';
import { getPOH } from '@/mahoji/lib/abstracted_commands/pohCommand.js';
import { allUsableItems } from '@/mahoji/lib/abstracted_commands/useCommand.js';
import { BingoManager } from '@/mahoji/lib/bingo/BingoManager.js';

export function getMaxUserValues(): SafeUserUpdateInput {
	const updates: SafeUserUpdateInput = {};
	for (const skill of Object.values(xp_gains_skill_enum)) {
		updates[`skills_${skill}`] = convertLVLtoXP(MAX_LEVEL);
	}
	return {
		minion_hasBought: true,
		QP: MAX_QP,
		slayer_points: 50_000,
		nmz_points: 50_000,
		volcanic_mine_points: 500_000,
		carpenter_points: 5_000_000,
		zeal_tokens: 500_000,
		lms_points: 500_000,
		slayer_unlocks: SlayerRewardsShop.map(i => i.id),
		...updates
	};
}

export async function giveMaxStats(user: MUser) {
	return user.update(getMaxUserValues());
}

const coloMelee = new Gear();
for (const gear of Items.resolveItems([
	'Torva full helm',
	'Infernal cape',
	'Amulet of blood fury',
	'Torva platebody',
	'Torva platelegs',
	'Primordial boots',
	'Ultor ring',
	'Scythe of vitur'
])) {
	coloMelee.equip(Items.getOrThrow(gear));
}

const coloRange = new Gear();
for (const gear of Items.resolveItems([
	"Dizana's quiver",
	'Masori mask (f)',
	'Necklace of anguish',
	'Masori body (f)',
	'Masori chaps (f)',
	'Pegasian boots',
	'Venator ring',
	'Dragon arrow',
	'Twisted bow'
])) {
	coloRange.equip(Items.getOrThrow(gear));
}

const islandMelee = new Gear();
for (const gear of Items.resolveItems([
	'Empyrean greathelm',
	'Empyrean greatplate',
	'Empyrean greatgreaves',
	'Empyrean greatgauntlets',
	'Empyrean greatsabaton',
	'Dragonbane glaive',
	'Dragonbane aegis',
	'Searcrown band',
	"Brawler's hook necklace",
	'TzKal cape'
])) {
	islandMelee.equip(Items.getOrThrow(gear));
}

const islandRange = new Gear();
for (const gear of Items.resolveItems([
	'Gorajan archer helmet',
	'Gorajan archer top',
	'Gorajan archer legs',
	'Gorajan archer gloves',
	'Gorajan archer boots',
	'Elderflame bow',
	'Elderflame arrow',
	'Ring of piercing (i)',
	'Farsight snapshot necklace',
	'Tidal collector (i)'
])) {
	islandRange.equip(Items.getOrThrow(gear));
}

const islandMage = new Gear();
for (const gear of Items.resolveItems([
	'Gorajan occult helmet',
	'Gorajan occult top',
	'Gorajan occult legs',
	'Gorajan occult gloves',
	'Gorajan occult boots',
	'Void staff',
	'Abyssal tome',
	'Spellbound ring (i)',
	'Arcane blast necklace',
	'Vasa cloak'
])) {
	islandMage.equip(Items.getOrThrow(gear));
}

const gearPresets = [
	{
		name: 'ToB',
		melee: TOBMaxMeleeGear,
		mage: TOBMaxMageGear,
		range: TOBMaxRangeGear
	},
	{
		name: 'Colosseum',
		melee: coloMelee,
		range: coloRange,
		mage: coloRange
	},
	{
		name: 'Island',
		melee: islandMelee,
		range: islandRange,
		mage: islandMage
	}
];

const ALL_ISLAND_CATEGORIES: UpgradeCategory[] = [
	'boss',
	'megaboss',
	'minigame',
	'gathering',
	'prismare',
	'conduit',
	'logistics',
	'fishing',
	'mining',
	'woodcutting',
	'divination',
	'farming'
];

async function maxTameForUser(user: MUser): Promise<string> {
	const newNursery: Nursery = {
		egg: null,
		eggsHatched: 5,
		hasFuel: false
	};
	await user.update({ nursery: newNursery });

	const fedBank = new Bank();
	for (const feedable of tameFeedableItems) {
		if (feedable.tameSpeciesCanBeFedThis.includes(TameSpeciesID.Igne)) {
			fedBank.add(feedable.item.id);
		}
	}

	const tames = await prisma.tame.findMany({ where: { user_id: user.id } });
	let igneTame = tames.find(t => t.species_id === TameSpeciesID.Igne);

	if (igneTame) {
		await prisma.tame.update({
			where: { id: igneTame.id },
			data: {
				growth_stage: 'adult',
				growth_percent: 100,
				equipped_primary: itemID('Gorajan igne claws'),
				equipped_armor: itemID('Gorajan igne armor'),
				fed_items: fedBank.toJSON(),
				max_combat_level: 100,
				max_artisan_level: 100,
				max_support_level: 100,
				max_gatherer_level: 100
			}
		});
	} else {
		igneTame = await prisma.tame.create({
			data: {
				user_id: user.id,
				species_id: TameSpeciesID.Igne,
				growth_stage: 'adult',
				growth_percent: 100,
				species_variant: 1,
				max_total_loot: {},
				fed_items: fedBank.toJSON(),
				equipped_primary: itemID('Gorajan igne claws'),
				equipped_armor: itemID('Gorajan igne armor'),
				max_combat_level: 100,
				max_artisan_level: 100,
				max_support_level: 100,
				max_gatherer_level: 100,
				nickname: 'Igne'
			}
		});
	}

	await user.update({ selected_tame: igneTame.id });
	return `Nursery built and Igne Tame (ID: ${igneTame.id}) fully maxed.`;
}

async function maxIslandUpgrades(user: MUser): Promise<string> {
	const maxedUpgrades: IslandUpgradeTiers = {
		boss: 5,
		megaboss: 5,
		minigame: 5,
		gathering: 5,
		prismare: 5,
		conduit: 5,
		logistics: 5,
		fishing: 5,
		mining: 5,
		woodcutting: 5,
		divination: 5,
		farming: 5
	};
	const maintainedAll: Record<string, number> = {};
	const now = Date.now();
	for (const cat of ALL_ISLAND_CATEGORIES) {
		maintainedAll[cat] = now;
	}
	await user.update({
		island_upgrades: {
			...maxedUpgrades,
			contributions: defaultIslandContributions,
			maintenance: maintainedAll,
			assignment: null,
			lastCollected: defaultLastCollected,
			lifetimeCollected: {}
		} as any
	});
	return 'Fully maintained and upgraded all Verdant camps.';
}

async function resetIslandUpgrades(user: MUser): Promise<string> {
	await user.update({
		island_upgrades: {
			...defaultIslandUpgrades,
			contributions: defaultIslandContributions,
			maintenance: defaultMaintenanceTimestamps,
			assignment: null,
			lastCollected: defaultLastCollected,
			lifetimeCollected: {}
		} as any
	});
	return 'Reset all Verdant Island upgrades, contributions, maintenance timestamps, and assignments to default.';
}

const islandPreset = new Bank();
for (const itemName of [
	'Crystalline ore',
	'Dense crystal shard',
	'Gem infused ore',
	'Celestyte',
	'Starfire agate',
	'Verdantyte',
	'Oneiryte',
	'Firaxyte',
	'Prismare',
	'Verdant logs',
	'Ancient cap',
	'Colossal stem',
	'Living bark',
	'Ancient verdant logs',
	'Verdant plank',
	'Ancient verdant plank',
	'Crystalline plank',
	'Myconid plank',
	'Sentinel core',
	'Starfire bow (u)',
	'Verdant heart',
	'Prolific twine',
	'Primordial heartstring',
	'Primordial spine',
	'Primordial scales',
	'Primordial bones',
	'Sacrilegious flask',
	'Forsaken tear',
	'Shattered pendant',
	'Celestial flame',
	'Elder scroll piece',
	'Elder sigil fragment (1)',
	'Elder sigil fragment (2)',
	'Elder sigil fragment (3)',
	'Elder sigil',
	'Empyrean shards',
	'Elderflame catalyst',
	'Elderflame arrow',
	'Elderflame arrowtips',
	'Elder mimic casket',
	'Elder mimic casket (locked)',
	'Prismare ring (u)',
	'Prismare ring',
	'Starfire bow',
	'Elderflame bow',
	'Dragonbane glaive',
	'Dragonbane aegis',
	'Celestial pendant',
	'Vitrolic curse',
	'Searcrown band',
	'Empyrean greathelm',
	'Empyrean greatplate',
	'Empyrean greatgreaves',
	'Empyrean greatgauntlets',
	'Empyrean greatsabaton',
	"Combatant's cape",
	'Brimstone spore',
	'Diluted brimstone',
	'Ignilace seed',
	'Ignilace',
	'Korulsi seed',
	'Grimy korulsi',
	'Korulsi',
	'Athelas seed',
	'Athelas',
	'Spirit weed seed',
	'Spirit weed',
	'Avocado seed',
	'Avocado',
	'Mango seed',
	'Mango',
	'Lychee seed',
	'Lychee',
	'Advax berry seed',
	'Advax berry',
	'Grand crystal acorn',
	'Mysterious seed',
	'Ivy seed',
	'Heat res. brew',
	'Heat res. restore',
	'Heat res. vial',
	'Enhanced super restore',
	'Enhanced saradomin brew',
	'Enhanced stamina potion',
	'Enhanced divine water',
	'Brimstone elixir',
	"Dragon's fury",
	'Divination potion',
	'Super combat potion(4)',
	'Gemstone bundle',
	'Gemstone satchel',
	'Gemstone core',
	'Orylin',
	'Orrodin',
	'Sedryn',
	'Bamyr',
	'Dwarven bar',
	'Sun-metal bar',
	'Dark animica',
	'Gorajan shards'
]) {
	islandPreset.add(itemName, 1_000_000);
}
islandPreset.add('Coins', 1_000_000_000_000);

async function maxIslandAccount(user: MUser): Promise<string> {
	const tameResult = await maxTameForUser(user);
	const upgradeResult = await maxIslandUpgrades(user);

	await user.updateGear([
		{ setup: 'melee', gear: islandMelee.raw() },
		{ setup: 'range', gear: islandRange.raw() },
		{ setup: 'mage', gear: islandMage.raw() }
	]);

	await user.addItemsToBank({ items: islandPreset });

	return `**Verdant Island Fully Maxed!**
- ${tameResult}
- ${upgradeResult}
- **Gear:** Equipped BiS Melee, Range, and Mage.
- **Bank:** Spawned 1M of all Island materials and 1T coins!`;
}

const thingsToReset = [
	{
		name: 'Christmas',
		run: async (user: MUser) => {
			const collectionLog = user.cl.toJSON();
			// The 2026 event items occupy this range in customItems/christmas2026.ts.
			for (let id = 74_100; id <= 74_124; id++) delete collectionLog[id];
			for (const reward of christmasDayRewards) delete collectionLog[itemID(reward.item)];
			await user.rawUpdate({ data: { christmas_2026: {} as any, collectionLogBank: collectionLog } });
			return 'Reset your Christmas 2026 data and collection log items.';
		}
	},
	{
		name: 'Everything/All',
		run: async (user: MUser) => {
			await prisma.slayerTask.deleteMany({ where: { user_id: user.id } }).catch(noOp);
			await prisma.activity.deleteMany({ where: { user_id: BigInt(user.id) } }).catch(noOp);
			await prisma.commandUsage.deleteMany({ where: { user_id: BigInt(user.id) } }).catch(noOp);
			await prisma.gearPreset.deleteMany({ where: { user_id: user.id } }).catch(noOp);
			await prisma.giveaway.deleteMany({ where: { user_id: user.id } }).catch(noOp);
			await prisma.lastManStandingGame.deleteMany({ where: { user_id: BigInt(user.id) } }).catch(noOp);
			await prisma.minigame.deleteMany({ where: { user_id: user.id } }).catch(noOp);
			await prisma.playerOwnedHouse.deleteMany({ where: { user_id: user.id } }).catch(noOp);
			await prisma.user.deleteMany({ where: { id: user.id } }).catch(noOp);
			return 'Reset all your data.';
		}
	},
	{
		name: 'Bank',
		run: async (user: MUser) => {
			await prisma.user.update({
				where: {
					id: user.id
				},
				data: {
					bank: {}
				}
			});
			return 'Reset your bank.';
		}
	},
	{
		name: 'Island Upgrades',
		run: async (user: MUser) => {
			return resetIslandUpgrades(user);
		}
	}
];

const allSkillsChoice = {
	name: 'All skills',
	value: 'all'
};
const skillChoices = Object.values(Skills).map(skill => ({
	name: skill.name,
	value: skill.id
}));

async function setMinigameKC(user: MUser, _minigame: string, kc: number) {
	const minigame = Minigames.find(m => m.column === _minigame.toLowerCase());
	if (!minigame) return 'No kc set because invalid minigame.';
	await prisma.minigame.update({
		where: {
			user_id: user.id
		},
		data: {
			[minigame.column]: kc
		}
	});
	return `Set your ${minigame.name} KC to ${kc}.`;
}

async function setXP(user: MUser, skillName: string, xp: number) {
	if (stringMatches(skillName, allSkillsChoice.value) || stringMatches(skillName, allSkillsChoice.name)) {
		const updates: SafeUserUpdateInput = {};
		for (const skill of Object.values(Skills)) {
			updates[`skills_${skill.id}`] = xp;
		}
		await user.update(updates);
		return `Set all skills XP to ${xp}.`;
	}

	const skill = Object.values(Skills).find(
		skill =>
			stringMatches(skill.id, skillName) ||
			stringMatches(skill.name, skillName) ||
			skill.aliases.some(alias => stringMatches(alias, skillName))
	);
	if (!skill) return 'No xp set because invalid skill.';
	await user.update({
		[`skills_${skill.id}`]: xp
	});
	return `Set ${skill.name} XP to ${xp}.`;
}
const openablesBank = new Bank();
for (const i of allOpenables.values()) {
	openablesBank.add(i.id, 100);
}

const equippablesBank = new Bank();
for (const i of Items.filter(i => Boolean(i.equipment) && Boolean(i.equipable)).values()) {
	if (ItemGroups.allUnobtainableItems.includes(i.id)) continue;
	equippablesBank.add(i.id);
}

const farmingPreset = new Bank();
for (const plant of Farming.Plants) {
	farmingPreset.add(plant.inputItems.clone().multiply(100));
	if (plant.protectionPayment) {
		farmingPreset.add(plant.protectionPayment.clone().multiply(100));
	}
}
farmingPreset.add('Ultracompost', 10_000);
const usables = new Bank();
for (const usable of allUsableItems) usables.add(usable, 100);

const allStashUnitItems = new Bank();
for (const unit of allStashUnitsFlat) {
	for (const i of [unit.items].flat(2)) {
		allStashUnitItems.add(i);
	}
}
for (const tier of allStashUnitTiers) {
	allStashUnitItems.add(tier.cost.clone().multiply(tier.units.length));
}

const potionsPreset = new Bank();
for (const potion of potions) {
	for (const actualPotion of potion.items) {
		potionsPreset.addItem(actualPotion, 100_000);
	}
}

const foodPreset = new Bank();
for (const food of Eatables.map(food => food.id)) {
	foodPreset.addItem(food, 100_000);
}

const anglerOutfit = resolveItems(['Angler hat', 'Angler top', 'Angler waders', 'Angler boots']);
const fishingPreset = new Bank()
	.add('Fish sack barrel')
	.add('Fish barrel')
	.add("Rada's blessing 4")
	.add('Shark lure', MAX_INT_JAVA)
	.add('Feather', MAX_INT_JAVA)
	.add('Fishing bait', MAX_INT_JAVA)
	.add('Raw karambwanji', MAX_INT_JAVA)
	.add('Fishing bait', MAX_INT_JAVA)
	.add('Sandworms', MAX_INT_JAVA)
	.add('Spirit flakes', MAX_INT_JAVA)
	.add('Crystal shard', MAX_INT_JAVA)
	.add('Stripy feather', MAX_INT_JAVA)
	.add('Pearl fly fishing rod')
	.add('Pearl fishing rod')
	.add('Fly fishing rod')
	.add('Fishing rod')
	.add('Oily fishing rod')
	.add('Crystal harpoon')
	.add('Infernal harpoon')
	.add('Dark fishing bait', MAX_INT_JAVA);
for (const anglerPiece of [...spiritAnglerOutfit, ...anglerOutfit]) {
	fishingPreset.add(anglerPiece);
}

const runePreset = new Bank()
	.add('Air rune', MAX_INT_JAVA)
	.add('Mind rune', MAX_INT_JAVA)
	.add('Water rune', MAX_INT_JAVA)
	.add('Earth rune', MAX_INT_JAVA)
	.add('Fire rune', MAX_INT_JAVA)
	.add('Body rune', MAX_INT_JAVA)
	.add('Cosmic rune', MAX_INT_JAVA)
	.add('Chaos rune', MAX_INT_JAVA)
	.add('Nature rune', MAX_INT_JAVA)
	.add('Law rune', MAX_INT_JAVA)
	.add('Death rune', MAX_INT_JAVA)
	.add('Astral rune', MAX_INT_JAVA)
	.add('Blood rune', MAX_INT_JAVA)
	.add('Soul rune', MAX_INT_JAVA)
	.add('Dust rune', MAX_INT_JAVA)
	.add('Lava rune', MAX_INT_JAVA)
	.add('Mist rune', MAX_INT_JAVA)
	.add('Mud rune', MAX_INT_JAVA)
	.add('Smoke rune', MAX_INT_JAVA)
	.add('Steam rune', MAX_INT_JAVA);

const faloTheBardPreset = new Bank();
for (const itemOrItems of elderSherlockItems) {
	faloTheBardPreset.add(Array.isArray(itemOrItems) ? itemOrItems[0] : itemOrItems);
}

const elderClueCLPreset = new Bank();
for (const item of [...elderRequiredClueCLItems, ...expertCapesCL.slice(0, 2)]) {
	elderClueCLPreset.add(item);
}
elderClueCLPreset.add('Clue scroll (grandmaster)', 100);

const elderRequiredBitfields = [
	BitField.HasScrollOfFarming,
	BitField.HasScrollOfLongevity,
	BitField.HasScrollOfTheHunt,
	BitField.HasMoondashCharm,
	BitField.HasUnlockedVenatrix,
	BitField.HasDaemonheimAgilityPass,
	BitField.HasGuthixEngram,
	BitField.HasPlantedIvy,
	BitField.HasArcaneScroll
];

async function giveElderClueRequirements(user: MUser) {
	await user.addItemsToBank({ items: faloTheBardPreset });
	await user.addItemsToCollectionLog({ itemsToAdd: elderClueCLPreset });

	const stats = await user.fetchStats();
	await user.statsUpdate({
		openable_scores: new Bank(stats.openable_scores as ItemBank).add('Reward casket (grandmaster)', 100).toJSON()
	});
	await prisma.userCounter.upsert({
		where: {
			user_id_key: {
				user_id: BigInt(user.id),
				key: 'cluecompletions.grandmaster'
			}
		},
		create: {
			user_id: BigInt(user.id),
			key: 'cluecompletions.grandmaster',
			value: 100
		},
		update: {
			value: 100
		}
	});
	await user.update({
		bitfield: uniqueArr([...user.bitfield, ...elderRequiredBitfields]),
		skills_agility: MAX_XP
	});

	return `Spawned Elder clue requirements, including Falo the Bard items: ${faloTheBardPreset}.`;
}

const spawnPresets = [
	['fishing', fishingPreset],
	['openables', openablesBank],
	['random', new Bank()],
	['equippables', equippablesBank],
	['farming', farmingPreset],
	['usables', usables],
	['stashunits', allStashUnitItems],
	['potions', potionsPreset],
	['food', foodPreset],
	['runes', runePreset],
	['island', islandPreset],
	['igne', ignecarusBISGear.allItemsBank().add('Heat res. brew', 10_000).add('Heat res. restore', 10_000)]
] as const;

const thingsToWipe = [
	'bank',
	'combat_achievements',
	'cl',
	'quests',
	'buypayout',
	'kc',
	'cooldowns',
	'birdhouses',
	'giveaways'
] as const;

const unspawnableItemIDs = [
	itemID('Idle idol'),
	itemID('Trust fund tiara'),
	itemID('Two of Hearts'),
	itemID('Count Napula'),
	itemID('Lazy mystery box')
];

export const testPotatoCommand = globalConfig.isProduction
	? null
	: defineCommand({
			name: 'testpotato',
			description: 'Commands for making testing easier and faster.',
			options: [
				{
					type: 'Subcommand',
					name: 'party',
					description: 'Test party'
				},
				{
					type: 'Subcommand',
					name: 'ping',
					description: 'Test pinging',
					options: [
						{
							type: 'Boolean',
							name: 'should_ping',
							description: 'should it ping or not',
							required: true
						}
					]
				},
				{
					type: 'Subcommand',
					name: 'confirmation',
					description: 'Test confirmations',
					options: [
						{
							type: 'Boolean',
							name: 'ephemeral',
							description: 'Only you can see the response (default false)',
							required: false
						},
						{
							type: 'User',
							name: 'other_person',
							description: 'Other person who must confirm too (optional',
							required: false
						},
						{
							type: 'User',
							name: 'another_person',
							description: 'Another person who must confirm too (optional',
							required: false
						}
					]
				},
				{
					type: 'Subcommand',
					name: 'wipe',
					description: 'Wipe/reset a part of your account.',
					options: [
						{
							type: 'String',
							name: 'thing',
							description: 'The thing you want to wipe.',
							required: true,
							autocomplete: async () => {
								return thingsToWipe.map(i => ({ name: i, value: i }));
							}
						}
					]
				},
				{
					type: 'Subcommand',
					name: 'spawn',
					description: 'Spawn stuff.',
					options: [
						{
							type: 'String',
							name: 'preset',
							description: 'Choose from some preset things to spawn.',
							choices: spawnPresets.map(i => ({ name: i[0], value: i[0] }))
						},
						{
							type: 'Boolean',
							name: 'collectionlog',
							description: 'Add these items to your collection log?'
						},
						{
							type: 'String',
							name: 'item',
							description: 'Spawn a specific item',
							autocomplete: async ({ value }: StringAutoComplete) => {
								if (!value)
									return [{ name: 'Type something!', value: itemID('Twisted bow').toString() }];
								return Items.filter(
									item =>
										item.name.toLowerCase().includes(value.toLowerCase()) &&
										!unspawnableItemIDs.includes(item.id)
								).map(i => ({
									name: `${i.name} (ID: ${i.id})`,
									value: i.id.toString()
								}));
							}
						},
						{
							type: 'String',
							name: 'items',
							description: 'Spawn many items at once using a bank string.'
						}
					]
				},
				{
					type: 'Subcommand',
					name: 'setxp',
					description: 'Set skill XP.',
					options: [
						{
							type: 'String',
							name: 'skill',
							description: 'The skill.',
							required: true,
							autocomplete: async ({ value }: StringAutoComplete) => {
								return [allSkillsChoice, ...skillChoices]
									.filter(choice => {
										if (!value) return true;
										return (
											stringMatches(choice.name, value) ||
											stringMatches(choice.value, value) ||
											choice.name.toLowerCase().includes(value.toLowerCase())
										);
									})
									.slice(0, 25);
							}
						},
						{
							type: 'Integer',
							name: 'xp',
							description: 'The xp you want.',
							required: true,
							min_value: 1,
							max_value: MAX_XP
						}
					]
				},
				{
					type: 'Subcommand',
					name: 'setminigamekc',
					description: 'Set minigame kc.',
					options: [
						{
							type: 'String',
							name: 'minigame',
							description: 'The minigame you want to set your KC for.',
							required: true,
							autocomplete: async ({ value }: StringAutoComplete) => {
								return Minigames.filter(i => {
									if (!value) return true;
									return [i.name.toLowerCase(), i.aliases].some(i => i.includes(value.toLowerCase()));
								}).map(i => ({
									name: i.name,
									value: i.column
								}));
							}
						},
						{
							type: 'Integer',
							name: 'kc',
							description: 'The minigame KC you want.',
							required: true,
							min_value: 0,
							max_value: 10_000
						}
					]
				},
				{
					type: 'Subcommand',
					name: 'reset',
					description: 'Reset things',
					options: [
						{
							type: 'String',
							name: 'thing',
							description: 'The thing to reset.',
							required: true,
							choices: thingsToReset.map(i => ({ name: i.name, value: i.name }))
						}
					]
				},
				{
					type: 'Subcommand',
					name: 'gear',
					description: 'Spawn and equip gear for a particular thing',
					options: [
						{
							type: 'String',
							name: 'thing',
							description: 'The thing to spawn gear for.',
							required: true,
							choices: gearPresets.map(i => ({ name: i.name, value: i.name }))
						}
					]
				},
				{
					type: 'Subcommand',
					name: 'max',
					description: 'Set all your stats to the maximum level, and get max QP.'
				},
				{
					type: 'Subcommand',
					name: 'elder',
					description: 'Spawn the Elder clue requirements.'
				},
				{
					type: 'Subcommand',
					name: 'max_island',
					description:
						'Max your Igne tame, build nursery, max island upgrades, equip BiS gear, and spawn island items.'
				},
				{
					type: 'Subcommand',
					name: 'reset_island',
					description: 'Reset your Verdant Island upgrades, contributions, maintenance, and assignments.'
				},
				{
					type: 'Subcommand',
					name: 'bitfield',
					description: 'Manage your bitfields',
					options: [
						{
							type: 'String',
							name: 'add',
							description: 'The bitfield to add',
							required: false,
							autocomplete: async ({ value }: StringAutoComplete) => {
								return Object.entries(BitFieldData)
									.filter(bf =>
										!value ? true : bf[1].name.toLowerCase().includes(value.toLowerCase())
									)
									.map(i => ({ name: i[1].name, value: i[0] }));
							}
						},
						{
							type: 'String',
							name: 'remove',
							description: 'The bitfield to remove',
							required: false,
							autocomplete: async ({ value }: StringAutoComplete) => {
								return Object.entries(BitFieldData)
									.filter(bf =>
										!value ? true : bf[1].name.toLowerCase().includes(value.toLowerCase())
									)
									.map(i => ({ name: i[1].name, value: i[0] }));
							}
						}
					]
				},
				{
					type: 'Subcommand',
					name: 'setmonsterkc',
					description: 'Set monster kc.',
					options: [
						{
							type: 'String',
							name: 'monster',
							description: 'The monster you want to set your KC for.',
							required: true,
							autocomplete: async ({ value }: StringAutoComplete) => {
								return effectiveMonsters
									.filter(i => {
										if (!value) return true;
										return [i.name.toLowerCase(), i.aliases].some(i =>
											i.includes(value.toLowerCase())
										);
									})
									.map(i => ({
										name: i.name,
										value: i.name
									}));
							}
						},
						{
							type: 'Integer',
							name: 'kc',
							description: 'The monster KC you want.',
							required: true,
							min_value: 0,
							max_value: 10_000
						}
					]
				},
				{
					type: 'Subcommand',
					name: 'irontoggle',
					description: 'Toggle being an ironman on/off.'
				},
				{
					type: 'Subcommand',
					name: 'forcegrow',
					description: 'Force a plant to grow.',
					options: [
						{
							type: 'String',
							name: 'patch_name',
							description: 'The patches you want to force grow.',
							required: true,
							choices: [
								{ name: 'All patches', value: 'all' },
								{ name: 'Birdhouses', value: 'birdhouses' },
								...farmingPatchNames.map(i => ({ name: i, value: i }))
							]
						}
					]
				},
				{
					type: 'Subcommand',
					name: 'set',
					description: 'Set something',
					options: [
						{
							type: 'Integer',
							name: 'qp',
							description: 'Set your quest points.',
							required: false,
							min_value: 0,
							max_value: MAX_QP
						},
						{
							type: 'Boolean',
							name: 'all_ca_tasks',
							description: 'Finish all CA tasks.',
							required: false
						}
					]
				},
				{
					type: 'Subcommand',
					name: 'get_code',
					description: 'Get your secret code for the test dashboard',
					options: []
				},
				{
					type: 'Subcommand',
					name: 'bingo_tools',
					description: 'Bingo tools',
					options: [
						{
							type: 'String',
							name: 'start_bingo',
							description: 'Make your bingo start now.',
							required: true,
							autocomplete: async ({ value, userId }: StringAutoComplete) => {
								const bingos = await fetchBingosThatUserIsInvolvedIn(userId);
								return bingos
									.map(i => new BingoManager(i))
									.filter(b => b.creatorID === userId || b.organizers.includes(userId))
									.filter(bingo => (!value ? true : bingo.id.toString() === value))
									.map(bingo => ({ name: bingo.title, value: bingo.id.toString() }));
							}
						}
					]
				},
				{
					type: 'Subcommand',
					name: 'setslayertask',
					description: 'Set slayer task.',
					options: [
						{
							type: 'String',
							name: 'master',
							description: 'The master you wish to set your task.',
							required: true,
							choices: slayerMasterChoices
						},
						{
							type: 'String',
							name: 'monster',
							description: 'The monster you want to set your task as.',
							required: true,
							autocomplete: async ({ value }: StringAutoComplete) => {
								const filteredMonsters = [...new Set(allSlayerMonsters)].filter(monster => {
									if (!value) return true;
									return [monster.name.toLowerCase(), ...monster.aliases].some(aliases =>
										aliases.includes(value.toLowerCase())
									);
								});
								return filteredMonsters.map(monster => ({
									name: monster.name,
									value: monster.name
								}));
							}
						},
						{
							type: 'Integer',
							name: 'quantity',
							description: 'The task quantity you want to assign.',
							required: false,
							min_value: 0,
							max_value: 1000
						}
					]
				}
			],
			run: async ({ options, user, interaction, rng }) => {
				if (globalConfig.isProduction) {
					Logging.logError('Test command ran in production', { userID: user.id });
					return 'This will never happen...';
				}

				if (options.party) {
					const party = await globalClient.makeParty({
						interaction,
						maxSize: 5,
						minSize: 2,
						message: `Join the party!`,
						leader: user,
						ironmanAllowed: true
					});
					return `The party has now started with the following users: ${party.map(i => i.username).join(', ')}`;
				}
				if (options.ping) {
					return {
						content: `${userMention(user.id)} hi`,
						allowedMentions: { users: options.ping.should_ping ? [user.id] : [] }
					};
				}
				if (options.confirmation) {
					const ephemeral = options.confirmation.ephemeral ?? false;
					const users = [user.id];
					if (options.confirmation.other_person) users.push(options.confirmation.other_person.user.id);
					if (options.confirmation.another_person) users.push(options.confirmation.another_person.user.id);
					if (ephemeral && users.length > 1) {
						return 'You cannot have multiple people confirm on an ephemeral message.';
					}
					await interaction.confirmation({
						content: `This is a normal confirmation. Users who must confirm: ${users.map(i => `<@${i}>`).join(', ')}`,
						users,
						// @ts-expect-error
						ephemeral
					});
					await interaction.makePaginatedMessage({
						ephemeral: true,
						pages: [
							() => ({
								embeds: [
									new EmbedBuilder()
										.setTitle(`Page 1`)
										.setImage(`https://cdn.oldschool.gg/monkey/${rng.randInt(1, 39)}.webp`)
								]
							}),
							() => ({
								embeds: [
									new EmbedBuilder()
										.setTitle(`Page 2`)
										.setImage(`https://cdn.oldschool.gg/monkey/${rng.randInt(1, 39)}.webp`)
								]
							}),
							() => ({
								embeds: [
									new EmbedBuilder()
										.setTitle(`Page 3`)
										.setImage(`https://cdn.oldschool.gg/monkey/${rng.randInt(1, 39)}.webp`)
								]
							}),
							() => ({
								embeds: [
									new EmbedBuilder()
										.setTitle(`Page 4`)
										.setImage(`https://cdn.oldschool.gg/monkey/${rng.randInt(1, 39)}.webp`)
								]
							})
						]
					});
					return 'Done.';
				}

				if (options.bitfield) {
					if (!options.bitfield.add && !options.bitfield.remove) {
						return 'you must choose a valid bitfield from either add or remove';
					}
					const aor = () => Boolean(options.bitfield!.add);

					const bitInput = options.bitfield.add ?? options.bitfield.remove!;
					const bit = getBitFieldData(bitInput);
					const action: 'add' | 'remove' = aor() ? 'add' : 'remove';
					if (!bit) return listBitFields(user);
					const canManipulate = bitfieldCanUserManipulate({ user, bit });
					if (canManipulate !== true) return canManipulate;
					return changeBitFieldForUser(user, bit.bit, action);
				}
				if (options.bingo_tools) {
					if (options.bingo_tools.start_bingo) {
						const bingo = await prisma.bingo.findFirst({
							where: {
								id: Number(options.bingo_tools.start_bingo),
								creator_id: user.id
							}
						});
						if (!bingo) return 'Invalid bingo.';
						await prisma.bingo.update({
							where: {
								id: bingo.id
							},
							data: {
								start_date: new Date()
							}
						});
						return 'Your bingo start date has been set to this moment, so it has just started.';
					}
				}

				if (options.set) {
					const { qp } = options.set;
					if (qp) {
						await user.update({
							QP: qp
						});
						return `Set your QP to ${qp}.`;
					}
					if (options.set.all_ca_tasks) {
						await user.update({
							completed_ca_task_ids: Object.values(CombatAchievements).flatMap(i =>
								i.tasks.map(t => t.id)
							)
						});
						return 'Finished all CA tasks.';
					}
				}
				if (options.irontoggle) {
					const current = user.isIronman;
					await user.update({
						minion_ironman: !current
					});
					return `You now ${!current ? 'ARE' : 'ARE NOT'} an ironman.`;
				}
				if (options.wipe) {
					const { thing } = options.wipe;
					if (thing === 'birdhouses') {
						await user.updateBirdhouseData({
							lastPlaced: null,
							birdhousePlaced: false,
							birdhouseTime: 0
						});
						return 'Reset your birdhouses.';
					}
					if (thing === 'giveaways') {
						await prisma.giveaway.deleteMany({
							where: {
								user_id: user.id
							}
						});
						return 'Wiped all your giveaways (no refunds given).';
					}
					if (thing === 'cooldowns') {
						await user.update({
							gambling_lockout_expiry: null,
							last_spawn_box_date: 0,
							lastSpawnLamp: 0,
							last_item_contract_date: 0,
							last_bonanza_date: null
						});
						await prisma.userStats.upsert({
							where: {
								user_id: BigInt(user.id)
							},
							update: {
								last_daily_timestamp: Date.now() - Time.Day,
								last_tears_of_guthix_timestamp: Date.now() - Time.Day * 10,
								last_guthixian_cache_timestamp: Date.now() - Time.Day * 2
							},
							create: {
								user_id: BigInt(user.id)
							}
						});
						return 'Reset your daily, TOG, bonanza, guthixian cache, item contract cooldowns, gambling lockout.';
					}
					if (thing === 'kc') {
						await user.statsUpdate({
							monster_scores: {}
						});
						return 'Reset all your KCs.';
					}
					if (thing === 'buypayout') {
						await prisma.botItemSell.deleteMany({
							where: {
								user_id: user.id
							}
						});
						return 'Deleted all your buy payout records, so you have no tax rate accumulated.';
					}
					if (thing === 'bank') {
						await user.update({
							// @ts-expect-error
							bank: {}
						});
						return 'Reset your bank.';
					}
					if (thing === 'cl') {
						await user.update({
							// @ts-expect-error
							collectionLogBank: {},
							temp_cl: {}
						});
						await prisma.userStats.update({
							where: {
								user_id: BigInt(user.id)
							},
							data: {
								cl_array: [],
								cl_array_length: 0
							}
						});
						return 'Reset your collection log.';
					}
					if (thing === 'combat_achievements') {
						await user.update({
							completed_ca_task_ids: []
						});
						return 'Reset your combat achievements.';
					}
					if (thing === 'quests') {
						await prisma.user.update({
							where: {
								id: user.id
							},
							data: {
								finished_quest_ids: [],
								collectionLogBank: {}
							}
						});
						return `Your QP, and completed quests, have been reset. You can set your QP to a certain number using ${globalClient.mentionCommand(
							'testpotato',
							'set'
						)}.`;
					}
					return 'Invalid thing to reset.';
				}
				if (options.max) {
					await getPOH(user.id);
					await prisma.playerOwnedHouse.update({
						where: {
							user_id: user.id
						},
						data: {
							pool: 29_241
						}
					});
					await roboChimpClient.user.upsert({
						where: {
							id: BigInt(user.id)
						},
						create: {
							id: BigInt(user.id),
							leagues_points_balance_osb: 25_000
						},
						update: {
							leagues_points_balance_osb: {
								increment: 25_000
							}
						}
					});
					await user.addItemsToBank({
						items: new Bank()
							.add('Rune pouch')
							.add('Blood rune', 100_000_000)
							.add('Death rune', 100_000_000)
							.add('Blood rune', 100_000_000)
							.add('Water rune', 100_000_000)
							.add('Saradomin brew(4)', 100_000_000)
							.add('Super restore(4)', 100_000_000)
							.add('Stamina potion(4)', 100_000_000)
							.add('Super combat potion(4)', 100_000_000)
							.add('Cooked karambwan', 100_000_000)
							.add('Ranging potion(4)', 100_000_000)
							.add('Coins', 100_000_000)
							.add('Shark', 100_000_000)
							.add('Vial of blood', 100_000_000)
							.add('Rune pouch')
							.add('Zamorakian spear')
							.add('Dragon warhammer')
							.add('Bandos godsword')
							.add('Toxic blowpipe')
							.add(runePreset)
							.add(foodPreset)
							.add(potionsPreset)
							.add(usables)
					});

					await user.updateGear([
						{ setup: 'melee', gear: TOBMaxMeleeGear.raw() },
						{ setup: 'range', gear: TOBMaxRangeGear.raw() },
						{ setup: 'mage', gear: TOBMaxMageGear.raw() }
					]);

					await user.rawUpdate({
						data: {
							GP: 5000000000,
							slayer_points: 100000,
							tentacle_charges: 10000,
							sang_charges: 10000,
							trident_charges: 10000,
							serp_helm_charges: 10000,
							blood_fury_charges: 10000,
							tum_shadow_charges: 10000,
							blood_essence_charges: 10000,
							ash_sanctifier_charges: 10000,
							celestial_ring_charges: 10000,
							scythe_of_vitur_charges: 10000,
							venator_bow_charges: 10000,
							blowpipe: {
								scales: 100000,
								dartQuantity: 100000,
								dartID: itemID('Dragon dart')
							},
							finished_quest_ids: quests.map(q => q.id)
						}
					});
					await setUserChristmas(user, { ...getUserChristmas(user), personalSnow: 1_000 });
					await giveMaxStats(user);
					return 'Fully maxed your account, stocked your bank, charged all chargeable items.';
				}
				if (options.elder) {
					return giveElderClueRequirements(user);
				}
				if (options.gear) {
					const gear = gearPresets.find(i => stringMatches(i.name, options.gear?.thing))!;

					for (const type of ['melee', 'range', 'mage'] as const) {
						const currentGear = gear[type];
						const ammo = currentGear.get('ammo');
						if (ammo && Items.getItem(ammo.item)?.stackable) {
							currentGear.set('ammo', { ...ammo, quantity: 10_000 });
						}
					}

					await user.updateGear([
						{ setup: 'melee', gear: gear.melee.raw() },
						{ setup: 'range', gear: gear.range.raw() },
						{ setup: 'mage', gear: gear.mage.raw() }
					]);

					return gearViewCommand(user, 'all', false);
				}
				if (options.reset) {
					const resettable = thingsToReset.find(i => i.name === options.reset?.thing);
					if (!resettable) return 'Invalid thing to reset.';
					return resettable.run(user);
				}
				if (options.max_island) {
					return maxIslandAccount(user);
				}
				if (options.reset_island) {
					return resetIslandUpgrades(user);
				}
				if (options.setminigamekc) {
					return setMinigameKC(user, options.setminigamekc.minigame, options.setminigamekc.kc);
				}
				if (options.setxp) {
					return setXP(user, options.setxp.skill, options.setxp.xp);
				}
				if (options.spawn) {
					const { preset, collectionlog, item, items } = options.spawn;
					const bankToGive = new Bank();
					if (preset) {
						const actualPreset = spawnPresets.find(i => i[0] === preset);
						if (!actualPreset) return 'Invalid preset';
						let b = actualPreset[1];
						if (actualPreset[0] === 'random') {
							b = new Bank();
							for (let i = 0; i < 1000; i++) {
								b.add(Items.random().id);
							}
						}
						bankToGive.add(b);
					}
					if (item) {
						try {
							bankToGive.add(Items.getOrThrow(item).id);
						} catch (err) {
							return err as string;
						}
					}
					if (items) {
						for (const [i, qty] of parseStringBank(items, undefined, true)) {
							bankToGive.add(i.id, qty || 1);
						}
					}
					const unspawnableItem = unspawnableItemIDs.find(itemID => bankToGive.has(itemID));
					if (!user.isAdmin && unspawnableItem)
						return `${Items.getOrThrow(unspawnableItem).name} cannot be spawned.`;

					await user.addItemsToBank({ items: bankToGive, collectionLog: Boolean(collectionlog) });
					if (preset === 'igne') {
						await user.updateGear([{ setup: 'melee', gear: ignecarusBISGear.raw() }]);
						return `Spawned: ${bankToGive.toString().slice(0, 500)}. Equipped BiS Ignecarus melee gear.`;
					}
					return `Spawned: ${bankToGive.toString().slice(0, 500)}.`;
				}

				if (options.setmonsterkc) {
					const monster = effectiveMonsters.find(m =>
						stringMatches(m.name, options.setmonsterkc?.monster ?? '')
					);
					if (!monster) return 'Invalid monster';
					const stats = await user.fetchStats();
					await user.statsUpdate({
						monster_scores: {
							...(stats.monster_scores as Record<string, unknown>),
							[monster.id]: options.setmonsterkc?.kc ?? 1
						}
					});
					return `Set your ${monster.name} KC to ${options.setmonsterkc.kc ?? 1}.`;
				}

				if (options.forcegrow) {
					if (options.forcegrow.patch_name === 'birdhouses') {
						const birdhouseData = user.fetchBirdhouseData();
						await user.updateBirdhouseData({
							...birdhouseData,
							birdhouseTime: Date.now() - Time.Month
						});
						return 'Your birdhouses have been forced to be fully grown.';
					}
					const farmingDetails = await getFarmingInfoFromUser(user);
					const { patch_name } = options.forcegrow;
					const patchesToGrow =
						patch_name === 'all'
							? farmingDetails.patchesDetailed.filter(patch => patch.plant)
							: farmingDetails.patchesDetailed.filter(
									patch => patch.patchName === patch_name && patch.plant
								);
					if (patchesToGrow.length === 0) {
						return patch_name === 'all'
							? 'You have nothing planted in any patches.'
							: 'You have nothing planted there.';
					}
					const now = Date.now();
					const updates: SafeUserUpdateInput = Object.fromEntries(
						patchesToGrow.map(patch => [
							getFarmingKeyFromName(patch.patchName),
							{
								...farmingDetails.patches[patch.patchName],
								plantTime: now - Time.Month
							}
						])
					);

					await user.update(updates);
					return userGrowingProgressStr((await getFarmingInfoFromUser(user)).patchesDetailed, user);
				}

				if (options.setslayertask) {
					const usersTask = await user.fetchSlayerInfo();

					const { monster, master } = options.setslayertask;

					const selectedMonster = allSlayerMonsters.find(m => stringMatches(m.name, monster));
					const selectedMaster = slayerMasters.find(
						sm => stringMatches(master, sm.name) || sm.aliases.some(alias => stringMatches(master, alias))
					);
					if (!selectedMaster || !selectedMonster) return 'Invalid slayer master or monster.';

					// Set quantity to 50 if user doesn't assign a quantity
					const quantity = options.setslayertask?.quantity ?? 50;

					const assignedTask = selectedMaster.tasks.find(m => m.monster.id === selectedMonster.id)!;

					if (!assignedTask) return `${selectedMaster.name} can not assign ${selectedMonster.name}.`;

					// Update an existing slayer task for the user
					if (usersTask.currentTask?.id) {
						await prisma.slayerTask.update({
							where: {
								id: usersTask.currentTask?.id
							},
							data: {
								quantity,
								quantity_remaining: quantity,
								slayer_master_id: selectedMaster.id,
								monster_id: selectedMonster.id,
								skipped: false
							}
						});
					} else {
						// Create a new slayer task for the user
						await prisma.slayerTask.create({
							data: {
								user_id: user.id,
								quantity,
								quantity_remaining: quantity,
								slayer_master_id: selectedMaster.id,
								monster_id: selectedMonster.id,
								skipped: false
							}
						});
					}

					await user.update({
						slayer_last_task: selectedMonster.id
					});

					return `You set your slayer task to ${selectedMonster.name} using ${selectedMaster.name}.`;
				}

				return 'Nothin!';
			}
		});
