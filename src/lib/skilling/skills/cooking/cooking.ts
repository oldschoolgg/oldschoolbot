import { Emoji } from '@oldschoolgg/toolkit';
import { itemID } from 'oldschooljs';

import { type Cookable, defineSkill } from '@/lib/skilling/types.js';

export enum CookingMethodEnum {
	Default = 0,
	KarambwanShop = 1
}

export const Cookables: Cookable[] = [
	{
		level: 13,
		xp: 90,
		id: itemID('Cooked t-bone steak'),
		name: 'T-bone steak',
		inputCookables: { [itemID('Raw t-bone steak')]: 1 },
		stopBurnAt: 49,
		burnKourendBonus: [46, 46, 46, 46],
		burntCookable: itemID('Burnt t-bone steak')
	},
	{
		level: 1,
		xp: 30,
		id: itemID('Cooked meat'),
		name: 'Beef',
		inputCookables: { [itemID('Raw beef')]: 1 },
		stopBurnAt: 34,
		burnKourendBonus: [31, 31, 31, 31],
		burntCookable: itemID('Burnt meat')
	},
	{
		level: 1,
		xp: 3,
		id: itemID('Sinew'),
		name: 'Sinew',
		inputCookables: { [itemID('Raw beef')]: 1 },
		stopBurnAt: 1,
		burntCookable: itemID('Burnt meat')
	},
	{
		level: 1,
		xp: 30,
		id: itemID('Shrimps'),
		name: 'Shrimps',
		inputCookables: { [itemID('Raw shrimps')]: 1 },
		stopBurnAt: 34,
		burnKourendBonus: [31, 31, 31, 31],
		burntCookable: itemID('Burnt shrimp')
	},
	{
		level: 1,
		xp: 30,
		id: itemID('Cooked chicken'),
		name: 'Chicken',
		inputCookables: { [itemID('Raw chicken')]: 1 },
		stopBurnAt: 34,
		burnKourendBonus: [31, 31, 31, 31],
		burntCookable: itemID('Burnt chicken')
	},
	{
		level: 1,
		xp: 30,
		id: itemID('Anchovies'),
		name: 'Anchovies',
		inputCookables: { [itemID('Raw anchovies')]: 1 },
		stopBurnAt: 34,
		burnKourendBonus: [31, 31, 31, 31],
		burntCookable: 323
	},
	{
		level: 1,
		xp: 40,
		id: itemID('Sardine'),
		name: 'Sardine',
		inputCookables: { [itemID('Raw sardine')]: 1 },
		stopBurnAt: 38,
		burnKourendBonus: [34, 34, 34, 34],
		burntCookable: 369
	},
	{
		level: 5,
		xp: 50,
		id: itemID('Herring'),
		name: 'Herring',
		inputCookables: { [itemID('Raw herring')]: 1 },
		stopBurnAt: 41,
		burnKourendBonus: [38, 38, 38, 38],
		burntCookable: 357
	},
	{
		level: 10,
		xp: 60,
		id: itemID('Mackerel'),
		name: 'Mackerel',
		inputCookables: { [itemID('Raw mackerel')]: 1 },
		stopBurnAt: 45,
		burnKourendBonus: [42, 42, 42, 42],
		burntCookable: 357
	},
	{
		level: 15,
		xp: 70,
		id: itemID('Trout'),
		name: 'Trout',
		inputCookables: { [itemID('Raw trout')]: 1 },
		stopBurnAt: 49,
		burnKourendBonus: [46, 46, 46, 46],
		burntCookable: 343
	},
	{
		level: 18,
		xp: 75,
		id: itemID('Cod'),
		name: 'Cod',
		inputCookables: { [itemID('Raw cod')]: 1 },
		stopBurnAt: 51,
		burnKourendBonus: [46, 46, 46, 46],
		burntCookable: 343
	},
	{
		level: 20,
		xp: 80,
		id: itemID('Pike'),
		name: 'Pike',
		inputCookables: { [itemID('Raw pike')]: 1 },
		stopBurnAt: 54,
		burnKourendBonus: [50, 50, 50, 50],
		burntCookable: 343
	},
	{
		level: 23,
		xp: 73,
		id: itemID('Cooked wild kebbit'),
		name: 'Wild kebbit',
		alias: ['wild kebbit', 'cooked wild kebbit'],
		inputCookables: { [itemID('Raw wild kebbit')]: 1 },
		stopBurnAt: 50,
		burnKourendBonus: [47, 43, 43, 43],
		burntCookable: 29_155
	},
	{
		level: 25,
		xp: 90,
		id: itemID('Salmon'),
		name: 'Salmon',
		inputCookables: { [itemID('Raw salmon')]: 1 },
		stopBurnAt: 58,
		burnKourendBonus: [55, 55, 55, 55],
		burntCookable: 343
	},
	{
		level: 30,
		xp: 100,
		id: itemID('Tuna'),
		name: 'Tuna',
		inputCookables: { [itemID('Raw tuna')]: 1 },
		stopBurnAt: 63,
		burnKourendBonus: [59, 59, 59, 59],
		burntCookable: 367
	},
	{
		level: 30,
		xp: 190,
		id: itemID('Cooked karambwan'),
		name: 'Cooked karambwan',
		alias: ['karambwan'],
		inputCookables: { [itemID('Raw karambwan')]: 1 },
		stopBurnAt: 99,
		burnKourendBonus: [93, 87, 93, 87],
		burntCookable: itemID('Burnt karambwan')
	},
	{
		level: 31,
		xp: 92,
		id: itemID('Cooked larupia'),
		name: 'Larupia',
		alias: ['larupia', 'cooked larupia'],
		inputCookables: { [itemID('Raw larupia')]: 1 },
		stopBurnAt: 59,
		burnKourendBonus: [55, 51, 51, 51],
		burntCookable: 29_157
	},
	{
		level: 32,
		xp: 106,
		id: itemID('Cooked barb-tailed kebbit'),
		name: 'Barb-tailed kebbit',
		alias: ['barb-tailed kebbit', 'cooked barb-tailed kebbit'],
		inputCookables: { [itemID('Raw barb-tailed kebbit')]: 1 },
		stopBurnAt: 63,
		burnKourendBonus: [60, 56, 56, 56],
		burntCookable: 29_155
	},
	{
		level: 35,
		xp: 200,
		id: itemID('Jug of wine'),
		name: 'Jug of wine',
		alias: ['wine'],
		inputCookables: { [itemID('Grapes')]: 1, [itemID('Jug of water')]: 1 },
		stopBurnAt: 68,
		burntCookable: itemID('Jug of bad wine')
	},
	{
		level: 38,
		xp: 115,
		id: itemID('Cave eel'),
		name: 'Cave eel',
		inputCookables: { [itemID('Raw cave eel')]: 1 },
		stopBurnAt: 74,
		burnKourendBonus: [70, 70, 70, 70],
		burntCookable: itemID('Burnt cave eel')
	},
	{
		level: 40,
		xp: 120,
		id: itemID('Lobster'),
		name: 'Lobster',
		alias: ['lob'],
		inputCookables: { [itemID('Raw lobster')]: 1 },
		stopBurnAt: 74,
		stopBurnAtCG: 64,
		burnKourendBonus: [70, 70, 61, 61],
		burntCookable: itemID('Burnt lobster')
	},
	{
		level: 41,
		xp: 160,
		id: itemID('Cooked jubbly'),
		name: 'Jubbly',
		alias: ['Jubbly', 'cooked jubbly'],
		inputCookables: { [itemID('Raw jubbly')]: 1 },
		stopBurnAt: 99,
		burntCookable: itemID('Burnt jubbly')
	},
	{
		level: 41,
		xp: 124,
		id: itemID('Cooked graahk'),
		name: 'Graahk',
		alias: ['graahk', 'cooked graahk'],
		inputCookables: { [itemID('Raw graahk')]: 1 },
		stopBurnAt: 75,
		burnKourendBonus: [71, 67, 67, 67],
		burntCookable: 29_157,
		rumoursRequired: 25
	},
	{
		level: 43,
		xp: 130,
		id: itemID('Bass'),
		name: 'Bass',
		inputCookables: { [itemID('Raw bass')]: 1 },
		stopBurnAt: 80,
		burnKourendBonus: [75, 75, 75, 75],
		burntCookable: 367
	},
	{
		level: 45,
		xp: 140,
		id: itemID('Swordfish'),
		name: 'Swordfish',
		alias: ['sword'],
		inputCookables: { [itemID('Raw swordfish')]: 1 },
		stopBurnAt: 86,
		stopBurnAtCG: 81,
		burnKourendBonus: [76, 76, 76, 76],
		burntCookable: itemID('Burnt swordfish')
	},
	{
		level: 51,
		xp: 143,
		id: itemID('Cooked kyatt'),
		name: 'Kyatt',
		alias: ['kyatt', 'cooked kyatt'],
		inputCookables: { [itemID('Raw kyatt')]: 1 },
		stopBurnAt: 80,
		burnKourendBonus: [76, 71, 71, 71],
		burntCookable: 29_157,
		rumoursRequired: 25
	},
	{
		level: 59,
		xp: 154,
		id: itemID('Cooked pyre fox'),
		name: 'Pyre fox',
		alias: ['pyre fox', 'cooked pyre fox'],
		inputCookables: { [itemID('Raw pyre fox')]: 1 },
		stopBurnAt: 92,
		burnKourendBonus: [87, 82, 82, 82],
		burntCookable: 29_161,
		rumoursRequired: 25
	},
	{
		level: 62,
		xp: 150,
		id: itemID('Monkfish'),
		name: 'Monkfish',
		alias: ['monk'],
		inputCookables: { [itemID('Raw monkfish')]: 1 },
		stopBurnAt: 90,
		stopBurnAtCG: 87,
		burnKourendBonus: [86, 82, 82, 82],
		burntCookable: itemID('Burnt monkfish')
	},
	{
		level: 35,
		xp: 110,
		id: itemID('Rainbow fish'),
		name: 'Rainbow fish',
		alias: ['rainbow'],
		inputCookables: { [itemID('Raw rainbow fish')]: 1 },
		stopBurnAt: 64,
		stopBurnAtCG: 64,
		burnKourendBonus: [63, 60, 60, 60],
		burntCookable: itemID('Burnt rainbow fish')
	},
	{
		level: 65,
		xp: 200,
		id: itemID('Wine of zamorak'),
		name: 'Wine of zamorak',
		alias: ['zammy wine'],
		inputCookables: { [itemID("Zamorak's grapes")]: 1, [itemID('Jug of water')]: 1 },
		stopBurnAt: 98,
		burntCookable: itemID('Jug of bad wine')
	},
	{
		level: 68,
		xp: 175,
		id: itemID('Cooked sunlight antelope'),
		name: 'Sunlight antelope',
		alias: ['sunlight antelope', 'cooked sunlight antelope'],
		inputCookables: { [itemID('Raw sunlight antelope')]: 1 },
		stopBurnAt: 92,
		burnKourendBonus: [95, 82, 82, 82],
		burntCookable: 29_159,
		rumoursRequired: 50
	},
	{
		level: 80,
		xp: 210,
		id: itemID('Shark'),
		name: 'Shark',
		inputCookables: { [itemID('Raw shark')]: 1 },
		stopBurnAt: 99,
		stopBurnAtCG: 94,
		burnKourendBonus: [99, 99, 89, 84],
		burntCookable: itemID('Burnt shark')
	},
	{
		level: 82,
		xp: 211.3,
		id: itemID('Sea turtle'),
		name: 'Sea turtle',
		alias: ['sea', 'turtle'],
		inputCookables: { [itemID('Raw sea turtle')]: 1 },
		stopBurnAt: 99,
		burntCookable: itemID('Burnt sea turtle')
	},
	{
		level: 82,
		xp: 215,
		id: itemID('Cooked dashing kebbit'),
		name: 'Dashing kebbit',
		alias: ['dashing kebbit', 'cooked dashing kebbit'],
		inputCookables: { [itemID('Raw dashing kebbit')]: 1 },
		stopBurnAt: 99,
		burntCookable: 29_155,
		rumoursRequired: 50
	},
	{
		level: 84,
		xp: 230,
		id: itemID('Anglerfish'),
		name: 'Anglerfish',
		alias: ['angler'],
		inputCookables: { [itemID('Raw anglerfish')]: 1 },
		stopBurnAt: 99,
		stopBurnAtCG: 98,
		burnKourendBonus: [99, 99, 93, 88],
		burntCookable: itemID('Burnt anglerfish')
	},
	{
		level: 90,
		xp: 215,
		id: itemID('Dark crab'),
		name: 'Dark crab',
		alias: ['dark', 'crab'],
		inputCookables: { [itemID('Raw dark crab')]: 1 },
		stopBurnAt: 99,
		burntCookable: itemID('Burnt dark crab')
	},
	{
		level: 91,
		xp: 216.3,
		id: itemID('Manta ray'),
		name: 'Manta ray',
		alias: ['manta'],
		inputCookables: { [itemID('Raw manta ray')]: 1 },
		stopBurnAt: 99,
		burntCookable: itemID('Burnt manta ray')
	},
	{
		level: 92,
		xp: 220,
		id: itemID('Cooked moonlight antelope'),
		name: 'Moonlight antelope',
		alias: ['moonlight antelope', 'cooked moonlight antelope'],
		inputCookables: { [itemID('Raw moonlight antelope')]: 1 },
		stopBurnAt: 99,
		burntCookable: 29_159,
		rumoursRequired: 50
	}
];

export const CookingMethods = [
	{
		type: CookingMethodEnum.KarambwanShop,
		name: 'Karambwan Shop Cook + Drop',
		aliases: ['karambwan shop', 'karambwan shop cook', 'karambwan shop cook drop'],
		level: 92,
		gpCost: 133,
		quantityPerHour: 2450
	}
] as const;

const Cooking = defineSkill({
	aliases: ['cooking', 'cook'],
	Cookables,
	id: 'cooking',
	emoji: Emoji.Cooking,
	name: 'Cooking'
});

export default Cooking;
