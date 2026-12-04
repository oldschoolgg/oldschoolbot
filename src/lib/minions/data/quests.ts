import { sumArr, Time } from '@oldschoolgg/toolkit';
import { Bank, EItem } from 'oldschooljs';

import type { Skills } from '@/lib/types/index.js';

interface Quest {
	id: QuestID;
	qp: number;
	name: string;
	skillReqs?: Skills;
	ironmanSkillReqs?: Skills;
	qpReq?: number;
	rewards?: Bank;
	skillsRewards?: Partial<Skills>;
	combatLevelReq?: number;
	prerequisitesQuests?: QuestID[];
	calcTime: (user: MUser) => number;
}

export enum QuestID {
	DesertTreasureII = 1,
	ThePathOfGlouphrie = 2,
	ChildrenOfTheSun = 3,
	DefenderOfVarrock = 4,
	TheRibbitingTaleOfALillyPadLabourDispute = 5,
	PerilousMoons = 6,
	AtFirstLight = 7,
	TwilightsPromise = 8,
	TheHeartOfDarkness = 9,
	DeathOnTheIsle = 10,
	MeatAndGreet = 11,
	EthicallyAcquiredAntiquities = 12,
	WhileGuthixSleeps = 13,
	TheCurseOfArrav = 14,
	TheFinalDawn = 15,
	'Scrambled!' = 16,
	ShadowsOfCustodia = 17,
	TutorialIsland = 18,
	AKingdomDivided = 19,
	TheIdesOfMilk = 20,
  Pandemonium = 21
}

export const quests: Quest[] = [
	{
		id: QuestID.DesertTreasureII,
		qp: 5,
		name: 'Desert Treasure II - The Fallen Empire',
		skillReqs: {
			firemaking: 75,
			magic: 75,
			thieving: 70,
			herblore: 62,
			runecraft: 60,
			construction: 60
		},
		combatLevelReq: 110,
		qpReq: 150,
		rewards: new Bank().add(28_409, 3).add('Ring of shadows').freeze(),
		calcTime: (user: MUser) => {
			let duration = Time.Hour * 3;
			if (user.combatLevel < 100) {
				duration += Time.Minute * 30;
			}
			if (user.combatLevel < 90) {
				duration += Time.Minute * 40;
			}
			const percentOfBossCL = user.percentOfBossCLFinished();
			if (percentOfBossCL < 10) {
				duration += Time.Minute * 20;
			} else if (percentOfBossCL < 30) {
				duration += Time.Minute * 10;
			} else if (percentOfBossCL > 80) {
				duration -= Time.Minute * 60;
			} else if (percentOfBossCL > 50) {
				duration -= Time.Minute * 30;
			}
			return duration;
		}
	},
	{
		id: QuestID.ThePathOfGlouphrie,
		qp: 2,
		name: 'The Path of Glouphrie',
		skillReqs: {
			strength: 60,
			slayer: 56,
			thieving: 56,
			ranged: 47,
			agility: 45
		},
		ironmanSkillReqs: {
			fletching: 59,
			smithing: 59
		},
		combatLevelReq: 50,
		qpReq: 10,
		rewards: new Bank().add(28_587).add(28_588).add(28_589).add(28_590).freeze(),
		calcTime: (user: MUser) => {
			let duration = Time.Minute * 10;
			if (user.combatLevel < 90) {
				duration += Time.Minute * 5;
			}
			return duration;
		}
	},
	{
		id: QuestID.ChildrenOfTheSun,
		qp: 1,
		name: 'Children of the Sun',
		calcTime: () => {
			const duration = Time.Minute * 3;
			return duration;
		}
	},
	{
		id: QuestID.DefenderOfVarrock,
		qp: 2,
		name: 'Defender of Varrock',
		skillReqs: {
			smithing: 55,
			hunter: 52
		},
		combatLevelReq: 65,
		qpReq: 20,
		rewards: new Bank().add(28_820).freeze(),
		skillsRewards: {
			smithing: 15_000,
			hunter: 15_000
		},
		calcTime: (user: MUser) => {
			let duration = Time.Minute * 12;
			if (user.combatLevel < 100) {
				duration += Time.Minute * 8;
			}
			return duration;
		}
	},
	{
		id: QuestID.TheRibbitingTaleOfALillyPadLabourDispute,
		qp: 1,
		name: 'The Ribbiting Tale of a Lily Pad Labour Dispute',
		skillReqs: {
			woodcutting: 15
		},
		prerequisitesQuests: [QuestID.ChildrenOfTheSun],
		skillsRewards: {
			woodcutting: 2000
		},
		calcTime: () => {
			const duration = Time.Minute * 3;
			return duration;
		}
	},
	{
		id: QuestID.PerilousMoons,
		qp: 2,
		name: 'Perilous Moons',
		skillReqs: {
			slayer: 48,
			hunter: 20,
			fishing: 20,
			runecraft: 20,
			construction: 10
		},
		combatLevelReq: 75,
		prerequisitesQuests: [QuestID.ChildrenOfTheSun, QuestID.TwilightsPromise],
		skillsRewards: {
			slayer: 40_000,
			runecraft: 5000,
			hunter: 5000,
			fishing: 5000
		},
		calcTime: (user: MUser) => {
			let duration = Time.Minute * 20;
			if (user.combatLevel < 120) {
				duration += Time.Minute * 5;
			}
			if (user.combatLevel < 100) {
				duration += Time.Minute * 10;
			}
			return duration;
		}
	},
	{
		id: QuestID.AtFirstLight,
		qp: 1,
		name: 'At First Light',
		skillReqs: {
			hunter: 46,
			herblore: 30,
			construction: 27
		},
		combatLevelReq: 75,
		qpReq: 2,
		prerequisitesQuests: [QuestID.ChildrenOfTheSun],
		skillsRewards: {
			hunter: 4500,
			construction: 800,
			herblore: 500
		},
		calcTime: () => {
			const duration = Time.Minute * 6;
			return duration;
		}
	},
	{
		id: QuestID.TwilightsPromise,
		qp: 1,
		name: "Twilight's Promise",
		skillsRewards: {
			thieving: 3000
		},
		combatLevelReq: 40,
		prerequisitesQuests: [QuestID.ChildrenOfTheSun],
		calcTime: (user: MUser) => {
			let duration = Time.Minute * 9;
			if (user.combatLevel < 75) {
				duration += Time.Minute * 5;
			}
			return duration;
		}
	},
	{
		id: QuestID.TheHeartOfDarkness,
		qp: 2,
		name: 'The Heart of Darkness',
		skillsRewards: {
			mining: 8000,
			thieving: 8000,
			slayer: 8000,
			agility: 8000
		},
		combatLevelReq: 40,
		prerequisitesQuests: [QuestID.TwilightsPromise],
		calcTime: () => {
			return Time.Minute * 30;
		},
		skillReqs: {
			mining: 55,
			thieving: 48,
			slayer: 48,
			agility: 46
		}
	},
	{
		id: QuestID.DeathOnTheIsle,
		qp: 2,
		name: 'Death on the Isle',
		skillsRewards: {
			thieving: 10_000,
			agility: 7500,
			crafting: 5000
		},
		combatLevelReq: 40,
		prerequisitesQuests: [QuestID.ChildrenOfTheSun],
		calcTime: () => {
			return Time.Minute * 30;
		},
		skillReqs: {
			thieving: 34,
			agility: 32
		},
		rewards: new Bank().add("Butler's tray").add('Costume needle')
	},
	{
		id: QuestID.MeatAndGreet,
		qp: 1,
		name: 'Meat And Greet',
		skillsRewards: {
			cooking: 8000
		},
		combatLevelReq: 40,
		prerequisitesQuests: [QuestID.ChildrenOfTheSun],
		calcTime: () => {
			return Time.Minute * 30;
		}
	},
	{
		id: QuestID.EthicallyAcquiredAntiquities,
		qp: 1,
		name: 'Ethically Acquired Antiquities',
		skillsRewards: {
			thieving: 6000
		},
		skillReqs: {
			thieving: 25
		},
		combatLevelReq: 40,
		prerequisitesQuests: [QuestID.ChildrenOfTheSun],
		calcTime: () => {
			return Time.Minute * 30;
		}
	},
	{
		id: QuestID.WhileGuthixSleeps,
		qp: 5,
		name: 'While Guthix Sleeps',
		combatLevelReq: 95,
		prerequisitesQuests: [QuestID.DefenderOfVarrock, QuestID.ThePathOfGlouphrie],
		qpReq: 180,
		skillReqs: {
			thieving: 72,
			magic: 67,
			agility: 66,
			farming: 65,
			herblore: 65,
			hunter: 62
		},
		rewards: new Bank()
			.add(560, 100)
			.add(554, 100)
			.add(453, 100)
			.add(1_513, 100)
			.add(29_596)
			.add(29_566)
			.add(29_568)
			.add(29_570)
			.add(29_560)
			.add(29_562)
			.add(29_564)
			.freeze(),
		skillsRewards: {
			thieving: 80_000,
			farming: 75_000,
			herblore: 75_000,
			hunter: 50_000
		},
		calcTime: (user: MUser) => {
			let duration = Time.Minute * 90;
			if (user.combatLevel < 105) {
				duration += Time.Minute * 20;
			}
			return duration;
		}
	},
	{
		id: QuestID.TheCurseOfArrav,
		qp: 2,
		name: 'The Curse of Arrav',
		prerequisitesQuests: [QuestID.DefenderOfVarrock],
		qpReq: 180,
		skillReqs: {
			mining: 64,
			ranged: 62,
			thieving: 62,
			agility: 61,
			strength: 58,
			slayer: 37
		},
		skillsRewards: {
			mining: 40000,
			thieving: 40000,
			agility: 40000
		},
		calcTime: (user: MUser) => {
			let duration = Time.Minute * 20;
			if (user.combatLevel < 105) {
				duration += Time.Minute * 5;
			}
			return duration;
		}
	},
	{
		id: QuestID.TheFinalDawn,
		qp: 3,
		name: 'The Final Dawn',
		prerequisitesQuests: [QuestID.PerilousMoons, QuestID.TheHeartOfDarkness],
		skillReqs: {
			thieving: 66,
			runecraft: 52,
			fletching: 52
		},
		skillsRewards: {
			thieving: 55_000,
			runecraft: 25_000,
			fletching: 25_000
		},
		rewards: new Bank().add(30960).add('Arkan blade'),
		calcTime: (user: MUser) => {
			let duration = Time.Minute * 40;
			if (user.combatLevel < 85) {
				duration += Time.Minute * 10;
			}
			return duration;
		}
	},
	{
		id: QuestID['Scrambled!'],
		qp: 1,
		name: 'Scrambled!',
		prerequisitesQuests: [QuestID.ChildrenOfTheSun],
		skillReqs: {
			construction: 38,
			cooking: 36,
			smithing: 35
		},
		skillsRewards: {
			construction: 5000,
			cooking: 5000,
			smithing: 5000
		},
		rewards: new Bank().add('Humphrey dumphrey'),
		calcTime: () => {
			return Time.Minute * 10;
		}
	},
	{
		id: QuestID.ShadowsOfCustodia,
		qp: 2,
		name: 'Shadows of Custodia',
		prerequisitesQuests: [QuestID.ChildrenOfTheSun],
		skillReqs: {
			slayer: 54,
			fishing: 45,
			construction: 41,
			hunter: 36
		},
		skillsRewards: {
			slayer: 10_000,
			hunter: 4000,
			fishing: 3000,
			construction: 3000
		},
		calcTime: (user: MUser) => {
			let duration = Time.Minute * 8;
			if (user.combatLevel < 50) {
				duration += Time.Minute * 2;
			}
			return duration;
		}
	},
	{
		id: QuestID.AKingdomDivided,
		qp: 2,
		name: 'A Kingdom Divided',
		skillReqs: {
			agility: 54,
			thieving: 52,
			woodcutting: 52,
			herblore: 50,
			mining: 42,
			crafting: 38,
			magic: 35,
			smithing: 34
		},
		qpReq: 50,
		combatLevelReq: 65,
		rewards: new Bank().add('Book of the dead').add('Antique lamp', 2).freeze(),
		calcTime: (user: MUser) => {
			let duration = Time.Minute * 45;
			if (user.combatLevel < 85) {
				duration += Time.Minute * 15;
			}
			return duration;
		}
	},
	{
		id: QuestID.TutorialIsland,
		qp: 1,
		name: 'Tutorial Island',
		rewards: new Bank()
			.add('Bronze Axe')
			.add('Bronze pickaxe')
			.add('Tinderbox')
			.add('Small fishing net')
			.add('Shrimps', 2)
			.add('Bronze dagger')
			.add('Bronze sword')
			.add('Wooden Shield')
			.add('Shortbow')
			.add('Bronze arrow', 25)
			.add('Air rune', 25)
			.add('Mind rune', 15)
			.add('Bucket')
			.add('Pot')
			.add('Bread')
			.add('Water rune', 6)
			.add('Earth rune', 4)
			.add('Body rune', 2)
			.add(995, 25),
		calcTime: () => {
			return Time.Minute * 7;
		}
	},
	{
		id: QuestID.Pandemonium,
		qp: 1,
		name: 'Pandemonium',
		skillsRewards: {
			sailing: 400
		},
		rewards: new Bank()
			.add(32083, 25) // Sawmill coupon (wood plank)
			.add('Repair kit', 2)
			.add('Spyglass'),
		calcTime: () => {
			return Time.Minute * 5;
		}
	},
	{
		id: QuestID.TheIdesOfMilk,
		qp: 1,
		name: 'The Ides of Milk',
		rewards: new Bank().add('Cowbell amulet').add(EItem.MAGIC_LAMP).freeze(),
		calcTime: (user: MUser) => {
			let duration = Time.Minute * 2;
			if (user.combatLevel < 15) {
				duration += Time.Minute * 5;
			}
			return duration;
		}
	}
];

export const MAX_GLOBAL_QP = 293;
export const MAX_QP = MAX_GLOBAL_QP + sumArr(quests.map(i => i.qp));
