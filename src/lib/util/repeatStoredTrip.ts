import type {
	BathhouseTaskOptions,
	BrimstoneDistilleryTaskOptions,
	ConstructionContractsTaskOptions,
	DisassembleTaskOptions,
	DOAOptions,
	DungeoneeringOptions,
	KibbleOptions,
	MemoryHarvestOptions,
	MoktangTaskOptions,
	NewBossOptions,
	ResearchTaskOptions,
	TinkeringWorkshopOptions,
	TuraelsTrialsOptions
} from '@/lib/bso/bsoTypes.js';
import { kibbles } from '@/lib/bso/kibble.js';
import { divinationEnergies, memoryHarvestTypes } from '@/lib/bso/skills/divination.js';

import {
	ButtonBuilder,
	type ButtonMInteraction,
	ButtonStyle,
	idToUnixTs,
	interactionButtonPrompt,
	SpecialResponse
} from '@oldschoolgg/discord';
import { objectValues, Time } from '@oldschoolgg/toolkit';
import { Items } from 'oldschooljs';

import { activity_type_enum } from '@/prisma/main/enums.js';
import type { Activity } from '@/prisma/main.js';
import { ClueTiers } from '@/lib/clues/clueTiers.js';
import type { PvMMethod } from '@/lib/constants.js';
import { findTripBuyable } from '@/lib/data/buyables/tripBuyables.js';
import { SlayerActivityConstants } from '@/lib/minions/data/combatConstants.js';
import { autocompleteMonsters } from '@/lib/minions/data/killableMonsters/index.js';
import { runCommand } from '@/lib/settings/settings.js';
import { courses } from '@/lib/skilling/skills/agility.js';
import { CookingMethodEnum } from '@/lib/skilling/skills/cooking/cooking.js';
import {
	ensureValidStoredFishingTripIdentifier,
	FISHING_REWORK_MESSAGE,
	FishingStoredTripError
} from '@/lib/skilling/skills/fishing/fishingRework.js';
import Hunter from '@/lib/skilling/skills/hunter/hunter.js';
import type {
	ActivityTaskData,
	ActivityTaskOptionsWithQuantity,
	AgilityActivityTaskOptions,
	AlchingActivityTaskOptions,
	AncientMycologyActivityTaskOptions,
	AnimatedArmourActivityTaskOptions,
	ArchaicMiningActivityTaskOptions,
	BossActivityTaskOptions,
	BuryingActivityTaskOptions,
	ButlerActivityTaskOptions,
	BuyActivityTaskOptions,
	CastingActivityTaskOptions,
	ClueActivityTaskOptions,
	CollectingOptions,
	ColoTaskOptions,
	ConstructionActivityTaskOptions,
	CookingActivityTaskOptions,
	CraftingActivityTaskOptions,
	CreateForestersRationsActivityTaskOptions,
	CutLeapingFishActivityTaskOptions,
	DarkAltarOptions,
	DiscoBloodbathActivityTaskOptions,
	DoomTaskOptions,
	EnchantingActivityTaskOptions,
	FarmingActivityTaskOptions,
	FiremakingActivityTaskOptions,
	FishingActivityTaskOptions,
	FletchingActivityTaskOptions,
	GauntletOptions,
	GiantsFoundryActivityTaskOptions,
	GroupMonsterActivityTaskOptions,
	GuardiansOfTheRiftActivityTaskOptions,
	HerbloreActivityTaskOptions,
	HunterActivityTaskOptions,
	InfernoOptions,
	MahoganyHomesActivityTaskOptions,
	MasteringMixologyContractActivityTaskOptions,
	MasteringMixologyContractCreatingTaskOptions,
	MinigameActivityTaskOptionsWithNoChanges,
	MiningActivityTaskOptions,
	MonsterActivityTaskOptions,
	MotherlodeMiningActivityTaskOptions,
	NightmareActivityTaskOptions,
	NightmareZoneActivityTaskOptions,
	OfferingActivityTaskOptions,
	OuraniaAltarOptions,
	PickpocketActivityTaskOptions,
	PuroPuroActivityTaskOptions,
	RaidsOptions,
	RunecraftActivityTaskOptions,
	SawmillActivityTaskOptions,
	ScatteringActivityTaskOptions,
	SepulchreActivityTaskOptions,
	ShadesOfMortonOptions,
	ShadesOfMortonPyreLogsOptions,
	SmeltingActivityTaskOptions,
	SmithingActivityTaskOptions,
	TempleTrekkingActivityTaskOptions,
	TheatreOfBloodTaskOptions,
	TiaraRunecraftActivityTaskOptions,
	TOAOptions,
	UnderwaterAgilityThievingTaskOptions,
	ValeTotemsActivityTaskOptions,
	WoodcuttingActivityTaskOptions,
	YamaActivityTaskOptions,
	ZalcanoActivityTaskOptions
} from '@/lib/types/minions.js';
import { giantsFoundryAlloys } from '@/mahoji/lib/abstracted_commands/giantsFoundryCommand.js';
import puroOptions from '@/mahoji/lib/abstracted_commands/puroPuroCommand.js';
import { slayerNewTaskCommand } from '@/mahoji/lib/abstracted_commands/slayerTaskCommand.js';

export const taskCanBeRepeated = (activity: Activity, user: MUser, taskIndex: number) => {
	const data = ActivityManager.convertStoredActivityToFlatActivity(activity);
	if (data.type === activity_type_enum.Farming) {
		return taskIndex === 0 && data.autoFarmed;
	}
	if (activity.type === activity_type_enum.DiscoBloodbath && (activity.data as { isRave?: boolean }).isRave) {
		return false;
	}
	if (activity.type === activity_type_enum.ClueCompletion) {
		const realActivity = ActivityManager.convertStoredActivityToFlatActivity(activity) as ClueActivityTaskOptions;
		return (
			realActivity.implingID !== undefined ||
			user.owns(ClueTiers.find(clue => clue.id === realActivity.ci)!.scrollID)
		);
	}
	return !(
		[
			activity_type_enum.TearsOfGuthix,
			activity_type_enum.ShootingStars,
			activity_type_enum.Archon,
			activity_type_enum.BirthdayEvent,
			activity_type_enum.BlastFurnace,
			activity_type_enum.Easter,
			activity_type_enum.TokkulShop,
			activity_type_enum.FishingContest,
			activity_type_enum.BossEvent,
			activity_type_enum.Birdhouse,
			activity_type_enum.HalloweenMiniMinigame,
			activity_type_enum.BalthazarsBigBonanza,
			activity_type_enum.GuthixianCache,
			activity_type_enum.Birdhouse,
			activity_type_enum.StrongholdOfSecurity,
			activity_type_enum.CombatRing,
			activity_type_enum.ArchonEvent
		] as activity_type_enum[]
	).includes(activity.type);
};

async function canRepeatSlayerMonsterTrip(user: MUser, data: ActivityTaskData): Promise<boolean> {
	if (data.type !== activity_type_enum.MonsterKilling || !data.onTask) return true;
	const { assignedTask } = await user.fetchSlayerInfo();
	return Boolean(assignedTask?.monsters.includes(data.mi));
}

type ActivityMap = {
	[K in ActivityTaskData as K['type']]: K;
};

type MockedCommandOptions = {
	[key: string]: string | number | boolean | undefined | MockedCommandOptions;
};

const tripHandlers: {
	[K in keyof ActivityMap]: {
		commandName: string | ((data: ActivityMap[K]) => string);
		args: (data: ActivityMap[K]) => MockedCommandOptions;
	};
} = {
	[activity_type_enum.HalloweenMiniMinigame]: {
		commandName: 'm',
		args: () => ({})
	},
	[activity_type_enum.TrickOrTreat]: {
		commandName: 'm',
		args: () => ({})
	},
	[activity_type_enum.SnoozeSpellActive]: {
		commandName: 'm',
		args: () => ({})
	},
	[activity_type_enum.BossEvent]: {
		commandName: 'm',
		args: () => ({})
	},
	[activity_type_enum.GuthixianCache]: {
		commandName: 'm',
		args: () => ({})
	},
	[activity_type_enum.FishingContest]: { commandName: 'm', args: () => ({}) },
	[activity_type_enum.SpecificQuest]: {
		commandName: 'm',
		args: () => ({})
	},
	[activity_type_enum.HalloweenEvent]: {
		commandName: 'm',
		args: () => ({})
	},
	[activity_type_enum.BirthdayCollectIngredients]: {
		commandName: 'm',
		args: () => ({})
	},
	[activity_type_enum.Birdhouse]: {
		commandName: 'm',
		args: () => ({})
	},
	[activity_type_enum.StrongholdOfSecurity]: {
		commandName: 'm',
		args: () => ({})
	},
	[activity_type_enum.CombatRing]: {
		commandName: 'm',
		args: () => ({})
	},
	[activity_type_enum.TearsOfGuthix]: {
		commandName: 'm',
		args: () => ({})
	},
	[activity_type_enum.TokkulShop]: {
		commandName: 'm',
		args: () => ({})
	},
	[activity_type_enum.Buy]: {
		commandName: 'buy',
		args: (data: BuyActivityTaskOptions) => {
			const tripBuyable = findTripBuyable(data.itemID, data.quantity);
			return {
				name: tripBuyable?.displayName ?? Items.itemNameFromId(data.itemID),
				quantity:
					tripBuyable?.quantity && tripBuyable.quantity > 0
						? data.quantity / tripBuyable.quantity
						: data.quantity
			};
		}
	},
	[activity_type_enum.ShootingStars]: {
		commandName: 'm',
		args: () => ({})
	},
	[activity_type_enum.Archon]: {
		commandName: 'm',
		args: () => ({})
	},
	[activity_type_enum.ArchonEvent]: {
		commandName: 'm',
		args: () => ({})
	},
	[activity_type_enum.DiscoBloodbath]: {
		commandName: 'disco',
		args: (data: DiscoBloodbathActivityTaskOptions) => ({
			party: { club_name: data.club, crash: undefined }
		})
	},
	[activity_type_enum.BirthdayEvent]: {
		commandName: 'm',
		args: () => ({})
	},
	[activity_type_enum.BlastFurnace]: {
		commandName: 'm',
		args: () => ({})
	},
	[activity_type_enum.Mortimer]: {
		commandName: 'm',
		args: () => ({})
	},
	[activity_type_enum.Easter]: {
		commandName: 'm',
		args: () => ({})
	},
	[activity_type_enum.Revenants]: {
		commandName: 'm',
		args: () => ({})
	},
	[activity_type_enum.KourendFavour]: {
		commandName: 'm',
		args: () => ({})
	},
	[activity_type_enum.AerialFishing]: {
		commandName: 'activities',
		args: () => ({ aerial_fishing: {} })
	},
	[activity_type_enum.Agility]: {
		commandName: 'laps',
		args: (data: AgilityActivityTaskOptions) => ({
			name: courses.find(c => c.id === data.courseID)?.name ?? data.courseID.toString(),
			quantity: data.quantity,
			alch: Boolean(data.alch)
		})
	},
	[activity_type_enum.AgilityArena]: {
		commandName: 'minigames',
		args: (data: MinigameActivityTaskOptionsWithNoChanges) => ({
			agility_arena: { start: { quantity: data.quantity } }
		})
	},
	[activity_type_enum.Alching]: {
		commandName: 'activities',
		args: (data: AlchingActivityTaskOptions) => ({
			alch: { quantity: data.quantity, item: Items.itemNameFromId(data.itemID) }
		})
	},
	[activity_type_enum.AnimatedArmour]: {
		commandName: 'activities',
		args: (data: AnimatedArmourActivityTaskOptions) => ({
			warriors_guild: { action: 'tokens', quantity: data.quantity }
		})
	},
	[activity_type_enum.CamdozaalMining]: {
		commandName: 'activities',
		args: (data: ActivityTaskOptionsWithQuantity) => ({
			camdozaal: { action: 'mining', quantity: data.iQty }
		})
	},
	[activity_type_enum.CamdozaalSmithing]: {
		commandName: 'activities',
		args: (data: ActivityTaskOptionsWithQuantity) => ({
			camdozaal: { action: 'smithing', quantity: data.quantity }
		})
	},
	[activity_type_enum.CamdozaalFishing]: {
		commandName: 'activities',
		args: (data: ActivityTaskOptionsWithQuantity) => ({
			camdozaal: { action: 'fishing', quantity: data.iQty }
		})
	},
	[activity_type_enum.GemstoneFishing]: {
		commandName: 'activities',
		args: (data: ActivityTaskOptionsWithQuantity) => ({
			gemstone_fishing: { quantity: data.iQty }
		})
	},
	[activity_type_enum.AncientMycology]: {
		commandName: 'activities',
		args: (data: AncientMycologyActivityTaskOptions | ActivityTaskOptionsWithQuantity) => ({
			ancient_mycology: {
				growth: (data as AncientMycologyActivityTaskOptions).woodName,
				quantity: data.iQty
			}
		})
	},
	[activity_type_enum.ArchaicMining]: {
		commandName: 'activities',
		args: (data: ArchaicMiningActivityTaskOptions | ActivityTaskOptionsWithQuantity) => ({
			archaic_mining: {
				type: (data as ArchaicMiningActivityTaskOptions).miningType,
				quantity: data.iQty
			}
		})
	},
	[activity_type_enum.BarbarianAssault]: {
		commandName: 'minigames',
		args: () => ({ barb_assault: { start: {} } })
	},
	[activity_type_enum.BigChompyBirdHunting]: {
		commandName: 'activities',
		args: () => ({ chompy_hunt: { action: 'start' } })
	},
	[activity_type_enum.Smelting]: {
		commandName: 'smelt',
		args: (data: SmeltingActivityTaskOptions) => ({
			name: Items.itemNameFromId(data.barID),
			quantity: data.quantity,
			blast_furnace: data.blastf
		})
	},
	[activity_type_enum.Burying]: {
		commandName: 'activities',
		args: (data: BuryingActivityTaskOptions) => ({
			bury: { quantity: data.quantity, name: Items.itemNameFromId(data.boneID) }
		})
	},
	[activity_type_enum.Scattering]: {
		commandName: 'activities',
		args: (data: ScatteringActivityTaskOptions) => ({
			scatter: { quantity: data.quantity, name: Items.itemNameFromId(data.ashID) }
		})
	},
	[activity_type_enum.Casting]: {
		commandName: 'activities',
		args: (data: CastingActivityTaskOptions) => ({ cast: { spell: data.spellID, quantity: data.quantity } })
	},
	[activity_type_enum.CastleWars]: {
		commandName: 'minigames',
		args: (data: MinigameActivityTaskOptionsWithNoChanges) => ({
			castle_wars: { start: { quantity: data.quantity } }
		})
	},
	[activity_type_enum.ChampionsChallenge]: {
		commandName: 'activities',
		args: () => ({ champions_challenge: {} })
	},
	[activity_type_enum.MyNotes]: {
		commandName: 'activities',
		args: () => ({ my_notes: {} })
	},
	[activity_type_enum.BeachCombing]: {
		commandName: 'activities',
		args: data => ({ beach_combing: { focus: data.method, minutes: data.minutes } })
	},
	[activity_type_enum.Collecting]: {
		commandName: 'activities',
		args: (data: CollectingOptions) => ({
			collect: {
				item: Items.itemNameFromId(data.collectableID),
				no_stams: data.noStaminas,
				quantity: data.quantity
			}
		})
	},
	[activity_type_enum.Construction]: {
		commandName: 'build',
		args: (data: ConstructionActivityTaskOptions) => ({ name: data.objectID, quantity: data.quantity })
	},
	[activity_type_enum.Cooking]: {
		commandName: 'cook',
		args: (data: CookingActivityTaskOptions) => ({
			name:
				data.method === CookingMethodEnum.KarambwanShop
					? 'Karambwan Shop Cook + Drop'
					: Items.itemNameFromId(data.cookableID),
			quantity: data.quantity
		})
	},
	[activity_type_enum.Crafting]: {
		commandName: 'craft',
		args: (data: CraftingActivityTaskOptions) => ({
			name: Items.itemNameFromId(data.craftableID),
			quantity: data.quantity
		})
	},
	[activity_type_enum.Cyclops]: {
		commandName: 'activities',
		args: (data: ActivityTaskOptionsWithQuantity) => ({
			warriors_guild: { action: 'cyclops', quantity: data.quantity }
		})
	},
	[activity_type_enum.DarkAltar]: {
		commandName: 'runecraft',
		args: (data: DarkAltarOptions) => ({
			rune: `${data.rune} rune (zeah)`,
			extracts: data.useExtracts
		})
	},
	[activity_type_enum.OuraniaAltar]: {
		commandName: 'runecraft',
		args: (data: OuraniaAltarOptions) => ({
			rune: 'ourania altar',
			usestams: data.stamina,
			daeyalt_essence: data.daeyalt,
			quantity: data.quantity
		})
	},
	[activity_type_enum.Runecraft]: {
		commandName: 'runecraft',
		args: (data: RunecraftActivityTaskOptions) => ({
			rune: Items.itemNameFromId(data.runeID),
			quantity: data.essenceQuantity,
			daeyalt_essence: data.daeyaltEssence,
			usestams: data.useStaminas,
			extracts: data.useExtracts
		})
	},
	[activity_type_enum.TiaraRunecraft]: {
		commandName: 'runecraft',
		args: (data: TiaraRunecraftActivityTaskOptions) => ({
			rune: Items.itemNameFromId(data.tiaraID),
			quantity: data.tiaraQuantity
		})
	},
	[activity_type_enum.Enchanting]: {
		commandName: 'activities',
		args: (data: EnchantingActivityTaskOptions) => ({
			enchant: { quantity: data.quantity, name: Items.itemNameFromId(data.itemID) }
		})
	},
	[activity_type_enum.Farming]: {
		commandName: 'farming',
		args: (data: FarmingActivityTaskOptions) =>
			data.autoFarmed
				? {
						auto_farm: {}
					}
				: {}
	},
	[activity_type_enum.FightCaves]: {
		commandName: 'activities',
		args: () => ({ fight_caves: {} })
	},
	[activity_type_enum.Firemaking]: {
		commandName: 'light',
		args: (data: FiremakingActivityTaskOptions) => ({
			name: Items.itemNameFromId(data.burnableID),
			quantity: data.quantity
		})
	},
	[activity_type_enum.Fishing]: {
		commandName: 'fish',
		args: (data: FishingActivityTaskOptions) => {
			const fish = ensureValidStoredFishingTripIdentifier(data);

			return {
				name: fish.name,
				quantity: data.iQty,
				powerfish: data.powerfish ?? false,
				spirit_flakes: data.spiritFlakePreference ?? data.spiritFlakes ?? false,
				shark_lure: data.sharkLurePreference ?? data.sharkLureQuantity ?? 0
			};
		}
	},
	[activity_type_enum.FishingTrawler]: {
		commandName: 'minigames',
		args: () => ({ fishing_trawler: { start: {} } })
	},
	[activity_type_enum.Fletching]: {
		commandName: 'fletch',
		args: (data: FletchingActivityTaskOptions) => ({ name: data.fletchableName, quantity: data.quantity })
	},
	[activity_type_enum.Gauntlet]: {
		commandName: 'minigames',
		args: (data: GauntletOptions) => ({ gauntlet: { start: { corrupted: data.corrupted } } })
	},
	[activity_type_enum.GloryCharging]: {
		commandName: 'activities',
		args: (data: ActivityTaskOptionsWithQuantity) => ({ charge: { item: 'glory', quantity: data.quantity } })
	},
	[activity_type_enum.GloryUncharging]: {
		commandName: 'activities',
		args: (data: ActivityTaskOptionsWithQuantity) => ({
			charge: { item: 'glory_uncharge', quantity: data.quantity }
		})
	},
	[activity_type_enum.GnomeRestaurant]: {
		commandName: 'minigames',
		args: () => ({ gnome_restaurant: { start: {} } })
	},
	[activity_type_enum.GroupMonsterKilling]: {
		commandName: 'mass',
		args: (data: GroupMonsterActivityTaskOptions) => ({
			monster: autocompleteMonsters.find(i => i.id === data.mi)?.name ?? data.mi.toString()
		})
	},
	[activity_type_enum.Yama]: {
		commandName: 'k',
		args: (data: YamaActivityTaskOptions) => ({
			name: 'Yama',
			quantity: data.iQty,
			solo: data.solo
		})
	},
	[activity_type_enum.Herblore]: {
		commandName: 'mix',
		args: (data: HerbloreActivityTaskOptions) => ({
			name: Items.itemNameFromId(data.mixableID),
			quantity: data.quantity,
			zahur: data.zahur
		})
	},
	[activity_type_enum.CutLeapingFish]: {
		commandName: 'cook',
		args: (data: CutLeapingFishActivityTaskOptions) => ({
			name: Items.itemNameFromId(data.fishID),
			quantity: data.quantity
		})
	},
	[activity_type_enum.CreateForestersRations]: {
		commandName: 'cook',
		args: (data: CreateForestersRationsActivityTaskOptions) => ({
			name: data.rationName,
			quantity: data.quantity
		})
	},
	[activity_type_enum.Hunter]: {
		commandName: 'hunt',
		args: (data: HunterActivityTaskOptions) => ({
			name: Hunter.Creatures.find(i => i.id === data.creatureID)?.name ?? data.creatureID.toString(),
			quantity: data.quantity,
			hunter_potion: data.usingHuntPotion,
			stamina_potions: data.usingStaminaPotion
		})
	},
	[activity_type_enum.Inferno]: {
		commandName: 'activities',
		args: (data: InfernoOptions) => ({ inferno: { action: 'start', emerged: data.isEmergedZuk } })
	},
	[activity_type_enum.LastManStanding]: {
		commandName: 'minigames',
		args: () => ({ lms: { start: {} } })
	},
	[activity_type_enum.MageArena]: {
		commandName: 'activities',
		args: () => ({ other: { activity: activity_type_enum.MageArena } })
	},
	[activity_type_enum.MageArena2]: {
		commandName: 'activities',
		args: () => ({ other: { activity: activity_type_enum.MageArena2 } })
	},
	[activity_type_enum.MageTrainingArena]: {
		commandName: 'minigames',
		args: () => ({ mage_training_arena: { start: {} } })
	},
	[activity_type_enum.MahoganyHomes]: {
		commandName: 'minigames',
		args: (data: MahoganyHomesActivityTaskOptions) => ({ mahogany_homes: { start: { tier: data.tier } } })
	},
	[activity_type_enum.MixologyPasteCreation]: {
		commandName: 'minigames',
		args: (data: MasteringMixologyContractCreatingTaskOptions) => ({
			mastering_mixology: {
				create: {
					herb: data.herbName,
					quantity: data.quantity
				}
			}
		})
	},
	[activity_type_enum.MasteringMixologyContract]: {
		commandName: 'minigames',
		args: (data: MasteringMixologyContractActivityTaskOptions) => ({
			mastering_mixology: {
				start: {
					contracts: data.quantity
				}
			}
		})
	},
	[activity_type_enum.Mining]: {
		commandName: 'mine',
		args: (data: MiningActivityTaskOptions) => ({
			name: data.oreID,
			quantity: data.iQty,
			powermine: data.powermine
		})
	},
	[activity_type_enum.MotherlodeMining]: {
		commandName: 'mine',
		args: (data: MotherlodeMiningActivityTaskOptions) => ({
			name: 'Motherlode mine',
			quantity: data.iQty
		})
	},
	[activity_type_enum.MonsterKilling]: {
		commandName: 'k',
		args: (data: MonsterActivityTaskOptions) => {
			let method: PvMMethod = 'none';
			if (data.usingCannon || data.cannonMulti) method = 'cannon';
			if (data.chinning) method = 'chinning';
			else if (data.bob === SlayerActivityConstants.IceBarrage) method = 'barrage';
			else if (data.bob === SlayerActivityConstants.IceBurst) method = 'burst';
			return {
				name: autocompleteMonsters.find(i => i.id === data.mi)?.name ?? data.mi?.toString(),
				quantity: data.iQty,
				method,
				wilderness: data.isInWilderness
			};
		}
	},
	[activity_type_enum.Nex]: {
		commandName: 'k',
		args: (data: BossActivityTaskOptions) => {
			return {
				name: `nex ${data.users.length === 1 ? 'solo' : 'mass'}`,
				quantity: data.users.length === 1 ? data.quantity : undefined
			};
		}
	},
	[activity_type_enum.Zalcano]: {
		commandName: 'k',
		args: (data: ZalcanoActivityTaskOptions) => ({
			name: 'zalcano',
			quantity: data.quantity
		})
	},
	[activity_type_enum.Tempoross]: {
		commandName: 'k',
		args: () => ({
			name: 'tempoross'
		})
	},
	[activity_type_enum.Wintertodt]: {
		commandName: 'k',
		args: (data: MinigameActivityTaskOptionsWithNoChanges) => ({
			name: 'wintertodt',
			quantity: data.quantity
		})
	},
	[activity_type_enum.Nightmare]: {
		commandName: 'k',
		args: (data: NightmareActivityTaskOptions) => ({
			name: data.isPhosani ? 'phosani nightmare' : data.method === 'mass' ? 'mass nightmare' : 'solo nightmare',
			quantity: data.quantity
		})
	},
	[activity_type_enum.Offering]: {
		commandName: 'offer',
		args: (data: OfferingActivityTaskOptions) => ({
			quantity: data.quantity,
			name: Items.itemNameFromId(data.boneID)
		})
	},
	[activity_type_enum.PestControl]: {
		commandName: 'minigames',
		args: () => ({ pest_control: { start: {} } })
	},
	[activity_type_enum.Pickpocket]: {
		commandName: 'steal',
		args: (data: PickpocketActivityTaskOptions) => ({ name: data.monsterID, quantity: data.quantity })
	},
	[activity_type_enum.Plunder]: {
		commandName: 'minigames',
		args: () => ({ pyramid_plunder: {} })
	},
	[activity_type_enum.PuroPuro]: {
		commandName: 'activities',
		args: (data: PuroPuroActivityTaskOptions) => {
			const implingName =
				(data.implingTier !== null
					? puroOptions.find(option => option.tier === data.implingTier)?.name
					: null) ?? puroOptions[0].name;

			return {
				puro_puro: { impling: implingName, dark_lure: data.darkLure }
			};
		}
	},
	[activity_type_enum.Questing]: {
		commandName: 'activities',
		args: () => ({
			quest: {}
		})
	},
	[activity_type_enum.Raids]: {
		commandName: 'raid',
		args: (data: RaidsOptions) => {
			return {
				cox: {
					start: {
						challenge_mode: data.challengeMode,
						type: data.isFakeMass ? 'fakemass' : data.users.length === 1 ? 'solo' : 'mass',
						max_team_size: data.maxSizeInput,
						quantity: data.quantity
					}
				}
			};
		}
	},
	[activity_type_enum.RoguesDenMaze]: {
		commandName: 'minigames',
		args: () => ({
			rogues_den: {}
		})
	},
	[activity_type_enum.Sawmill]: {
		commandName: 'activities',
		args: (data: SawmillActivityTaskOptions) => ({
			plank_make: { action: 'sawmill', quantity: data.plankQuantity, type: Items.itemNameFromId(data.plankID) }
		})
	},
	[activity_type_enum.Butler]: {
		commandName: 'activities',
		args: (data: ButlerActivityTaskOptions) => ({
			plank_make: { action: 'butler', quantity: data.plankQuantity, type: Items.itemNameFromId(data.plankID) }
		})
	},
	[activity_type_enum.Sepulchre]: {
		commandName: 'minigames',
		args: (data: SepulchreActivityTaskOptions) => {
			const fletch = data.fletch?.id;
			return { sepulchre: { start: { fletching: fletch } } };
		}
	},
	[activity_type_enum.Smithing]: {
		commandName: 'smith',
		args: (data: SmithingActivityTaskOptions) => ({
			name: Items.itemNameFromId(data.smithedBarID),
			quantity: data.quantity
		})
	},
	[activity_type_enum.SoulWars]: {
		commandName: 'minigames',
		args: () => ({ soul_wars: { start: {} } })
	},
	[activity_type_enum.TheatreOfBlood]: {
		commandName: 'raid',
		args: (data: TheatreOfBloodTaskOptions) => ({
			tob: {
				start: {
					hard_mode: data.hardMode,
					solo: data.solo,
					quantity: data.quantity
				}
			}
		})
	},
	[activity_type_enum.TitheFarm]: {
		commandName: 'farming',
		args: () => ({ tithe_farm: {} })
	},
	[activity_type_enum.Trekking]: {
		commandName: 'minigames',
		args: (data: TempleTrekkingActivityTaskOptions) => ({
			temple_trek: { start: { difficulty: data.difficulty, quantity: data.quantity } }
		})
	},
	[activity_type_enum.TroubleBrewing]: {
		commandName: 'minigames',
		args: () => ({ trouble_brewing: { start: {} } })
	},
	[activity_type_enum.ValeTotems]: {
		commandName: 'minigames',
		args: (data: ValeTotemsActivityTaskOptions) => {
			return { vale_totems: { start: { item_to_fletch: data.itemId, stamina_pot: data.staminaPot } } };
		}
	},
	[activity_type_enum.VolcanicMine]: {
		commandName: 'minigames',
		args: (data: ActivityTaskOptionsWithQuantity) => ({ volcanic_mine: { start: { quantity: data.quantity } } })
	},
	[activity_type_enum.WealthCharging]: {
		commandName: 'activities',
		args: (data: ActivityTaskOptionsWithQuantity) => ({ charge: { item: 'wealth', quantity: data.quantity } })
	},
	[activity_type_enum.Woodcutting]: {
		commandName: 'chop',
		args: (data: WoodcuttingActivityTaskOptions) => ({
			name: Items.itemNameFromId(data.logID),
			quantity: data.iQty,
			powerchop: data.powerchopping,
			forestry_events: data.forestry,
			twitchers_gloves: data.twitchers
		})
	},
	[activity_type_enum.VasaMagus]: {
		commandName: 'k',
		args: (data: NewBossOptions) => ({
			name: 'vasa',
			quantity: data.quantity
		})
	},
	[activity_type_enum.OuraniaDeliveryService]: {
		commandName: 'bsominigames',
		args: () => ({
			ourania_delivery_service: {
				start: {}
			}
		})
	},
	[activity_type_enum.MonkeyRumble]: {
		commandName: 'bsominigames',
		args: () => ({
			monkey_rumble: {
				start: {}
			}
		})
	},
	[activity_type_enum.BaxtorianBathhouses]: {
		commandName: 'bsominigames',
		args: (data: BathhouseTaskOptions) => ({
			baxtorian_bathhouses: {
				start: { tier: data.tier, heating: data.ore, water_mixture: data.mixture }
			}
		})
	},
	[activity_type_enum.Naxxus]: {
		commandName: 'k',
		args: (data: ActivityTaskOptionsWithQuantity) => ({
			name: 'Naxxus',
			quantity: data.quantity
		})
	},
	[activity_type_enum.Moktang]: {
		commandName: 'k',
		args: (data: MoktangTaskOptions) => ({
			name: 'Moktang',
			quantity: data.qty
		})
	},
	[activity_type_enum.KingGoldemar]: {
		commandName: 'k',
		args: (data: NewBossOptions) => ({
			name: `King Goldemar ${data.users.length === 1 ? 'solo' : 'mass'}`
		})
	},
	[activity_type_enum.KalphiteKing]: {
		commandName: 'k',
		args: (data: BossActivityTaskOptions) => ({
			name: `Kalphite King ${data.users.length === 1 ? 'solo' : 'mass'}`,
			quantity: data.users.length === 1 ? data.quantity : undefined
		})
	},
	[activity_type_enum.Ignecarus]: {
		commandName: 'k',
		args: (data: NewBossOptions) => ({
			name: `Ignecarus ${data.users.length === 1 ? 'solo' : 'mass'}`
		})
	},
	[activity_type_enum.BurningDominion]: {
		commandName: 'k',
		args: () => ({
			name: 'Burning Dominion'
		})
	},
	[activity_type_enum.KibbleMaking]: {
		commandName: 'kibble',
		args: (data: KibbleOptions) => ({
			kibble: kibbles.find(i => i.type === data.kibbleType)?.item.name,
			quantity: data.quantity
		})
	},
	[activity_type_enum.Dungeoneering]: {
		commandName: 'dg',
		args: (data: DungeoneeringOptions) => ({
			start: {
				floor: data.floor,
				solo: data.users.length === 1
			}
		})
	},
	[activity_type_enum.Disassembling]: {
		commandName: 'invention',
		args: (data: DisassembleTaskOptions) => ({
			disassemble: {
				name: Items.itemNameFromId(data.i),
				quantity: data.qty
			}
		})
	},
	[activity_type_enum.Research]: {
		commandName: 'invention',
		args: (data: ResearchTaskOptions) => ({
			research: {
				material: data.material,
				quantity: data.quantity
			}
		})
	},
	[activity_type_enum.ClueCompletion]: {
		commandName: 'clue',
		args: (data: ClueActivityTaskOptions) => ({ tier: data.ci, quantity: data.q })
	},
	[activity_type_enum.FistOfGuthix]: {
		commandName: 'bsominigames',
		args: () => ({
			fist_of_guthix: {
				start: {}
			}
		})
	},
	[activity_type_enum.StealingCreation]: {
		commandName: 'bsominigames',
		args: () => ({
			stealing_creation: {
				start: {}
			}
		})
	},
	[activity_type_enum.GiantsFoundry]: {
		commandName: 'minigames',
		args: (data: GiantsFoundryActivityTaskOptions) => ({
			giants_foundry: {
				start: { name: giantsFoundryAlloys.find(i => i.id === data.alloyID)?.name, quantity: data.quantity }
			}
		})
	},
	[activity_type_enum.GuardiansOfTheRift]: {
		commandName: 'minigames',
		args: (data: GuardiansOfTheRiftActivityTaskOptions) => ({
			gotr: {
				start: { combination_runes: data.combinationRunes }
			}
		})
	},
	[activity_type_enum.TinkeringWorkshop]: {
		commandName: 'bsominigames',
		args: (data: TinkeringWorkshopOptions) => ({
			tinkering_workshop: {
				start: {
					material: data.material
				}
			}
		})
	},
	[activity_type_enum.NightmareZone]: {
		commandName: 'minigames',
		args: (data: NightmareZoneActivityTaskOptions) => ({
			nmz: {
				start: { strategy: data.strategy }
			}
		})
	},
	[activity_type_enum.ShadesOfMorton]: {
		commandName: 'minigames',
		args: (data: ShadesOfMortonOptions) => ({
			shades_of_morton: {
				start: { shade: data.shadeID, logs: Items.itemNameFromId(data.logID) }
			}
		})
	},
	[activity_type_enum.ShadesOfMortonSacredOil]: {
		commandName: 'minigames',
		args: () => ({
			shades_of_morton: { sacred_oil: {} }
		})
	},
	[activity_type_enum.ShadesOfMortonPyreLogs]: {
		commandName: 'minigames',
		args: (data: ShadesOfMortonPyreLogsOptions) => ({
			shades_of_morton: { create_pyre_logs: { logs: Items.itemNameFromId(data.logID) } }
		})
	},
	[activity_type_enum.TombsOfAmascut]: {
		commandName: 'raid',
		args: (data: TOAOptions) => ({
			toa: {
				start: {
					raid_level: data.raidLevel,
					max_team_size: data.users.length,
					solo: data.users.length === 1,
					quantity: data.quantity
				}
			}
		})
	},
	[activity_type_enum.BalthazarsBigBonanza]: {
		commandName: 'bsominigames',
		args: () => ({
			balthazars_big_bonanza: {
				start: {}
			}
		})
	},
	[activity_type_enum.UnderwaterAgilityThieving]: {
		commandName: 'activities',
		args: (data: UnderwaterAgilityThievingTaskOptions) => ({
			underwater: {
				agility_thieving: {
					training_skill: data.trainingSkill,
					minutes: data.minutes ?? Math.max(1, Math.floor(data.duration / Time.Minute)),
					no_stams: data.noStams
				}
			}
		})
	},
	[activity_type_enum.DriftNet]: {
		commandName: 'activities',
		args: (data: ActivityTaskOptionsWithQuantity) => ({
			underwater: {
				drift_net_fishing: {
					minutes: data.minutes ?? Math.max(1, Math.floor(data.duration / Time.Minute))
				}
			}
		})
	},
	[activity_type_enum.DepthsOfAtlantis]: {
		commandName: 'raid',
		args: (data: DOAOptions) => ({
			doa: {
				start: {
					challenge_mode: data.cm,
					solo: data.users.length === 1 ? true : undefined,
					quantity: data.quantity
				}
			}
		})
	},
	[activity_type_enum.MemoryHarvest]: {
		commandName: 'divination',
		args: (data: MemoryHarvestOptions) => ({
			harvest_memories: {
				energy: divinationEnergies.find(i => i.item.id === data.e)!.type,
				type: memoryHarvestTypes[data.t].id
			}
		})
	},
	[activity_type_enum.TuraelsTrials]: {
		commandName: 'bsominigames',
		args: (_data: TuraelsTrialsOptions) => ({
			turaels_trials: {
				start: {
					method: _data.m
				}
			}
		})
	},
	[activity_type_enum.BrimstoneDistillery]: {
		commandName: 'bsominigames',
		args: (data: BrimstoneDistilleryTaskOptions) => ({
			brimstone_distillery: {
				start: {
					recipe: data.recipe
				}
			}
		})
	},
	[activity_type_enum.ConstructionContracts]: {
		commandName: 'bsominigames',
		args: (data: ConstructionContractsTaskOptions) => ({
			construction_contracts: {
				start: {
					recipe: data.recipe
				}
			}
		})
	},
	[activity_type_enum.Colosseum]: {
		commandName: 'k',
		args: (data: ColoTaskOptions) => ({
			name: 'colosseum',
			quantity: data.quantity
		})
	},
	[activity_type_enum.DoomOfMokhaiotl]: {
		commandName: 'delves',
		args: (data: DoomTaskOptions) => ({
			doom: {
				target_delve: data.targetDelve,
				quantity: data.quantity,
				stop_on_unique: data.stopOnUnique,
				disable_zcb_boost: data.disableZcbBoost === true ? true : undefined
			}
		})
	}
} as const;

for (const type of objectValues(activity_type_enum)) {
	if (!tripHandlers[type]) {
		throw new Error(`Missing trip handler for ${type}`);
	}
}

export async function fetchRepeatTrips(user: MUser): Promise<Activity[]> {
	const res: Activity[] = await prisma.activity.findMany({
		where: {
			user_id: BigInt(user.id),
			finish_date: {
				gt: new Date(Date.now() - Time.Day * 7)
			}
		},
		orderBy: {
			id: 'desc'
		},
		take: 30
	});
	const filtered: Activity[] = [];
	let tripIndex = -1;
	for (const trip of res) {
		tripIndex++;
		if (!taskCanBeRepeated(trip, user, tripIndex)) continue;
		const data = ActivityManager.convertStoredActivityToFlatActivity(trip);
		if (!(await canRepeatSlayerMonsterTrip(user, data))) continue;
		if (!filtered.some(i => i.type === trip.type)) {
			filtered.push(trip);
		}
	}
	return filtered;
}

async function getRepeatableAlternatives(user: MUser, skippedActivity: Activity, limit: number) {
	const trips = await fetchRepeatTrips(user);
	const alternatives: Activity[] = [];
	for (const trip of trips) {
		if (trip.type === skippedActivity.type) continue;
		alternatives.push(trip);
		if (alternatives.length >= limit) break;
	}
	return alternatives;
}

function makeRepeatTripButtonForActivity(activity: Activity) {
	return new ButtonBuilder()
		.setLabel(`Repeat ${activity.type}`)
		.setCustomId(`REPEAT_TRIP_${activity.type}`)
		.setStyle(ButtonStyle.Secondary);
}

export async function makeRepeatTripButtons(user: MUser) {
	const trips = await fetchRepeatTrips(user);
	const limit = Math.min((await user.fetchPerkTier()) + 1, 5);

	const buttons: ButtonBuilder[] = [];
	for (const trip of trips.slice(0, limit)) {
		buttons.push(makeRepeatTripButtonForActivity(trip));
	}
	return buttons;
}
const SlayerTaskFinishedPromptID = {
	NewTask: 'DYN_SLAYER_TASK_FINISHED_NEW_TASK',
	RepeatAnyway: 'DYN_SLAYER_TASK_FINISHED_REPEAT_ANYWAY',
	RepeatAlternativePrefix: 'DYN_SLAYER_TASK_FINISHED_REPEAT_ACTIVITY_'
} as const;

function makeSlayerTaskFinishedRepeatButton(activity: Activity) {
	return new ButtonBuilder()
		.setLabel(`Repeat ${activity.type}`)
		.setCustomId(`${SlayerTaskFinishedPromptID.RepeatAlternativePrefix}${activity.id.toString()}`)
		.setStyle(ButtonStyle.Secondary);
}

async function replyToCollectedButton(interaction: OSInteraction, response: Awaited<CommandResponse>) {
	if (
		response === SpecialResponse.PaginatedMessageResponse ||
		response === SpecialResponse.SilentErrorResponse ||
		response === SpecialResponse.RespondedManually
	) {
		return;
	}
	await interaction.reply(response);
}

function toOSInteraction(
	buttonInteraction: ButtonMInteraction,
	sourceInteraction: OSInteraction,
	user: MUser
): OSInteraction {
	const osInteraction = buttonInteraction as unknown as OSInteraction;
	osInteraction.user = user;
	Object.defineProperty(osInteraction, 'rng', {
		value: sourceInteraction.rng,
		configurable: true
	});
	return osInteraction;
}

async function handleSlayerTaskFinishedPrompt(
	user: MUser,
	interaction: OSInteraction,
	activity: Activity,
	timeout: number
): Promise<SpecialResponse.RespondedManually> {
	const alternatives = await getRepeatableAlternatives(user, activity, 2);
	const selectedInteraction = await interactionButtonPrompt({
		interaction,
		content: 'Your slayer task has ended, what would you like to do?',
		ephemeral: true,
		timeout,
		users: [user.id],
		buttons: [
			new ButtonBuilder()
				.setLabel('Get a new task')
				.setCustomId(SlayerTaskFinishedPromptID.NewTask)
				.setStyle(ButtonStyle.Secondary),
			new ButtonBuilder()
				.setLabel('Repeat anyway')
				.setCustomId(SlayerTaskFinishedPromptID.RepeatAnyway)
				.setStyle(ButtonStyle.Secondary),
			...alternatives.map(makeSlayerTaskFinishedRepeatButton)
		],
		timeoutContent: 'Your slayer task prompt timed out.'
	});

	if (!selectedInteraction?.customId) {
		return SpecialResponse.RespondedManually;
	}
	const actionInteraction = toOSInteraction(selectedInteraction, interaction, user);

	if (selectedInteraction.customId === SlayerTaskFinishedPromptID.NewTask) {
		const response = await slayerNewTaskCommand({
			user,
			interaction: actionInteraction,
			showButtons: true,
			ephemeralButtonResponse: false
		});
		await replyToCollectedButton(actionInteraction, response);
		return SpecialResponse.RespondedManually;
	}

	if (selectedInteraction.customId === SlayerTaskFinishedPromptID.RepeatAnyway) {
		const response = await repeatTrip(user, actionInteraction, activity);
		await replyToCollectedButton(actionInteraction, response);
		return SpecialResponse.RespondedManually;
	}

	const selectedActivityID = selectedInteraction.customId.replace(
		SlayerTaskFinishedPromptID.RepeatAlternativePrefix,
		''
	);
	const selectedActivity = alternatives.find(alternative => alternative.id.toString() === selectedActivityID);
	if (!selectedActivity) {
		await actionInteraction.reply({ content: "Couldn't find that trip to repeat.", ephemeral: true });
		return SpecialResponse.RespondedManually;
	}

	const response = await repeatTrip(user, actionInteraction, selectedActivity);
	await replyToCollectedButton(actionInteraction, response);
	return SpecialResponse.RespondedManually;
}

export async function repeatTrip(
	user: MUser,
	interaction: OSInteraction,
	activity: Activity,
	options?: { showSlayerTaskIntervention?: boolean; slayerTaskInterventionTimeout?: number }
): CommandResponse {
	if (!activity || !activity.data || !activity.type) {
		return { content: "Couldn't find any trip to repeat.", ephemeral: true };
	}
	const handler = tripHandlers[activity.type];
	const args: ActivityTaskData = ActivityManager.convertStoredActivityToFlatActivity(activity, interaction);

	if (
		activity.type === activity_type_enum.MonsterKilling &&
		options?.showSlayerTaskIntervention &&
		!(await canRepeatSlayerMonsterTrip(user, args))
	) {
		return handleSlayerTaskFinishedPrompt(
			user,
			interaction,
			activity,
			options.slayerTaskInterventionTimeout ?? 15_000
		);
	}
	let commandArgs: CommandOptions;
	try {
		commandArgs = handler.args(args as any) as CommandOptions;
	} catch (err) {
		if (err instanceof FishingStoredTripError) {
			return { content: FISHING_REWORK_MESSAGE, ephemeral: true };
		}
		throw err;
	}
	const commandName =
		typeof handler.commandName === 'function' ? handler.commandName(args as any) : handler.commandName;
	const continueDeltaMillis = interaction.createdTimestamp - idToUnixTs(interaction.messageId);
	return runCommand({
		commandName,
		isContinue: true,
		args: commandArgs,
		interaction,
		user,
		continueDeltaMillis
		// TODO: continueDeltaMillis: interaction.createdAt.getTime() - (interaction.message?.createdTimestamp ?? 0)
	});
}
