import { MathRNG } from 'node-rng';

import { EItem } from '@/EItem.js';
import { Bank } from '@/structures/Bank.js';
import LootTable from '@/structures/LootTable.js';
import type { MonsterKillOptions } from '@/structures/Monster.js';
import { Monster } from '@/structures/Monster.js';

const moonSets = [
	[EItem.ECLIPSE_ATLATL, EItem.ECLIPSE_MOON_HELM, EItem.ECLIPSE_MOON_CHESTPLATE, EItem.ECLIPSE_MOON_TASSETS],
	[EItem.DUAL_MACUAHUITL, EItem.BLOOD_MOON_HELM, EItem.BLOOD_MOON_CHESTPLATE, EItem.BLOOD_MOON_TASSETS],
	[EItem.BLUE_MOON_SPEAR, EItem.BLUE_MOON_HELM, EItem.BLUE_MOON_CHESTPLATE, EItem.BLUE_MOON_TASSETS]
];

const LunarChestStandardTable = new LootTable()
	.add('Atlatl dart', [72, 120], 5)
	.add('Swamp tar', [79, 119], 4)
	.add('Sun-kissed bones', [6, 12], 3)
	.add('Supercompost', [6, 12], 3)
	.add('Soft clay', [15, 25], 3)
	.add('Grimy harralander', [12, 18], 3)
	.add('Blessed bone shards', [160, 179], 2)
	.add('Water orb', [30, 45], 2)
	.add('Maple seed', [1, 2], 2)
	.add('Wyrmling bones', [42, 54], 1)
	.add('Grimy irit leaf', [12, 18], 1)
	.add('Yew seed', 1, 1);

const UNIQUE_CHANCE_PER_MOON = 56;
const STANDARD_ROLLS = 6;

class MoonsClass extends Monster {
	public kill(quantity = 1, options: MonsterKillOptions = {}): Bank {
		const rng = options.rng ?? MathRNG;
		const loot = new Bank();

		for (let chest = 0; chest < quantity; chest++) {
			let receivedUnique = false;
			for (const set of moonSets) {
				if (!rng.roll(UNIQUE_CHANCE_PER_MOON)) continue;

				const unloggedItems = set.filter(item => !options.cl?.has(item) && !loot.has(item));
				loot.add(rng.pick(unloggedItems.length ? unloggedItems : set));
				receivedUnique = true;
			}

			if (!receivedUnique) LunarChestStandardTable.roll(STANDARD_ROLLS, { targetBank: loot, rng });
		}

		return loot;
	}
}

// Uses NPC id for Eclipse Moon
export const MoonsofPeril: MoonsClass = new MoonsClass({
	id: 13_012,
	name: 'Moons of Peril',
	aliases: ['moons of peril', 'moons'],
	allItems: [...moonSets.flat(), ...LunarChestStandardTable.allItems]
});
