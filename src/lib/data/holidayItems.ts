import { Items } from 'oldschooljs';

const halloweenItems = Items.resolveItems([
	// 2025
	'Spooky chair',
	'Grim reaper top',
	'Grim reaper bottoms',
	'Grim reaper gloves',
	'Spooky pumpkin lantern',
	// 2024
	'Beige pumpkin (happy)',
	'White pumpkin (happy)',
	'Yellow pumpkin (happy)',
	'Orange pumpkin (happy)',
	'Red pumpkin (happy)',
	'Dark green pumpkin (happy)',
	'Powder grey pumpkin (happy)',
	'Halloween scarecrow',
	'Scarecrow shirt',
	// 2023
	'Cobweb cape',
	'Web cloak',
	'Spider hat',
	// 2022
	'Witch hat',
	'Witch top',
	'Witch robes',
	'Witch boots',
	'Witch cape',
	'Treat cauldron',
	'Halloween wig',
	// 2021
	'Ugly halloween jumper (orange)',
	'Ugly halloween jumper (black)',
	'Haunted wine bottle',
	'Saucepan',
	// 2020
	'Headless head',
	// 2019
	'Skeleton lantern',
	'Pumpkin lantern',
	'Spookier boots',
	'Spookier gloves',
	'Spookier hood',
	'Spookier robe',
	'Spookier skirt',
	'Spooky boots',
	'Spooky gloves',
	'Spooky hood',
	'Spooky robe',
	'Spooky skirt',
	// 2018
	'Eek',
	'Clown mask',
	'Clown bow tie',
	'Clown gown',
	'Clown trousers',
	'Clown shoes',
	// 2017
	'Jonas mask',
	// 2016
	'Banshee mask',
	'Banshee top',
	'Banshee robe',
	// 2015
	'Gravedigger mask',
	'Gravedigger top',
	'Gravedigger leggings',
	'Gravedigger gloves',
	'Gravedigger boots',
	'Anti-panties',
	// 2014
	'Grim reaper hood',
	// 2013
	'Zombie head (hween)',
	'Jack lantern mask',
	'Skeleton mask',
	'Skeleton shirt',
	'Skeleton leggings',
	'Skeleton gloves',
	'Skeleton boots'
]);

const halloweenOnlyForPermIrons = Items.resolveItems([
	'Scythe',
	'Pumpkin',
	"Black h'ween mask",
	'Red halloween mask',
	'Green halloween mask',
	'Blue halloween mask'
]);

const christmasItems = Items.resolveItems(['Wrapping paper (xmas26)', 'Pyjama top', 'Pyjama bottoms']);

const christmasOnlyForPermIrons = Items.resolveItems([
	// 2025
	'Beer belly sweater',
	'Christmas dinner',
	'Jad jumper',
	'Lovley jubbly bib',
	// 2024
	'Dog disguise',
	'Dog boots',
	'Festive scarf',
	'Present box hat',
	// Present box hat recolours
	30481,
	30483,
	30485,
	// 2023
	'Snowglobe helmet',
	'Icy jumper',
	// 2022
	'Festive nutcracker hat',
	'Festive nutcracker top',
	'Festive nutcracker trousers',
	'Festive nutcracker boots',
	'Festive nutcracker staff',
	'Sweet nutcracker hat',
	'Sweet nutcracker top',
	'Sweet nutcracker trousers',
	'Sweet nutcracker boots',
	'Sweet nutcracker staff',
	'Christmas jumper',
	'Festive games crown',
	'Snow goggles & hat',
	"Santa's list",
	'Sack of coal',
	// 2021
	'Festive elf hat',
	'Festive elf slippers',
	'Snowman ring',
	'Secret santa present (red)',
	'Secret santa present (blue)',
	'Secret santa present (green)',
	'Secret santa present (black)',
	'Secret santa present (gold)',
	// 2020
	'Giant boulder',
	'Goblin decorations',
	// 2019
	'Green gingerbread shield',
	'Red gingerbread shield',
	'Blue gingerbread shield',
	// 2018
	'Star-face',
	'Tree top',
	'Tree skirt',
	'Candy cane',
	// 2017: use the wearable rewards rather than the similarly named quest items.
	21847, // Snow imp costume head
	21849, // Snow imp costume body
	21851, // Snow imp costume legs
	21853, // Snow imp costume tail
	21855, // Snow imp costume gloves
	21857, // Snow imp costume feet
	"Wise old man's santa hat",
	// 2016
	'Snow globe',
	'Sack of presents',
	'Giant present',
	// 2015
	'Black santa hat',
	'Inverted santa hat',
	// 2014
	'Bobble hat',
	'Bobble scarf',
	'Jester hat',
	'Jester scarf',
	'Tri-jester hat',
	'Tri-jester scarf',
	'Woolly hat',
	'Woolly scarf',
	'Red marionette',
	'Green marionette',
	'Blue marionette',
	'Santa mask',
	'Santa jacket',
	'Santa pantaloons',
	'Santa gloves',
	'Santa boots',
	'Antisanta mask',
	'Antisanta jacket',
	'Antisanta pantaloons',
	'Antisanta gloves',
	'Antisanta boots',
	'Yo-yo',
	// 2013
	'Reindeer hat',
	'Wintumber tree',
	'Black partyhat',
	'Rainbow partyhat',
	// Christmas rares
	'Red partyhat',
	'Yellow partyhat',
	'Blue partyhat',
	'Green partyhat',
	'Purple partyhat',
	'White partyhat',
	'Santa hat',
	'Christmas cracker'
]);

export const HolidayItems = {
	Christmas: {
		christmasItems,
		christmasOnlyForPermIrons
	},
	Halloween: {
		halloweenItems,
		halloweenOnlyForPermIrons
	}
};
