import { GemTable } from '@/simulation/subtables/RareDropTable.js';
import RareSeedTable from '@/simulation/subtables/RareSeedTable.js';
import LootTable from '@/structures/LootTable.js';
import { SimpleMonster } from '@/structures/Monster.js';

const TatteredPageTable: LootTable = new LootTable()
	.add('Tattered moon page')
	.add('Tattered sun page')
	.add('Tattered temple page');

const HerbTable: LootTable = new LootTable()
	.add('Grimy kwuarm', [10, 15], 15)
	.add('Grimy cadantine', [10, 15], 12)
	.add('Grimy dwarf weed', [10, 15], 12)
	.add('Grimy avantoe', [5, 10], 10)
	.add('Grimy lantadyme', [10, 15], 9)
	.add('Grimy ranarr weed', [5, 10], 8)
	.add('Grimy snapdragon', [5, 10], 8)
	.add('Grimy torstol', [5, 10], 6);

const SarachnisTable: LootTable = new LootTable()
	/* Pre-roll */
	.oneIn(192, 'Dragon med helm')
	.oneIn(384, 'Sarachnis cudgel')

	/* Armour and weaponry */
	.add('Battlestaff', [8, 10], 2)
	.add('Rune platebody', 1, 2)
	.add('Rune med helm', 1, 2)
	.add('Rune 2h sword', 1, 2)

	/* Runes and ammunition */
	.add('Blood rune', [80, 100], 5)
	.add('Chaos rune', [175, 200], 5)
	.add('Cosmic rune', [125, 150], 5)
	.add('Death rune', [80, 100], 5)
	.add('Soul rune', [80, 100], 5)
	.add('Mithril arrow', [450, 600], 2)
	.add('Mithril bolts', [175, 225], 2)

	/* Seeds and Herbs */
	.add(HerbTable, 1, 10)
	.add(RareSeedTable, 3, 2)
	.add('Maple seed', 2, 1)
	.add('Papaya tree seed', 2, 1)
	.add('Yew seed', 1, 1)

	/* Materials */
	.add('Mithril ore', [60, 90], 6)
	.add('Red dragonhide', [15, 25], 5)
	.add('Uncut sapphire', [20, 30], 4)
	.add('Adamantite ore', [30, 40], 3)
	.add('Uncut emerald', [20, 30], 3)
	.add('Onyx bolt tips', [8, 10], 2)
	.add('Uncut ruby', [20, 30], 2)
	.add('Runite ore', [4, 6], 1)
	.add('Uncut diamond', [20, 30], 1)

	/* Other */
	.add('Coins', [17_000, 25_000], 6)
	.add('Dragon bones', [10, 15], 5)
	.add('Egg potato', [5, 8], 5)
	.add('Weapon poison(++)', [4, 6], 2)
	.add('Crystal key', 1, 1)
	.add('Spider carcass', 10, 1)

	/* Gem drop table */
	.add(GemTable, 1, 1)

	/* Tertiary */
	.tertiary(5, TatteredPageTable)
	.tertiary(15, 'Grubby key')
	.tertiary(20, 'Giant egg sac(full)')
	.tertiary(40, 'Clue scroll (hard)')
	.tertiary(50, 'Pristine spider silk')
	.tertiary(60, 'Clue scroll (elite)')
	.tertiary(2000, 'Jar of eyes')
	.tertiary(3000, 'Sraracha');

export const Sarachnis: SimpleMonster = new SimpleMonster({
	id: 8713,
	name: 'Sarachnis',
	table: SarachnisTable,
	aliases: ['sarachnis', 'sarac', 'sarach', 'saracnis']
});
