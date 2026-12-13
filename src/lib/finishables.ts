import { kalphiteKingCL, moktangCL, naxxusCL, nexCL, nexUniqueDrops } from '@/lib/bso/collection-log/main.js';
import { KalphiteKingMonster, kalphiteKingLootTable } from '@/lib/bso/monsters/bosses/KalphiteKing.js';
import { MoktangLootTable } from '@/lib/bso/monsters/bosses/Moktang.js';
import { Naxxus, rollNaxxusLoot } from '@/lib/bso/monsters/bosses/Naxxus.js';
import { BSOMonsters } from '@/lib/bso/monsters/customMonsters.js';
import { NEX_UNIQUE_DROPRATE, NexMonster } from '@/lib/bso/monsters/nex.js';

import { notEmpty, stringMatches } from '@oldschoolgg/toolkit';
import { cryptoRng } from 'node-rng/crypto';
import {
	Bank,
	BeginnerCasket,
	ChambersOfXeric,
	Dossier,
	EasyCasket,
	EliteCasket,
	EliteMimicTable,
	HardCasket,
	ItemGroups,
	Items,
	itemID,
	MasterCasket,
	MasterMimicTable,
	MediumCasket,
	Monsters,
	Nightmare,
	resolveItems
} from 'oldschooljs';

import { allCollectionLogsFlat } from '@/lib/data/Collections.js';
import {
	chambersOfXericCL,
	chambersOfXericNormalCL,
	cluesBeginnerCL,
	cluesEasyCL,
	cluesEliteCL,
	cluesHardCL,
	cluesMasterCL,
	cluesMediumCL,
	temporossCL,
	theatreOfBloodCapes,
	theatreOfBloodHardUniques,
	theatreOfBloodNormalUniques,
	theGauntletCL,
	theNightmareCL,
	theNightmareNormalCL,
	wintertodtCL,
	yamaCL
} from '@/lib/data/CollectionsExport.js';
import pets from '@/lib/data/pets.js';
import killableMonsters from '@/lib/minions/data/killableMonsters/index.js';
import { openShadeChest } from '@/lib/shadesKeys.js';
import { birdsNestID, treeSeedsNest } from '@/lib/simulation/birdsNest.js';
import { gauntlet } from '@/lib/simulation/gauntlet.js';
import { getTemporossLoot } from '@/lib/simulation/tempoross.js';
import { TheatreOfBlood } from '@/lib/simulation/tob.js';
import { WintertodtCrate } from '@/lib/simulation/wintertodt.js';

interface KillArgs {
	accumulatedLoot: Bank;
	totalRuns: number;
	rng: RNGProvider;
}

export interface Finishable {
	name: string;
	aliases?: string[];
	cl: number[];
	kill: (args: KillArgs) => Bank | { cost: Bank; loot: Bank };
	customResponse?: (kc: number) => string;
	maxAttempts?: number;
	tertiaryDrops?: { itemId: number; kcNeeded: number }[];
}

export const finishables: Finishable[] = [
	{
		name: 'Chambers of Xeric (Solo, Non-CM)',
		aliases: ['cox', 'raid1', 'raids1', 'chambers', 'xeric'],
		cl: chambersOfXericNormalCL,
		kill: () => ChambersOfXeric.complete({ team: [{ id: '1', personalPoints: 25_000 }] })['1']
	},
	{
		name: 'Chambers of Xeric (Solo, CM)',
		aliases: ['coxcm', 'raid1cm', 'raids1cm', 'chamberscm', 'xericcm'],
		cl: chambersOfXericCL,
		kill: () =>
			ChambersOfXeric.complete({
				challengeMode: true,
				team: [{ id: '1', personalPoints: 25_000, canReceiveAncientTablet: true, canReceiveDust: true }],
				timeToComplete: 1
			})['1'],
		tertiaryDrops: [
			{ itemId: itemID("Xeric's guard"), kcNeeded: 100 },
			{ itemId: itemID("Xeric's warrior"), kcNeeded: 500 },
			{ itemId: itemID("Xeric's sentinel"), kcNeeded: 1000 },
			{ itemId: itemID("Xeric's general"), kcNeeded: 1500 },
			{ itemId: itemID("Xeric's champion"), kcNeeded: 2000 }
		]
	},
	{
		name: 'Theatre of Blood (Solo, Non-HM)',
		aliases: ['tob', 'theatre of blood'],
		cl: [...theatreOfBloodNormalUniques, ...theatreOfBloodCapes],
		kill: ({ rng }) =>
			new Bank(TheatreOfBlood.complete({ rng, hardMode: false, team: [{ id: '1', deaths: [] }] }).loot['1']),
		tertiaryDrops: [
			{ itemId: itemID('Sinhaza shroud tier 1'), kcNeeded: 100 },
			{ itemId: itemID('Sinhaza shroud tier 2'), kcNeeded: 500 },
			{ itemId: itemID('Sinhaza shroud tier 3'), kcNeeded: 1000 },
			{ itemId: itemID('Sinhaza shroud tier 4'), kcNeeded: 1500 },
			{ itemId: itemID('Sinhaza shroud tier 5'), kcNeeded: 2000 }
		]
	},
	{
		name: 'Theatre of Blood (Solo, HM)',
		aliases: ['tob hard', 'tob hard mode', 'tobhm'],
		cl: [...theatreOfBloodNormalUniques, ...theatreOfBloodCapes, ...theatreOfBloodHardUniques],
		kill: ({ rng }) =>
			new Bank(TheatreOfBlood.complete({ rng, hardMode: true, team: [{ id: '1', deaths: [] }] }).loot['1']),
		tertiaryDrops: [
			{ itemId: itemID('Sinhaza shroud tier 1'), kcNeeded: 100 },
			{ itemId: itemID('Sinhaza shroud tier 2'), kcNeeded: 500 },
			{ itemId: itemID('Sinhaza shroud tier 3'), kcNeeded: 1000 },
			{ itemId: itemID('Sinhaza shroud tier 4'), kcNeeded: 1500 },
			{ itemId: itemID('Sinhaza shroud tier 5'), kcNeeded: 2000 }
		]
	},
	{
		name: 'The Nightmare',
		aliases: ['nightmare'],
		cl: theNightmareNormalCL,
		kill: () => new Bank(Nightmare.kill({ isPhosani: false, team: [{ id: '1', damageDone: 2400 }] })['1'])
	},
	{
		name: "Phosani's Nightmare",
		aliases: ['phosani'],
		cl: theNightmareCL,
		kill: () => new Bank(Nightmare.kill({ isPhosani: true, team: [{ id: '1', damageDone: 2400 }] })['1'])
	},
	{
		name: 'Gauntlet',
		aliases: ['gauntlet', 'gaunt', 'ng'],
		cl: theGauntletCL.filter(i => i !== itemID('Gauntlet cape')),
		kill: () => gauntlet({ died: false, type: 'normal' })
	},
	{
		name: 'Corrupted Gauntlet',
		aliases: ['cgauntlet', 'corruptedg', 'corruptg', 'cg'],
		cl: theGauntletCL,
		kill: () => gauntlet({ died: false, type: 'corrupted' }),
		tertiaryDrops: [{ itemId: itemID('Gauntlet cape'), kcNeeded: 1 }]
	},
	{
		name: 'Wintertodt (500pt crates, Max stats)',
		cl: wintertodtCL,
		aliases: ['todt', 'wintertodt', 'wt'],
		kill: ({ accumulatedLoot, rng }) => {
			const loot = new Bank(
				WintertodtCrate.open({
					points: 500,
					itemsOwned: accumulatedLoot,
					skills: {
						herblore: 99,
						firemaking: 99,
						woodcutting: 99,
						fishing: 99,
						mining: 99,
						crafting: 99,
						farming: 99
					},
					firemakingXP: 1000,
					rng
				})
			);
			// Wintertoad: Assume 1 game per 5 minutes, Wintertoad rate is 1 in 3k minutes
			if (rng.roll(600)) loot.add('Wintertoad');
			return loot;
		}
	},
	{
		name: Naxxus.name,
		cl: naxxusCL,
		aliases: Naxxus.aliases,
		kill: ({ accumulatedLoot }) => rollNaxxusLoot(1, accumulatedLoot)
	},
	{
		name: 'Nex',
		cl: nexCL.filter(i => i !== itemID('Frozen key')),
		kill: () => {
			const loot = new Bank(NexMonster.table.kill(1, {}));
			if (cryptoRng.roll(NEX_UNIQUE_DROPRATE(1))) {
				loot.add(cryptoRng.pick(nexUniqueDrops)!, 1);
			}
			return loot;
		}
	},
	{
		name: 'Moktang',
		cl: moktangCL,
		kill: () => MoktangLootTable.roll()
	},
	{
		name: 'Kalphite King',
		aliases: ['kk'],
		cl: kalphiteKingCL,
		kill: ({ accumulatedLoot }) => {
			const loot = new Bank();

			KalphiteKingMonster.specialLoot?.({
				loot,
				ownedItems: accumulatedLoot,
				quantity: 1,
				cl: accumulatedLoot
			});

			loot.add(kalphiteKingLootTable.roll());
			return loot;
		}
	},
	{
		name: 'Tempoross',
		cl: temporossCL,
		aliases: ['temp', 'ross', 'tempo', 'watertodt'],
		kill: () => getTemporossLoot(1, 99, new Bank()),
		tertiaryDrops: [
			{ itemId: itemID('Spirit angler top'), kcNeeded: 65 },
			{ itemId: itemID('Spirit angler waders'), kcNeeded: 65 },
			{ itemId: itemID('Spirit angler headband'), kcNeeded: 65 },
			{ itemId: itemID('Spirit angler boots'), kcNeeded: 65 }
		]
	},
	{
		name: 'Yama',
		aliases: Monsters.Yama.aliases,
		cl: yamaCL,
		kill: () => {
			const loot = Monsters.Yama.kill(1, {});
			const dossiersDropped = loot.amount('Dossier');
			for (let i = 0; i < dossiersDropped; i++) {
				loot.add(Dossier.table.roll(1));
			}
			return loot;
		}
	},
	{
		name: 'Beginner Clue Scolls',
		cl: cluesBeginnerCL,
		aliases: ['beginner clues', 'beginner clue', 'beginner clue scroll', 'beginner clue scrolls'],
		kill: () => BeginnerCasket.roll()
	},
	{
		name: 'Easy Clue Scolls',
		cl: cluesEasyCL,
		aliases: ['easy clues', 'easy clue', 'easy clue scroll', 'easy clue scrolls'],
		kill: () => EasyCasket.roll()
	},
	{
		name: 'Medium Clue Scolls',
		cl: cluesMediumCL,
		aliases: ['medium clues', 'medium clue', 'medium clue scroll', 'medium clue scrolls'],
		kill: () => MediumCasket.roll()
	},
	{
		name: 'Hard Clue Scolls',
		cl: cluesHardCL,
		aliases: ['hard clues', 'hard clue', 'hard clue scroll', 'hard clue scrolls'],
		kill: () => HardCasket.roll()
	},
	{
		name: 'Elite Clue Scolls',
		cl: cluesEliteCL,
		aliases: ['elite clues', 'elite clue', 'elite clue scroll', 'elite clue scrolls'],
		kill: ({ rng }) => {
			if (rng.roll(35)) {
				return EliteMimicTable.roll().add(EliteCasket.roll());
			}
			return EliteCasket.roll();
		}
	},
	{
		name: 'Master Clue Scolls',
		cl: cluesMasterCL,
		aliases: ['master clues', 'master clue', 'master clue scroll', 'master clue scrolls'],
		kill: ({ rng }) => {
			if (rng.roll(15)) {
				return MasterMimicTable.roll().add(MasterCasket.roll());
			}
			return MasterCasket.roll();
		}
	},
	{
		name: 'Evil Chicken Outfit',
		cl: ItemGroups.evilChickenOutfit,
		aliases: ['evil chicken outfit'],
		kill: ({ rng }) => {
			const loot = new Bank();
			if (rng.roll(300)) {
				loot.add(rng.pick(ItemGroups.evilChickenOutfit)!);
			} else {
				loot.add(birdsNestID);
				loot.add(treeSeedsNest.roll());
			}
			return loot;
		}
	},
	{
		name: 'Shades of Morton (Gold Keys)',
		cl: resolveItems([
			'Amulet of the damned (full)',
			'Flamtaer bag',
			'Fine cloth',
			'Bronze locks',
			'Steel locks',
			'Black locks',
			'Silver locks',
			'Gold locks',
			"Zealot's helm",
			"Zealot's robe top",
			"Zealot's robe bottom",
			"Zealot's boots",
			"Tree wizards' journal",
			'Bloody notes'
		]),
		aliases: ['shades of morton'],
		kill: ({ accumulatedLoot, totalRuns, rng }) => {
			for (const tier of ['Bronze', 'Steel', 'Black', 'Silver', 'Gold'] as const) {
				const key = Items.getOrThrow(`${tier} key red`);
				const lock = Items.getOrThrow(`${tier} locks`);
				if (accumulatedLoot.has(lock.id) && tier !== 'Gold') continue;
				return openShadeChest({
					item: key,
					allItemsOwned: accumulatedLoot,
					qty: totalRuns,
					rng,
					hasEliteCA: true
				}).bank;
			}
			throw new Error('Not possible!');
		}
	}
];

const monsterPairedCLs = [...Monsters.map(m => m), ...Object.values(BSOMonsters)]
	.map(mon => {
		const cl = allCollectionLogsFlat.find(c => stringMatches(c.name, mon.name));
		if (!cl) return null;
		if (mon.allItems?.some(id => !cl.items.has(id))) return null;
		return {
			name: mon.name,
			aliases: mon.aliases,
			cl: cl.items,
			mon
		};
	})
	.filter(notEmpty);

for (const mon of monsterPairedCLs) {
	const killableMonster = killableMonsters.find(m => m.id === mon.mon.id);
	finishables.push({
		name: mon.name,
		aliases: mon.aliases,
		cl: Array.from(mon.cl),
		kill: ({ accumulatedLoot }) => {
			const cost = new Bank();
			if (killableMonster?.healAmountNeeded) {
				cost.add('Swordfish', Math.ceil(killableMonster.healAmountNeeded / 14));
			}

			const loot = 'kill' in mon.mon ? mon.mon.kill(1, {}) : mon.mon.table.roll(1);
			if (killableMonster?.specialLoot) {
				killableMonster.specialLoot({ ownedItems: accumulatedLoot, loot, quantity: 1, cl: new Bank() });
			}
			return { loot, cost };
		}
	});
}

for (const pet of pets) {
	finishables.push({
		name: `${pet.name} Pet`,
		cl: [itemID(pet.name)],
		maxAttempts: 1_000_000,
		kill: ({ rng }) => {
			const bank = new Bank();
			if (rng.roll(pet.chance)) bank.add(itemID(pet.name));
			return bank;
		},
		customResponse: kc => pet.formatFinish(kc)
	});
}
