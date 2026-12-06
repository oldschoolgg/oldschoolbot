import { BSOItem } from '@/lib/bso/BSOItem.js';

import { setCustomItem } from '@/lib/customItems/util.js';

const eventItems: [BSOItem, string, string][] = [
	[BSOItem.CHRISTMAS_TREE_STAND, 'Carved Christmas tree stand', 'Logs'],
	[BSOItem.CHRISTMAS_TREE_BASE, 'Snowy tree base', 'Plant pot'],
	[BSOItem.CHRISTMAS_TREE, 'Douglas Fir', 'Yew logs'],
	[BSOItem.CHRISTMAS_TREE_ORNAMENTS, 'Christmas tree ornaments', 'Red partyhat'],
	[BSOItem.SHATTERED_ORNAMENTS, 'Shattered ornaments', 'Red partyhat'],
	[BSOItem.CHRISTMAS_TREE_TINSEL, 'Golden tinsel', 'Gold necklace'],
	[BSOItem.TANGLED_TINSEL, 'Tangled Tinsel', 'Gold necklace'],
	[BSOItem.CHRISTMAS_TREE_STAR, 'Golden tree star', 'Gold bar'],
	[BSOItem.STARLIGHT_ESSENCE, 'Starlight essence', 'Vial of water'],
	[BSOItem.STARLIGHT_ESSENCE_INERT, 'Starlight essence (inert)', 'Vial'],
	[BSOItem.HOLLY, 'Holly', 'Herbi'],
	[BSOItem.CHOCOLATE_ADVENT_CALENDAR, 'Chocolate advent calendar', 'Chocolate bar'],
	[BSOItem.PACK_OF_TRADING_CARDS, 'Pack of trading cards', 'Vial'],
	[BSOItem.GINGERBREAD_COOKIES, 'Gingerbread cookies', 'Cake'],
	[BSOItem.RAINDEER_SNACK, 'Raindeer snack', 'Carrot'],
	[BSOItem.SANTAS_COOKIE_PLATE, "Santa's cookie plate", 'Pie dish'],
	[BSOItem.ELF_ON_A_BENCH, 'Elf on a bench', 'Logs'],
	[BSOItem.CHRISTMAS_MYSTERY_BOX, 'Christmas mystery box', 'Mystery box'],
	[BSOItem.FINISHED_CHRISTMAS_TREE, 'Finished Christmas tree', 'Yew logs'],
	[BSOItem.NORTH_WIND_IN_A_JAR, 'North Wind in a Jar', 'Vial of water'],
	[BSOItem.SANTAS_UNPAID_INVOICE, "Santa's Unpaid Invoice", 'Scroll'],
	[BSOItem.BROKEN_TOY_SOLDIER, 'Broken Toy Soldier', 'Toy soldier'],
	[BSOItem.SLAYBELLA, 'Slaybella', 'Herbi'],
	[BSOItem.SNOWY_MYSTERY_BOX, 'Snowy mystery box', 'Mystery box']
];

for (const [id, name, base] of eventItems) {
	setCustomItem(id, name, base, {
		tradeable: id !== BSOItem.HOLLY && id !== BSOItem.SLAYBELLA,
		tradeable_on_ge: false,
		customItemData: {
			cantDropFromMysteryBoxes: true,
			isSecret: true,
			...(id === BSOItem.HOLLY || id === BSOItem.SLAYBELLA ? { isPet: true } : {})
		}
	});
}
