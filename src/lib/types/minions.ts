import type { BSOActivityTaskData } from '@/lib/bso/bsoTypes.js';

import type { ItemBank } from 'oldschooljs';

import type { CropUpgradeType } from '@/prisma/main/enums.js';
import type { NMZStrategy } from '@/lib/constants.js';
import type { SlayerActivityConstants } from '@/lib/minions/data/combatConstants.js';
import type { AttackStyles } from '@/lib/minions/functions/index.js';
import type { MinigameName } from '@/lib/settings/minigames.js';
import type { UnderwaterAgilityThievingTrainingSkill } from '@/lib/skilling/skills/agility.js';
import type { CookingMethodEnum } from '@/lib/skilling/skills/cooking/cooking.js';
import type { IPatchData } from '@/lib/skilling/skills/farming/utils/types.js';
import type { SharkLureQuantity } from '@/lib/skilling/skills/fishing/fishingUtil.js';
import type { TwitcherGloves } from '@/lib/skilling/skills/woodcutting/woodcutting.js';
import type { Peak } from '@/lib/util/peaks.js';

export interface ActivityTaskOptions {
	userID: string;
	duration: number;
	id: number;
	finishDate: number;
	channelId: string;
	cantBeDoubled?: boolean;
}

export interface DiscoBloodbathActivityTaskOptions extends ActivityTaskOptions {
	type: 'DiscoBloodbath';
	club: string;
	popularity: number;
	theme: { name: string; good: string; bad: string };
	fashion: Record<string, { item: number; quantity?: number } | null>;
	isRave?: boolean;
	raveId?: string;
	raveAesthetics?: string[];
	effectiveDuration?: number;
	isCrashing?: boolean;
}

export type BeachCombingMethod = 'Surfing' | 'BeachCombing' | 'BuildSandcastles' | 'PickupTrash';

export interface ActivityTaskOptionsWithNoChanges extends ActivityTaskOptions {
	type:
		| 'Questing'
		| 'BarbarianAssault'
		| 'ChampionsChallenge'
		| 'MyNotes'
		| 'AerialFishing'
		| 'SoulWars'
		| 'RoguesDenMaze'
		| 'MageArena'
		| 'MageTrainingArena'
		| 'BlastFurnace'
		| 'MageArena2'
		| 'BigChompyBirdHunting'
		| 'PestControl'
		| 'TearsOfGuthix'
		| 'LastManStanding'
		| 'BirthdayEvent'
		| 'TroubleBrewing'
		| 'Easter'
		| 'ShootingStars'
		| 'HalloweenEvent'
		| 'StrongholdOfSecurity'
		| 'TrickOrTreat'
		| 'HalloweenMiniMinigame'
		| 'BirthdayCollectIngredients'
		| 'CombatRing'
		| 'Revenants';
}

export interface BeachCombingActivityTaskOptions extends ActivityTaskOptions {
	type: 'BeachCombing';
	minutes?: number;
	method: BeachCombingMethod;
}

export interface ActivityTaskOptionsWithQuantity extends ActivityTaskOptions {
	type:
		| 'VolcanicMine'
		| 'Cyclops'
		| 'ShootingStars'
		| 'DriftNet'
		| 'WealthCharging'
		| 'GloryCharging'
		| 'GloryUncharging'
		| 'AerialFishing'
		| 'FishingTrawler'
		| 'CamdozaalFishing'
		| 'GemstoneFishing'
		| 'AncientMycology'
		| 'ArchaicMining'
		| 'CamdozaalMining'
		| 'CamdozaalSmithing'
		| 'Naxxus'
		| 'MyNotes';
	quantity: number;
	// iQty is 'input quantity.' This is the number specified at command time, so we can accurately repeat such trips.
	iQty?: number;
	// Optional number of minutes specified by the user when minutes are the primary input.
	minutes?: number;
}

export interface ShootingStarsOptions extends ActivityTaskOptions {
	type: 'ShootingStars';
	size: number;
	usersWith: number;
	totalXp: number;
	lootItems: ItemBank;
}
interface ActivityTaskOptionsWithUsers extends ActivityTaskOptions {
	users: string[];
}

export interface RunecraftActivityTaskOptions extends ActivityTaskOptions {
	type: 'Runecraft';
	runeID: number;
	essenceQuantity: number;
	imbueCasts: number;
	obisEssenceQuantity?: number;
	useStaminas?: boolean;
	daeyaltEssence?: boolean;
	useExtracts?: boolean;
}

export interface TiaraRunecraftActivityTaskOptions extends ActivityTaskOptions {
	type: 'TiaraRunecraft';
	tiaraID: number;
	tiaraQuantity: number;
}

export interface DarkAltarOptions extends ActivityTaskOptions {
	type: 'DarkAltar';
	quantity: number;
	hasElite: boolean;
	rune: 'blood' | 'soul';
	useExtracts?: boolean;
}

export interface OuraniaAltarOptions extends ActivityTaskOptions {
	type: 'OuraniaAltar';
	quantity: number;
	stamina: boolean;
	daeyalt: boolean;
}

export interface AgilityActivityTaskOptions extends ActivityTaskOptions {
	type: 'Agility';
	courseID: number;
	quantity: number;
	alch?: {
		itemID: number;
		quantity: number;
	} | null;
}

export interface CookingActivityTaskOptions extends ActivityTaskOptions {
	type: 'Cooking';
	cookableID: number;
	quantity: number;
	method?: CookingMethodEnum;
}

export interface ConstructionActivityTaskOptions extends ActivityTaskOptions {
	type: 'Construction';
	objectID: number;
	quantity: number;
}

export interface MonsterActivityTaskOptions extends ActivityTaskOptions {
	type: 'MonsterKilling';
	mi: number;
	q: number;
	iQty?: number;
	usingCannon?: boolean;
	cannonMulti?: boolean;
	chinning?: boolean;
	bob?: SlayerActivityConstants;
	died?: boolean;
	pkEncounters?: number;
	hasWildySupplies?: boolean;
	isInWilderness?: boolean;
	attackStyles?: AttackStyles[];
	onTask?: boolean;
}

export interface ClueActivityTaskOptions extends ActivityTaskOptions {
	type: 'ClueCompletion';
	ci: number;
	q: number;
	iQty?: number;
	implingID?: number;
	implingClues?: number;
}

export interface FishingActivityTaskOptions extends ActivityTaskOptions {
	type: 'Fishing';
	fishID: string;
	quantity: number;
	qty: number[];
	loot?: number[];
	extraCatchRolls?: number[];
	flakesToRemove?: number;
	flakesQuantity?: number;
	powerfish?: boolean;
	spiritFlakes?: boolean;
	spiritFlakePreference?: boolean;
	sharkLureQuantity?: SharkLureQuantity;
	sharkLuresToConsume?: number;
	sharkLurePreference?: SharkLureQuantity;
	blessingExtra?: number;
	blessingQuantity?: number;
	flakeExtra?: number;
	usedBarbarianCutEat?: boolean;
	iQty?: number;
}

export interface MiningActivityTaskOptions extends ActivityTaskOptions {
	type: 'Mining';
	fakeDurationMax: number;
	fakeDurationMin: number;
	oreID: number;
	quantity: number;
	minedQuantity?: number;
	powermine: boolean;
	iQty?: number;
}

export interface AncientMycologyActivityTaskOptions extends ActivityTaskOptions {
	type: 'AncientMycology';
	woodName?: string;
	quantity: number;
	iQty?: number;
}

export interface ArchaicMiningActivityTaskOptions extends ActivityTaskOptions {
	type: 'ArchaicMining';
	miningType: 'dragonbone' | 'crystalline';
	quantity: number;
	iQty?: number;
}

export interface MotherlodeMiningActivityTaskOptions extends ActivityTaskOptions {
	type: 'MotherlodeMining';
	fakeDurationMax: number;
	fakeDurationMin: number;
	quantity: number;
	iQty?: number;
}

export interface SmeltingActivityTaskOptions extends ActivityTaskOptions {
	type: 'Smelting';
	barID: number;
	quantity: number;
	blastf: boolean;
}

export interface SmithingActivityTaskOptions extends ActivityTaskOptions {
	type: 'Smithing';
	smithedBarID: number;
	quantity: number;
}

export interface FiremakingActivityTaskOptions extends ActivityTaskOptions {
	type: 'Firemaking';
	burnableID: number;
	quantity: number;
}

export interface WoodcuttingActivityTaskOptions extends ActivityTaskOptions {
	type: 'Woodcutting';
	fakeDurationMax: number;
	fakeDurationMin: number;
	powerchopping?: boolean;
	forestry?: boolean;
	twitchers?: TwitcherGloves;
	logID: number;
	quantity: number;
	iQty?: number;
	christmasTreeSearch?: boolean;
}

export interface CraftingActivityTaskOptions extends ActivityTaskOptions {
	type: 'Crafting';
	craftableID: number;
	quantity: number;
}

export interface FletchingActivityTaskOptions extends ActivityTaskOptions {
	type: 'Fletching';
	fletchableName: string;
	quantity: number;
}

export interface EnchantingActivityTaskOptions extends ActivityTaskOptions {
	type: 'Enchanting';
	itemID: number;
	quantity: number;
}

export interface CastingActivityTaskOptions extends ActivityTaskOptions {
	type: 'Casting';
	spellID: number;
	quantity: number;
}
export interface PickpocketActivityTaskOptions extends ActivityTaskOptions {
	type: 'Pickpocket';
	monsterID: number;
	quantity: number;
	xpReceived: number;
	successfulQuantity: number;
	damageTaken: number;
}

export interface BuryingActivityTaskOptions extends ActivityTaskOptions {
	type: 'Burying';
	boneID: number;
	quantity: number;
}

export interface ScatteringActivityTaskOptions extends ActivityTaskOptions {
	type: 'Scattering';
	ashID: number;
	quantity: number;
}

export interface OfferingActivityTaskOptions extends ActivityTaskOptions {
	type: 'Offering';
	boneID: number;
	quantity: number;
}

export interface AnimatedArmourActivityTaskOptions extends ActivityTaskOptions {
	type: 'AnimatedArmour';
	armourID: string;
	quantity: number;
}

export interface HerbloreActivityTaskOptions extends ActivityTaskOptions {
	type: 'Herblore';
	mixableID: number;
	quantity: number;
	zahur: boolean;
	wesley: boolean;
}

export interface CreateForestersRationsActivityTaskOptions extends ActivityTaskOptions {
	type: 'CreateForestersRations';
	rationName: string;
	quantity: number;
}

export interface CutLeapingFishActivityTaskOptions extends ActivityTaskOptions {
	type: 'CutLeapingFish';
	fishID: number;
	quantity: number;
}

export interface HunterActivityTaskOptions extends ActivityTaskOptions {
	type: 'Hunter';
	creatureID: number;
	quantity: number;
	usingHuntPotion?: boolean;
	wildyPeak?: Peak | null;
	usingStaminaPotion?: boolean;
}

export interface AlchingActivityTaskOptions extends ActivityTaskOptions {
	type: 'Alching';
	itemID: number;
	quantity: number;
	alchValue: number;
}

export interface FightCavesActivityTaskOptions extends ActivityTaskOptions {
	type: 'FightCaves';
	jadDeathChance: number;
	preJadDeathChance: number;
	preJadDeathTime: number | null;
	fakeDuration: number;
	quantity: number;
}
export interface InfernoOptions extends ActivityTaskOptions {
	type: 'Inferno';
	zukDeathChance: number;
	preZukDeathChance: number;
	emergedZukDeathChance: number;
	deathTime: number | null;
	fakeDuration: number;
	diedZuk: boolean;
	diedPreZuk: boolean;
	diedEmergedZuk: boolean;
	cost: ItemBank;
	isEmergedZuk: boolean;
}

export interface FarmingStepTaskData {
	duration: number;
	pid?: number;
	plantsName: string | null;
	quantity: number;
	upgradeType: CropUpgradeType | null;
	patchName?: string;
	payment?: boolean;
	treeChopFeePaid?: number;
	treeChopFeePlanned?: number;
	patchType: IPatchData;
	planting: boolean;
	currentDate: number;
}

export interface AutoFarmStepData extends FarmingStepTaskData {}

export interface AutoFarmSummaryStep {
	patchType: string;
	plantsName: string;
	quantity: number;
	harvestedName?: string;
	harvestedQuantity?: number;
	alive?: number;
	xp: number;
	bonusXp: number;
	weeds: number;
	duration: number;
	loot?: ItemBank;
}

export interface AutoFarmSummaryBoostSource {
	boost: string;
}

export interface AutoFarmSummary {
	totalXP: number;
	totalBonusXP: number;
	totalWeeds: number;
	totalDuration: number;
	totalWoodcuttingXP: number;
	totalHerbloreXP: number;
	totalLoot?: ItemBank;
	contractsCompleted: number;
	boosts: string[];
	boostSources?: AutoFarmSummaryBoostSource[];
	xpBoostMessages?: string[];
	attachmentMessages: string[];
	steps: AutoFarmSummaryStep[];
}

export interface FarmingActivityTaskOptions extends ActivityTaskOptions, FarmingStepTaskData {
	type: 'Farming';
	autoFarmed: boolean;
	autoFarmPlan?: AutoFarmStepData[];
	autoFarmCombined?: boolean;
	autoFarmSummary?: AutoFarmSummary;
}

export interface BirdhouseActivityTaskOptions extends ActivityTaskOptions {
	type: 'Birdhouse';
	placing: boolean;
	gotCraft: boolean;
	birdhouseId?: number;
	birdhouseName?: string | null;
}

export interface MinigameActivityTaskOptions extends ActivityTaskOptions {
	minigameID: MinigameName;
	quantity: number;
}

export interface MinigameActivityTaskOptionsWithNoChanges extends MinigameActivityTaskOptions {
	type:
		| 'Wintertodt'
		| 'TroubleBrewing'
		| 'TearsOfGuthix'
		| 'SoulWars'
		| 'RoguesDenMaze'
		| 'MageTrainingArena'
		| 'LastManStanding'
		| 'BigChompyBirdHunting'
		| 'FishingTrawler'
		| 'PestControl'
		| 'BarbarianAssault'
		| 'ChampionsChallenge'
		| 'CastleWars'
		| 'AgilityArena'
		| 'StealingCreation'
		| 'OuraniaDeliveryService'
		| 'FistOfGuthix'
		| 'BalthazarsBigBonanza'
		| 'GuthixianCache'
		| 'AgilityArena';
}

export interface MahoganyHomesActivityTaskOptions extends MinigameActivityTaskOptions {
	type: 'MahoganyHomes';
	xp: number;
	quantity: number;
	points: number;
	tier: number;
}

export interface MasteringMixologyContractActivityTaskOptions extends MinigameActivityTaskOptions {
	type: 'MasteringMixologyContract';
	quantity: number;
	contractIDs?: number[];
}

export interface MasteringMixologyContractCreatingTaskOptions extends MinigameActivityTaskOptions {
	type: 'MixologyPasteCreation';
	herbName: string;
}

export interface BossActivityTaskOptions extends ActivityTaskOptions {
	type: 'Nex' | 'KalphiteKing';
	users: string[];
	quantity: number;
}

export interface NightmareActivityTaskOptions extends ActivityTaskOptions {
	type: 'Nightmare';
	method: 'solo' | 'mass';
	quantity: number;
	isPhosani?: boolean;
}

export interface TemporossActivityTaskOptions extends MinigameActivityTaskOptions {
	type: 'Tempoross';
	quantity: number;
	rewardBoost: number;
}

export interface TitheFarmActivityTaskOptions extends MinigameActivityTaskOptions {
	type: 'TitheFarm';
}

export interface SepulchreActivityTaskOptions extends MinigameActivityTaskOptions {
	type: 'Sepulchre';
	floors: number[];
	fletch?: {
		id: number;
		qty: number;
	};
}

export interface PlunderActivityTaskOptions extends MinigameActivityTaskOptions {
	type: 'Plunder';
	rooms: number[];
}

export interface ValeTotemsActivityTaskOptions extends MinigameActivityTaskOptions {
	type: 'ValeTotems';
	offerings: number;
	fletchXp: number;
	logId: number;
	itemId: number;
	staminaPot: boolean | undefined;
}

export interface ZalcanoActivityTaskOptions extends ActivityTaskOptions {
	type: 'Zalcano';
	isMVP: boolean;
	performance: number;
	quantity: number;
}

export interface TempleTrekkingActivityTaskOptions extends MinigameActivityTaskOptions {
	type: 'Trekking';
	difficulty: string;
}

// export interface RaidsActivityTaskOptions extends ActivityTaskOptions {
// 	type: 'Raids';
// 	channelID: string;
// 	quantity: number;
// 	partyLeaderID: string;
// 	users: string[];
// 	team: unknown[];
// 	challengeMode: boolean;
// }

export interface SawmillActivityTaskOptions extends ActivityTaskOptions {
	type: 'Sawmill';
	plankID: number;
	plankQuantity: number;
}

export interface ButlerActivityTaskOptions extends ActivityTaskOptions {
	type: 'Butler';
	plankID: number;
	plankQuantity: number;
}

export interface GnomeRestaurantActivityTaskOptions extends MinigameActivityTaskOptions {
	type: 'GnomeRestaurant';
	gloriesRemoved: number;
}

export interface GauntletOptions extends ActivityTaskOptions {
	type: 'Gauntlet';
	corrupted: boolean;
	quantity: number;
}

export interface GroupMonsterActivityTaskOptions extends Omit<MonsterActivityTaskOptions, 'type'> {
	type: 'GroupMonsterKilling';
	leader: string;
	users: string[];
}

export interface YamaActivityTaskOptions extends ActivityTaskOptions {
	type: 'Yama';
	quantity: number;
	iQty?: number;
	leader: string;
	users: string[];
	solo?: boolean;
	perKillTime: number;
	teamMembers: YamaTeamMember[];
}

export interface YamaTeamMember {
	id: string;
	contribution: number;
	deathChance: number;
	kc: number;
	attackStyles: AttackStyles[];
}

export interface RaidsOptions extends ActivityTaskOptionsWithUsers {
	type: 'Raids';
	leader: string;
	challengeMode: boolean;
	maxSizeInput?: number;
	quantity?: number;
	// id of user that used chincannon
	cc?: string;
}

export interface TheatreOfBloodTaskOptions extends ActivityTaskOptionsWithUsers {
	type: 'TheatreOfBlood';
	leader: string;
	hardMode: boolean;
	fakeDuration: number;
	wipedRooms: (null | number)[];
	deaths: number[][][];
	quantity: number;
	solo?: 'solo' | 'trio';
	// id of user that used chincannon
	cc?: string;
}

export interface ColoTaskOptions extends ActivityTaskOptions {
	type: 'Colosseum';
	quantity: number;
	fakeDuration: number;
	diedAt?: (number | null)[];
	loot?: ItemBank;
	maxGlory: number;
	scytheCharges: number;
	venatorBowCharges: number;
	bloodFuryCharges: number;
	voidStaffCharges: number;
}

// A Delve Trek is one complete Doom attempt from Delve 1 until cash-out, a unique stop, or death.
export interface DoomActivityTrekData {
	dur: number;
	dead: boolean;
	lastDelve: number;
	loot?: ItemBank;
	diedAt?: number;
	ayak?: number;
}

export interface DoomTaskOptions extends ActivityTaskOptions {
	type: 'DoomOfMokhaiotl';
	targetDelve: number;
	treks: DoomActivityTrekData[];
	refund?: ItemBank;
	refundAmmo?: ItemBank;
	fakeDuration: number;
	quantity?: number;
	stopOnUnique?: boolean;
	disableZcbBoost?: boolean;
}

type UserID = string;
type Points = number;
type RoomIDsDiedAt = number[];

type TOAUser = [UserID, Points[], RoomIDsDiedAt[]];
export interface TOAOptions extends ActivityTaskOptionsWithUsers {
	type: 'TombsOfAmascut';
	leader: string;
	detailedUsers: TOAUser[] | [UserID, Points, RoomIDsDiedAt][][];
	raidLevel: number;
	fakeDuration: number;
	wipedRoom: null | number | (number | null)[];
	quantity: number;
	// id of user that used chincannon
	cc?: string;
}

export interface NexTaskOptions extends ActivityTaskOptionsWithUsers {
	type: 'Nex';
	quantity: number;
	leader: string;
	teamDetails: [string, number, number, number[], boolean][];
	fakeDuration: number;
	wipedKill: number | null;
}

export interface CollectingOptions extends ActivityTaskOptions {
	type: 'Collecting';
	collectableID: number;
	quantity: number;
	noStaminas?: boolean;
}

export interface RaidsOptions extends ActivityTaskOptions {
	leader: string;
	users: string[];
	challengeMode: boolean;
}

export interface VolcanicMineActivityTaskOptions extends ActivityTaskOptions {
	quantity: number;
}
export interface TearsOfGuthixActivityTaskOptions extends MinigameActivityTaskOptions {}

export interface KourendFavourActivityTaskOptions extends ActivityTaskOptions {
	type: 'KourendFavour';
	favour: string;
	quantity: number;
}

export interface BuyActivityTaskOptions extends ActivityTaskOptions {
	type: 'Buy';
	itemID: number;
	quantity: number;
	totalCost: number;
}

export interface TokkulShopOptions extends ActivityTaskOptions {
	type: 'TokkulShop';
	itemID: number;
	quantity: number;
}

export interface UnderwaterAgilityThievingTaskOptions extends ActivityTaskOptions {
	type: 'UnderwaterAgilityThieving';
	trainingSkill: UnderwaterAgilityThievingTrainingSkill;
	quantity: number;
	noStams: boolean;
	minutes?: number;
}

export interface PuroPuroActivityTaskOptions extends MinigameActivityTaskOptions {
	type: 'PuroPuro';
	quantity: number;
	darkLure: boolean;
	implingTier: number | null;
}

export interface GiantsFoundryActivityTaskOptions extends MinigameActivityTaskOptions {
	type: 'GiantsFoundry';
	alloyID: number;
	quantity: number;
	metalScore: number;
}

export interface GuardiansOfTheRiftActivityTaskOptions extends MinigameActivityTaskOptions {
	type: 'GuardiansOfTheRift';
	minedFragments: number;
	barrierAndGuardian: number;
	rolls: number;
	combinationRunes: boolean;
}

export interface NightmareZoneActivityTaskOptions extends MinigameActivityTaskOptions {
	type: 'NightmareZone';
	strategy: NMZStrategy;
	quantity: number;
}

export interface ShadesOfMortonOptions extends MinigameActivityTaskOptions {
	type: 'ShadesOfMorton';
	shadeID: string;
	logID: number;
}

export interface ShadesOfMortonSacredOilOptions extends ActivityTaskOptions {
	type: 'ShadesOfMortonSacredOil';
	quantity: number;
}

export interface ShadesOfMortonPyreLogsOptions extends ActivityTaskOptions {
	type: 'ShadesOfMortonPyreLogs';
	quantity: number;
	logID: number;
}

export interface SpecificQuestOptions extends ActivityTaskOptions {
	type: 'SpecificQuest';
	questID: number;
}

export type ActivityTaskData =
	| MonsterActivityTaskOptions
	| WoodcuttingActivityTaskOptions
	| CollectingOptions
	| RaidsOptions
	| GauntletOptions
	| YamaActivityTaskOptions
	| CastingActivityTaskOptions
	| EnchantingActivityTaskOptions
	| ConstructionActivityTaskOptions
	| HunterActivityTaskOptions
	| MasteringMixologyContractActivityTaskOptions
	| MasteringMixologyContractCreatingTaskOptions
	| SawmillActivityTaskOptions
	| ButlerActivityTaskOptions
	| FarmingActivityTaskOptions
	| HerbloreActivityTaskOptions
	| FletchingActivityTaskOptions
	| RunecraftActivityTaskOptions
	| TempleTrekkingActivityTaskOptions
	| TemporossActivityTaskOptions
	| PuroPuroActivityTaskOptions
	| KourendFavourActivityTaskOptions
	| AgilityActivityTaskOptions
	| InfernoOptions
	| TOAOptions
	| NexTaskOptions
	| ZalcanoActivityTaskOptions
	| TheatreOfBloodTaskOptions
	| GuardiansOfTheRiftActivityTaskOptions
	| GiantsFoundryActivityTaskOptions
	| NightmareZoneActivityTaskOptions
	| ShadesOfMortonOptions
	| ShadesOfMortonSacredOilOptions
	| ShadesOfMortonPyreLogsOptions
	| UnderwaterAgilityThievingTaskOptions
	| PickpocketActivityTaskOptions
	| BuryingActivityTaskOptions
	| ScatteringActivityTaskOptions
	| OfferingActivityTaskOptions
	| AnimatedArmourActivityTaskOptions
	| CookingActivityTaskOptions
	| CraftingActivityTaskOptions
	| FiremakingActivityTaskOptions
	| FishingActivityTaskOptions
	| MiningActivityTaskOptions
	| AncientMycologyActivityTaskOptions
	| ArchaicMiningActivityTaskOptions
	| MotherlodeMiningActivityTaskOptions
	| PlunderActivityTaskOptions
	| SmithingActivityTaskOptions
	| SmeltingActivityTaskOptions
	| TiaraRunecraftActivityTaskOptions
	| ClueActivityTaskOptions
	| AlchingActivityTaskOptions
	| DarkAltarOptions
	| OuraniaAltarOptions
	| GroupMonsterActivityTaskOptions
	| MahoganyHomesActivityTaskOptions
	| NightmareActivityTaskOptions
	| TitheFarmActivityTaskOptions
	| SepulchreActivityTaskOptions
	| ValeTotemsActivityTaskOptions
	| GnomeRestaurantActivityTaskOptions
	| SpecificQuestOptions
	| ActivityTaskOptionsWithNoChanges
	| TokkulShopOptions
	| BuyActivityTaskOptions
	| BeachCombingActivityTaskOptions
	| BirdhouseActivityTaskOptions
	| FightCavesActivityTaskOptions
	| ActivityTaskOptionsWithQuantity
	| MinigameActivityTaskOptionsWithNoChanges
	| BossActivityTaskOptions
	| CutLeapingFishActivityTaskOptions
	| CutLeapingFishActivityTaskOptions
	| CreateForestersRationsActivityTaskOptions
	| ColoTaskOptions
	| DoomTaskOptions
	| DiscoBloodbathActivityTaskOptions
	| BSOActivityTaskData;
