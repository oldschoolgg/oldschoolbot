import { Items, resolveItems } from 'oldschooljs';

import { getSimilarItems } from '@/lib/data/similarItems.js';

export const tameGearCL = Items.resolveItems([
	'Dragon igne armor',
	'Barrows igne armor',
	'Volcanic igne armor',
	'Justiciar igne armor',
	'Drygore igne armor',
	'Dwarven igne armor',
	'Gorajan igne armor',
	'Runite igne claws',
	'Dragon igne claws',
	'Barrows igne claws',
	'Volcanic igne claws',
	'Drygore igne claws',
	'Dwarven igne claws',
	'Gorajan igne claws',
	'Seamonkey staff (t1)',
	'Seamonkey staff (t2)',
	'Seamonkey staff (t3)',
	'Impling locator',
	'Divine ring',
	'Abyssal jibwings (e)',
	'Demonic jibwings (e)',
	'Third age jibwings (e)',
	'Abyssal jibwings',
	'Demonic jibwings',
	'Third age jibwings'
]);

export const customPetsCL = resolveItems([
	'Doug',
	'Zippy',
	'Shelldon',
	'Remy',
	'Lil Lamb',
	'Harry',
	'Klik',
	'Wintertoad',
	'Scruffy',
	'Zak',
	'Hammy',
	'Skipper',
	'Ori',
	'Takon',
	'Obis',
	'Peky',
	'Plopper',
	'Brock',
	'Wilvus',
	'Ishi',
	'Sandy',
	'Baby kalphite king',
	'Steve',
	'Frostbite',
	'Voidling',
	'Baby duckling',
	'Jal-MejJak',
	'Blabberbeak',
	'Queen black dragonling',
	'Mr. E',
	'Nexterminator',
	'Phoenix eggling',
	'Cogsworth',
	'Mini moktang',
	'Brain lee',
	'Balloon cat',
	'Baby yaga house',
	'Gary',
	'Crush',
	'Herbert',
	'Echo',
	'Doopy',
	'Fungo',
	'Noom',
	'Baby venatrix',
	'Mini akumu',
	'Octo',
	'Archibald'
]);

export const discontinuedCustomPetsCL = resolveItems([
	'Hoppy',
	'Craig',
	'Smokey',
	'Flappy',
	'Corgi',
	'Snappy the turtle',
	'Cob',
	'Gregoyle',
	'Mini Pumpkinhead',
	'Seer',
	'Leia',
	'Buzz',
	'Kuro',
	'Frosty',
	'Eggy',
	'Buggy',
	'Casper',
	'Mini mortimer',
	'Rudolph',
	'Cluckers',
	'Polterpup',
	'Mumpkin',
	'Grinchling',
	'Shrimpy',
	'Waddles',
	'Tasty',
	'Night-mare',
	'Ember',
	'Wubbles',
	'Magnabbit',
	'Partycrab',
	'Patricia',
	'Sam',
	"Boo'ala"
]);

// Real all dc pets:
export const allDiscontinuedPets = [...new Set([...discontinuedCustomPetsCL.flatMap(getSimilarItems)])];
// Should be just alt art pets here:
export const discontinuedCustomPetsAltArt = allDiscontinuedPets.filter(p => !discontinuedCustomPetsCL.includes(p));

export const kingGoldemarCL = resolveItems([
	'Broken dwarven warhammer',
	'Dwarven ore',
	'Dwarven crate',
	'Athelas seed'
]);

export const abyssalDragonCL = resolveItems(['Abyssal thread', 'Abyssal cape', 'Dragon hunter lance', 'Ori']);

export const nihilizCL = resolveItems(['Nihil horn', 'Zaryte vambraces', 'Nihil shard', 'Nexling']);

export const vasaMagusCL = resolveItems([
	'Tattered robes of Vasa',
	'Jar of magic',
	'Voidling',
	'Magus scroll',
	'Magical artifact'
]);

export const naxxusCL = resolveItems([
	'Dark crystal',
	'Abyssal gem',
	'Tattered tome',
	'Spellbound ring',
	'Korulsi seed'
]);

export const kalphiteKingCL = resolveItems([
	'Drygore mace',
	'Offhand drygore mace',
	'Drygore longsword',
	'Offhand drygore longsword',
	'Drygore rapier',
	'Offhand drygore rapier',
	'Perfect chitin',
	'Baby kalphite king'
]);

export const ignecarusCL = resolveItems(['Ignecarus scales', 'Ignecarus dragonclaw', 'Dragon egg', 'Ignis ring']);

export const treeBeardCL = resolveItems([
	// Tangleroot pets
	20_661,
	24_555,
	24_557,
	24_559,
	24_561,
	24_563,
	'Mysterious seed',
	'Korulsi seed',
	'Grand crystal acorn',
	'Ent hide'
]);

export const seaKrakenCL = resolveItems([
	// Tangleroot pets
	'Fish sack',
	'Pufferfish',
	'Squid dye'
]);

export const queenBlackDragonCL = resolveItems([
	'Queen black dragonling',
	'Draconic visage',
	'Royal dragon kiteshield',
	'Dragonbone upgrade kit',
	'Royal torsion spring',
	'Royal sight',
	'Royal frame',
	'Royal bolt stabiliser'
]);

export const orymCL = resolveItems([
	'Forsaken tear',
	'Sacrilegious flask',
	'Orylin',
	'Primordial heartstring',
	'Primordial spine'
]);

export const orrodilCL = resolveItems([
	'Celestial flame',
	'Shattered pendant',
	'Orrodin',
	'Primordial heartstring',
	'Primordial spine'
]);

export const fungalBehemothCL = resolveItems(['Verdant heart', 'Prolific twine']);

export const crystallineSentinelCL = resolveItems(['Sentinel core', 'Starfire bow (u)']);

export const akumuCL = resolveItems(['Mini akumu', 'Nightmarish ashes', 'Cursed onyx', 'Demon statuette']);
export const venatrixCL = resolveItems(['Baby venatrix', 'Venatrix eggs', 'Venatrix webbing', 'Spiders leg bottom']);
export const yetiCL = resolveItems(['Raw yeti meat', 'Yeti hide', 'Frostclaw cape', 'Cold heart', 'Penguin egg']);

export const gorajanWarriorOutfit = resolveItems([
	'Gorajan warrior helmet',
	'Gorajan warrior top',
	'Gorajan warrior legs',
	'Gorajan warrior gloves',
	'Gorajan warrior boots'
]);
export const gorajanOccultOutfit = resolveItems([
	'Gorajan occult helmet',
	'Gorajan occult top',
	'Gorajan occult legs',
	'Gorajan occult gloves',
	'Gorajan occult boots'
]);
export const gorajanArcherOutfit = resolveItems([
	'Gorajan archer helmet',
	'Gorajan archer top',
	'Gorajan archer legs',
	'Gorajan archer gloves',
	'Gorajan archer boots'
]);
export const empyreanOutfit = resolveItems([
	'Empyrean greathelm',
	'Empyrean greatplate',
	'Empyrean greatgreaves',
	'Empyrean greatgauntlets',
	'Empyrean greatsabaton'
]);

export const brokenTorvaOutfit = resolveItems([
	'Torva full helm (broken)',
	'Torva platebody (broken)',
	'Torva platelegs (broken)',
	'Torva boots (broken)',
	'Torva gloves (broken)'
]);
export const brokenPernixOutfit = resolveItems([
	'Pernix cowl (broken)',
	'Pernix body (broken)',
	'Pernix chaps (broken)',
	'Pernix boots (broken)',
	'Pernix gloves (broken)'
]);
export const brokenVirtusOutfit = resolveItems([
	'Virtus mask (broken)',
	'Virtus robe top (broken)',
	'Virtus robe legs (broken)',
	'Virtus boots (broken)',
	'Virtus gloves (broken)'
]);
export const torvaOutfit = resolveItems([
	'Torva full helm',
	'Torva platebody',
	'Torva platelegs',
	'Torva boots',
	'Torva gloves'
]);
export const pernixOutfit = resolveItems([
	'Pernix cowl',
	'Pernix body',
	'Pernix chaps',
	'Pernix boots',
	'Pernix gloves'
]);
export const virtusOutfit = resolveItems([
	'Virtus mask',
	'Virtus robe top',
	'Virtus robe legs',
	'Virtus boots',
	'Virtus gloves'
]);
export const nexAncientWeapons = resolveItems(['Virtus crystal', 'Zaryte bow']);

export const nexUniqueDrops = [
	...brokenTorvaOutfit,
	...brokenPernixOutfit,
	...brokenVirtusOutfit,
	...nexAncientWeapons
];

export const nexCL = [
	...nexUniqueDrops,
	...resolveItems(['Frozen key', 'Bloodsoaked feather', 'Ancient emblem', 'Ancient hilt'])
];

export const customBossesDropsThatCantBeDroppedInMBs = [
	...kingGoldemarCL,
	...abyssalDragonCL,
	...vasaMagusCL,
	...nexCL,
	...kalphiteKingCL,
	...ignecarusCL
];

export const moktangCL = resolveItems([
	'Mini moktang',
	'Volcanic dye',
	'Igne gear frame',
	'Volcanic shards',
	'Dragonstone upgrade kit'
]);

export const dwarvenOutfit = resolveItems([
	'Dwarven full helm',
	'Dwarven platebody',
	'Dwarven platelegs',
	'Dwarven boots',
	'Dwarven gloves'
]);

export const doaMetamorphPets = resolveItems(['Bruce', 'Pearl', 'Bluey']);
export const allDOAPets = resolveItems([...doaMetamorphPets, 'Crush']);

export const doaCL = resolveItems([
	'Shark jaw',
	'Shark tooth',
	'Oceanic relic',
	'Aquifer aegis',
	'Oceanic dye',
	'Crush',
	...doaMetamorphPets,
	'Oceanic shroud (tier 1)',
	'Oceanic shroud (tier 2)',
	'Oceanic shroud (tier 3)',
	'Oceanic shroud (tier 4)',
	'Oceanic shroud (tier 5)'
]);

export const polyporeDungeonCL = resolveItems([
	'Mycelium leggings web',
	'Mycelium poncho web',
	'Mycelium visor web',
	'Neem drupe',
	'Polypore spore',
	'Grifolic flake',
	'Grifolic gloves',
	'Grifolic orb',
	'Gorajian mushroom',
	'Tombshroom spore',
	'Ganodermic flake',
	'Ganodermic gloves',
	'Ganodermic boots'
]);

export const superiorTormentedDemonCL = resolveItems([
	'Dragon claw',
	'Offhand dragon claw',
	'Ruined dragon armour slice',
	'Ruined dragon armour lump',
	'Ruined dragon armour shard',
	'Dragon limbs'
]);

export const dungeoneeringCL = resolveItems([
	'Chaotic rapier',
	'Chaotic longsword',
	'Chaotic maul',
	'Chaotic staff',
	'Chaotic crossbow',
	'Offhand Chaotic rapier',
	'Offhand Chaotic longsword',
	'Offhand chaotic crossbow',
	'Scroll of life',
	'Scroll of efficiency',
	'Scroll of cleansing',
	'Scroll of dexterity',
	'Scroll of teleportation',
	'Scroll of farming',
	'Scroll of proficiency',
	'Scroll of mystery',
	'Scroll of longevity',
	'Scroll of the hunt',
	'Farseer kiteshield',
	'Chaotic remnant',
	'Frostbite',
	'Gorajan shards',
	'Amulet of zealots',
	'Herbicide',
	'Gorajan warrior helmet',
	'Gorajan warrior top',
	'Gorajan warrior legs',
	'Gorajan warrior gloves',
	'Gorajan warrior boots',
	'Gorajan archer helmet',
	'Gorajan archer top',
	'Gorajan archer legs',
	'Gorajan archer gloves',
	'Gorajan archer boots',
	'Gorajan occult helmet',
	'Gorajan occult top',
	'Gorajan occult legs',
	'Gorajan occult gloves',
	'Gorajan occult boots',
	'Arcane blast necklace',
	'Farsight snapshot necklace',
	"Brawler's hook necklace",
	'Daemonheim agility pass',
	'Dungeoneering dye',
	'Gorajan bonecrusher (u)'
]);

export const vladDrakanCL = resolveItems([
	'Vampyre hunter boots',
	'Vampyre hunter legs',
	'Vampyre hunter top',
	'Vampyre hunter cuffs',
	'Vampyre hunter hat',
	'Blightbrand',
	'Vampyric plushie',
	'Echo'
]);

export const divinersOutfit = resolveItems([
	"Diviner's headwear",
	"Diviner's robe",
	"Diviner's legwear",
	"Diviner's handwear",
	"Diviner's footwear"
]);

export const araxxorCL = resolveItems([
	'Nid',
	'Araxyte venom sack',
	'Spider cave teleport',
	'Araxyte fang',
	'Noxious point',
	'Noxious blade',
	'Noxious pommel',
	'Araxyte head',
	'Jar of venom',
	'Coagulated venom'
]);

export const divineDominionCL = Items.resolveItems([
	'Zamorak egg',
	'Baby zamorak hawk',
	'Juvenile zamorak hawk',
	'Zamorak hawk',
	'Warpriest of Zamorak set',
	'Guthix egg',
	'Baby guthix raptor',
	'Juvenile guthix raptor',
	'Guthix raptor',
	'Saradomin egg',
	'Baby saradomin owl',
	'Juvenile saradomin owl',
	'Saradomin owl',
	'Warpriest of Saradomin set',
	'Warpriest of Bandos set',
	'Warpriest of Armadyl set'
]);

export const spectatorClothes = Items.resolveItems([
	'A stylish hat (male, yellow)',
	'Shirt (male, yellow)',
	'Leggings (yellow)',
	'A stylish hat (male, maroon)',
	'Shirt (male, maroon)',
	'Leggings (maroon)',
	'A stylish hat (male, green)',
	'Shirt (male, green)',
	'Leggings (green)',
	'A stylish hat (female, yellow)',
	'Shirt (female, yellow)',
	'Skirt (yellow)',
	'A stylish hat (female, maroon)',
	'Shirt (female, maroon)',
	'Skirt (maroon)',
	'A stylish hat (female, green)',
	'Shirt (female, green)',
	'Skirt (green)',
	'Shoes (male, shoes)',
	'Shoes (male, boots)',
	'Shoes (female, straps)',
	'Shoes (female, flats)'
]);
