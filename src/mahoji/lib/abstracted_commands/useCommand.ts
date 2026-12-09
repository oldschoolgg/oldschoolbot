import { BSOItem } from '@/lib/bso/BSOItem.js';
import { scriptImageGenerator } from '@/lib/bso/canvas/scriptImages.js';
import { getTier, isCategoryMaintained } from '@/lib/bso/commands/islandUpgrades.js';
import { addToDoubleLootTimer } from '@/lib/bso/doubleLoot.js';
import { allDyes, dyedItems } from '@/lib/bso/dyedItems.js';
import { mysteriousStepData } from '@/lib/bso/mysteryTrail.js';
import { divinationEnergies } from '@/lib/bso/skills/divination.js';
import { getLydiaQuote } from '@/lib/bso/summerDays.js';

import { bold, EmbedBuilder } from '@oldschoolgg/discord';
import { notEmpty, objectEntries, Time } from '@oldschoolgg/toolkit';
import { randArrItem, randInt } from 'node-rng';
import { Bank, type Item, Items, resolveItems } from 'oldschooljs';

import { gearImages } from '@/lib/canvas/gearImageData.js';
import { BitField } from '@/lib/constants.js';
import { unlockPetMetamorph } from '@/lib/minions/functions/unlockPetMetamorph.js';
import { getPetVariation, petUnlockItemIds } from '@/lib/petVariations.js';
import { makeArchonButton } from '@/lib/util/interactions.js';
import { assert } from '@/lib/util/logError.js';
import { archonPresentations, getEligibleTier } from '@/mahoji/lib/abstracted_commands/archonCommand.js';
import { flowerTable } from '@/mahoji/lib/abstracted_commands/hotColdCommand.js';
import { readState } from '@/mahoji/lib/abstracted_commands/islandCommand.js';

const easterUseTrollItemIDs = new Set([Items.getOrThrow('Magnegg').id, Items.getOrThrow('Wabbit eggs').id]);
const easterUseTrollMessages = [
	'🥚 The egg refuses. It has standards.',
	'🐇 You try that combo. Somewhere, a Wabbit files a complaint.',
	'🤨 The Magnegg looks deeply unimpressed.',
	'🥚 Nothing happens, except a faint sense of being judged.',
	'🐰 The Wabbit eggs rustle mysteriously, then do absolutely nothing.',
	'🫠 You were so preoccupied with whether you could, you never asked whether the egg cared.',
	'🥚 The Magnegg emits a vibe best described as "no."',
	'🐇 A distant bunny laughs at your crafting attempt.',
	'🙄 The eggs decline to participate in whatever this is.',
	'🥚 You tap the items together. The items remain unconvinced.',
	'🐰 The Wabbit union will be hearing about this.',
	'✨ For one brief moment, it almost seems like something might happen. It does not.'
] as const;

const messageInABottleMessages = [
	"We are but a week from finishing our journey, yet the seas have claimed my dearest and only friend, Felris, a noble pup. He was loyal and uplifting, and warmed the heart on a cold day. The tragedy of his loss echoes in the lonely crash of the waves, a vivid reminder of a journey he couldn't complete. Alone, I endure, with only his memory as my companion.",
	`Dear Finder,


Let me introduce you to Slippy, a crewmate whose snores are the stuff of legends. Once, in the dead calm of night, his thunderous snoring was mistaken for an approaching storm, causing a panic-induced sail reefing operation. In our world, it's not "Beware of the Kraken", it's "Beware of Slippy's snores".`,
	`Crewmen,


Tis the last time I will warn ye, if we would come upon he who we shall not name, man the ballista's, and remember... FSR.


Focus.
Shoot.
Reload.

~ Your Captain`
];

interface Usable {
	items: Item[];
	run: (user: MUser) => CommandResponse | Awaited<CommandResponse>;
}
const usables: Usable[] = [];

interface UsableUnlock {
	item: Item;
	bitfield: BitField;
	resultMessage: string;
}
export const usableUnlocks: UsableUnlock[] = [
	{
		item: Items.getOrThrow('Torn prayer scroll'),
		bitfield: BitField.HasTornPrayerScroll,
		resultMessage: 'You used your Torn prayer scroll, and unlocked the Preserve prayer.'
	},
	{
		item: Items.getOrThrow('Dexterous prayer scroll'),
		bitfield: BitField.HasDexScroll,
		resultMessage: 'You used your Dexterous prayer scroll, and unlocked the Rigour prayer.'
	},
	{
		item: Items.getOrThrow('Arcane prayer scroll'),
		bitfield: BitField.HasArcaneScroll,
		resultMessage: 'You used your Arcane prayer scroll, and unlocked the Augury prayer.'
	},
	{
		item: Items.getOrThrow('Slepey tablet'),
		bitfield: BitField.HasSlepeyTablet,
		resultMessage: 'You used your Slepey tablet, and unlocked the Slepe teleport.'
	},
	{
		item: Items.getOrThrow('Scroll of farming'),
		bitfield: BitField.HasScrollOfFarming,
		resultMessage:
			'You have used your Scroll of farming - you feel your Farming skills have improved and are now able to use more Farming patches.'
	},
	{
		item: Items.getOrThrow('Scroll of longevity'),
		bitfield: BitField.HasScrollOfLongevity,
		resultMessage:
			'You have used your Scroll of longevity - your future slayer tasks will always have 2x more quantity.'
	},
	{
		item: Items.getOrThrow('Scroll of the hunt'),
		bitfield: BitField.HasScrollOfTheHunt,
		resultMessage: 'You have used your Scroll of the hunt - you feel your hunting skills have improved.'
	},
	{
		item: Items.getOrThrow('Banana enchantment scroll'),
		bitfield: BitField.HasBananaEnchantmentScroll,
		resultMessage: 'You have used your Banana enchantment scroll - you feel your monkey magic skills have improved.'
	},
	{
		item: Items.getOrThrow('Daemonheim agility pass'),
		bitfield: BitField.HasDaemonheimAgilityPass,
		resultMessage: 'You show your pass to the Daemonheim guards, and they grant you access to their rooftops.'
	},
	{
		item: Items.getOrThrow('Guthix engram'),
		bitfield: BitField.HasGuthixEngram,
		resultMessage: "You place the Guthix engram in Juna's cave, restoring some balance to the world..."
	},
	{
		item: Items.getOrThrow('Runescroll of bloodbark'),
		bitfield: BitField.HasBloodbarkScroll,
		resultMessage: 'You used your Runescroll of bloodbark, and unlocked the ability to create Bloodbark armour.'
	},
	{
		item: Items.getOrThrow('Runescroll of swampbark'),
		bitfield: BitField.HasSwampbarkScroll,
		resultMessage: 'You used your Runescroll of Swampbark, and unlocked the ability to create Swampbark armour.'
	},
	{
		item: Items.getOrThrow("Saradomin's light"),
		bitfield: BitField.HasSaradominsLight,
		resultMessage: "You used your Saradomin's light."
	},
	{
		item: Items.getOrThrow('Frozen tablet'),
		bitfield: BitField.UsedFrozenTablet,
		resultMessage: 'You used your Frozen tablet.'
	},
	{
		item: Items.getOrThrow('Scarred tablet'),
		bitfield: BitField.UsedScarredTablet,
		resultMessage: 'You used your Scarred tablet.'
	},
	{
		item: Items.getOrThrow('Sirenic tablet'),
		bitfield: BitField.UsedSirenicTablet,
		resultMessage: 'You used your Sirenic tablet.'
	},
	{
		item: Items.getOrThrow('Strangled tablet'),
		bitfield: BitField.UsedStrangledTablet,
		resultMessage: 'You used your Strangled tablet.'
	},
	{
		item: Items.getOrThrow('Moondash charm'),
		bitfield: BitField.HasMoondashCharm,
		resultMessage: 'You used your Moondash charm, the power of the moon now boosts your farming trips.'
	},
	...divinationEnergies
		.filter(e => e.boonBitfield !== null)
		.map(e => ({
			item: e.boon!,
			bitfield: e.boonBitfield!,
			resultMessage: `You used your ${e.boon!.name}, and now receive bonus XP!`
		})),
	{
		item: Items.getOrThrow('Deadeye prayer scroll'),
		bitfield: BitField.HasDeadeyeScroll,
		resultMessage: 'You used your Deadeye prayer scroll, and unlocked the Deadeye prayer.'
	},
	{
		item: Items.getOrThrow('Mystic vigour prayer scroll'),
		bitfield: BitField.HasMysticVigourScroll,
		resultMessage: 'You used your Mystic vigour prayer scroll, and unlocked the Mystic vigour prayer.'
	},
	{
		item: Items.getOrThrow('Rite of vile transference'),
		bitfield: BitField.HasRiteOfVileTransference,
		resultMessage: 'You used your Rite of vile transference.'
	}
];
for (const usableUnlock of usableUnlocks) {
	usables.push({
		items: [usableUnlock.item],
		run: async user => {
			if (user.bitfield.includes(usableUnlock.bitfield)) {
				return "You already used this item, you can't use it again.";
			}
			await user.transactItems({
				itemsToRemove: new Bank().add(usableUnlock.item.id),
				otherUpdates: {
					bitfield: {
						push: usableUnlock.bitfield
					}
				}
			});
			return usableUnlock.resultMessage;
		}
	});
}

export const genericUsables: {
	items: [Item, Item] | [Item];
	cost: Bank;
	loot: Bank | (() => Bank) | null;
	response: (loot: Bank) => CommandResponse | Awaited<CommandResponse>;
	addToCL?: boolean;
}[] = [
	{
		items: [Items.getOrThrow(BSOItem.SOLSTICE_SPARK_ESSENCE), Items.getOrThrow(BSOItem.WINTER_SOLSTICE_TREE)],
		cost: new Bank().add(BSOItem.SOLSTICE_SPARK_ESSENCE),
		loot: new Bank().add(BSOItem.SOLSTICE_SPARK_ESSENCE_INERT).add(BSOItem.HOLLY),
		response: () =>
			'A little branch sprouts from your tree and grows tiny roots. Its lights wink, it bounces in a red scarf, and Holly peeks up at you. The tree remains yours, and the vial is now inert.',
		addToCL: true
	},
	{
		items: [Items.getOrThrow('Banana'), Items.getOrThrow('Monkey')],
		cost: new Bank().add('Banana').freeze(),
		loot: null,
		response: () => 'You fed a Banana to your Monkey!'
	},
	{
		items: [Items.getOrThrow('Knife'), Items.getOrThrow('Turkey')],
		cost: new Bank().add('Turkey'),
		loot: new Bank().add('Turkey drumstick', 3),
		response: () => 'You cut your Turkey into 3 drumsticks!',
		addToCL: true
	},
	{
		items: [Items.getOrThrow('Shiny mango'), Items.getOrThrow('Magus scroll')],
		cost: new Bank().add('Shiny mango').add('Magus scroll'),
		loot: new Bank().add('Magical mango'),
		response: () => 'You enchanted your Shiny mango into a Magical mango!',
		addToCL: true
	},
	{
		items: [Items.getOrThrow('Blabberbeak'), Items.getOrThrow('Magical mango')],
		cost: new Bank().add('Magical mango').add('Blabberbeak'),
		loot: new Bank().add('Mangobeak'),
		response: () =>
			'You fed a Magical mango to Blabberbeak, and he transformed into a weird-looking mango bird, oops.',
		addToCL: true
	},
	{
		items: [Items.getOrThrow('Candle'), Items.getOrThrow('Celebratory cake')],
		cost: new Bank().add('Candle').add('Celebratory cake'),
		loot: new Bank().add('Celebratory cake with candle'),
		response: () => 'You stick a candle in your cake.',
		addToCL: true
	},
	{
		items: [Items.getOrThrow('Tinderbox'), Items.getOrThrow('Celebratory cake with candle')],
		cost: new Bank().add('Celebratory cake with candle'),
		loot: new Bank().add('Lit celebratory cake'),
		response: () => 'You light the candle in your cake.',
		addToCL: true
	},
	{
		items: [Items.getOrThrow('Klik'), Items.getOrThrow('Celebratory cake with candle')],
		cost: new Bank().add('Celebratory cake with candle'),
		loot: new Bank().add('Burnt celebratory cake'),
		response: () => 'You try to get Klik to light the candle... but he burnt the cake..',
		addToCL: true
	},
	{
		items: [Items.getOrThrow('Sun Scream'), Items.getOrThrow('Patricia')],
		cost: new Bank().add('Sun Scream').add('Patricia'),
		loot: new Bank().add('Lydia'),
		response: () => {
			return {
				content: '💀 You coat Patricia in Sun Scream...',
				embeds: [
					new EmbedBuilder()
						.setDescription(getLydiaQuote())
						.setImage(
							'https://media.discordapp.net/attachments/851273567416483861/1516534890911240242/image.png'
						)
				]
			};
		},
		addToCL: true
	},
	{
		items: [Items.getOrThrow('Sun Scream'), Items.getOrThrow('Partycrab')],
		cost: new Bank().add('Sun Scream').add('Partycrab'),
		loot: new Bank().add('Mona'),
		response: () => 'You rub Sun Scream onto Partycrab, and it struts away looking dramatically beach-goth.',
		addToCL: true
	},
	{
		items: [Items.getOrThrow('Sun Scream'), Items.getOrThrow('Dwarven warhammer')],
		cost: new Bank().add('Sun Scream').add('Dwarven warhammer'),
		loot: new Bank().add('Gothic Dwarven warhammer'),
		response: () =>
			'You polish the Dwarven warhammer with Sun Scream, leaving it with a dark purple, sea-salted finish.',
		addToCL: true
	},
	{
		items: [Items.getOrThrow('Pestle and mortar'), Items.getOrThrow('Purple sand dollar')],
		cost: new Bank().add('Purple sand dollar'),
		loot: new Bank().add('Purple dust'),
		response: () => 'You grind the Purple sand dollar into a fine heap of shimmering Purple dust.',
		addToCL: true
	},
	{
		items: [Items.getOrThrow('Purple dust'), Items.getOrThrow('Bottle of sea water')],
		cost: new Bank().add('Purple dust').add('Bottle of sea water'),
		loot: new Bank().add('Sun Scream (unf)'),
		response: () => 'You mix the Purple dust into the Bottle of sea water, creating a murky Sun Scream (unf).',
		addToCL: true
	},
	{
		items: [Items.getOrThrow('Sun Scream (unf)'), Items.getOrThrow('Black shell')],
		cost: new Bank().add('Sun Scream (unf)').add('Black shell'),
		loot: new Bank().add('Sun Scream'),
		response: () =>
			'You crush the Black shell into the unfinished mixture, and it settles into a finished bottle of Sun Scream.',
		addToCL: true
	},
	{
		items: [Items.getOrThrow('Mithril seeds')],
		cost: new Bank().add('Mithril seeds').freeze(),
		loot: () => flowerTable.roll(),
		response: loot => `You planted a Mithril seed and got ${loot}!`
	},
	{
		items: [Items.getOrThrow('Gloom and doom potion'), Items.getOrThrow('Broomstick')],
		cost: new Bank().add('Gloom and doom potion').add('Broomstick'),
		loot: new Bank().add('Grim sweeper'),
		response: () =>
			'You pour the Gloom and doom potion on the Broomstick... it transforms into an evil.. deathly broom with a scythe on one end and a skull handle!',
		addToCL: true
	},
	{
		items: [Items.getOrThrow('Message in a bottle')],
		cost: new Bank().add('Message in a bottle'),
		loot: null,
		response: async () => ({
			content: 'You open the bottle, reading the scroll inside, and then return it to the ocean...',
			files: [
				{
					buffer: await scriptImageGenerator.generateScriptImage(
						randArrItem(messageInABottleMessages) ?? messageInABottleMessages[0]
					),
					name: 'image.png'
				}
			]
		})
	},
	{
		items: [Items.getOrThrow('Spooky aura'), Items.getOrThrow('Spooky sheet')],
		cost: new Bank().add('Spooky aura').add('Spooky sheet'),
		loot: new Bank().add('Casper'),
		response: () =>
			'You throw the spooky sheet onto the spooky aura, only to realize the aura is actually a ghost! Wow!',
		addToCL: true
	},
	/**
	 *
	 * Milk
	 *
	 */
	// Raw rat milk
	{
		items: [Items.getOrThrow('Bucket'), Items.getOrThrow('Remy')],
		cost: new Bank().add('Bucket'),
		loot: new Bank().add('Raw rat milk'),
		response: () => 'You milk Remy (???) and obtain some raw rat milk. Gross.',
		addToCL: true
	},
	// Scorched rat milk
	{
		items: [Items.getOrThrow('Raw rat milk'), Items.getOrThrow('Klik')],
		cost: new Bank().add('Raw rat milk'),
		loot: new Bank().add('Scorched rat milk'),
		response: () =>
			'You hold up the raw rat milk to Klik, and look away as he breathes a hot fire on it, purifying it.',
		addToCL: true
	},
	// Fresh rat milk
	{
		items: [Items.getOrThrow('Scorched rat milk'), Items.getOrThrow('Wintertoad')],
		cost: new Bank().add('Scorched rat milk'),
		loot: new Bank().add('Fresh rat milk'),
		response: () => 'You put your Wintertoad in the milk to cool it down.',
		addToCL: true
	},
	{
		items: [Items.getOrThrow('Scorched rat milk'), Items.getOrThrow('Frosty')],
		cost: new Bank().add('Scorched rat milk'),
		loot: new Bank().add('Fresh rat milk'),
		response: () => 'You dip your Frosty into the milk, cooling it down. Frosty seems a little slimmer now.',
		addToCL: true
	},
	/**
	 *
	 * Chocolate bar
	 *
	 */
	// Chomped chocolate bits
	{
		items: [Items.getOrThrow('Cocoa bean'), Items.getOrThrow('Steve')],
		cost: new Bank().add('Cocoa bean'),
		loot: new Bank().add('Chomped chocolate bits'),
		response: () => "You throw the cocoa bean in Steve's mouth, who then chomps it into tiny pieces.",
		addToCL: true
	},
	{
		items: [Items.getOrThrow('Cocoa bean'), Items.getOrThrow('Frostbite')],
		cost: new Bank().add('Cocoa bean'),
		loot: new Bank().add('Chomped chocolate bits'),
		response: () => "You throw the cocoa bean in Frostbite's mouth, who then chomps it into tiny pieces.",
		addToCL: true
	},
	// Metallic cocolate dust
	{
		items: [Items.getOrThrow('Chomped chocolate bits'), Items.getOrThrow('Takon')],
		cost: new Bank().add('Chomped chocolate bits'),
		loot: new Bank().add('Metallic chocolate dust'),
		response: () =>
			'Takon smashes the chocolate bits on his anvil, turning them into chocolate dust... *tastes some* metallic... chocolate dust.',
		addToCL: true
	},
	{
		items: [Items.getOrThrow('Chomped chocolate bits'), Items.getOrThrow('Ori')],
		cost: new Bank().add('Chomped chocolate bits'),
		loot: new Bank().add('Metallic chocolate dust'),
		response: () =>
			'Ori smashes the chocolate bits on his anvil, turning them into chocolate dust... *tastes some* metallic... chocolate dust.',
		addToCL: true
	},
	// Chocolate bar
	{
		items: [Items.getOrThrow('Metallic chocolate dust'), Items.getOrThrow('Fresh rat milk')],
		cost: new Bank().add('Metallic chocolate dust').add('Fresh rat milk'),
		loot: new Bank().add('Pristine chocolate bar'),
		response: () => 'You created a Pristine chocolate bar.',
		addToCL: true
	},
	// Ashy Flour
	{
		items: [Items.getOrThrow('Ashes'), Items.getOrThrow('Skipper')],
		cost: new Bank().add('Ashes'),
		loot: new Bank().add('Ashy flour'),
		response: () => "Skipper manages to do some paperwork magic, and legally classify the ashes as 'Ashy flour'.",
		addToCL: true
	},
	/**
	 *
	 * Snail oil
	 *
	 */
	{
		items: [Items.getOrThrow('Vial'), Items.getOrThrow('Gary')],
		cost: new Bank().add('Vial'),
		loot: new Bank().add('Snail oil'),
		response: () => "You scrape some of Gary's oil into a vial.",
		addToCL: true
	},
	{
		items: [Items.getOrThrow('Vial'), Items.getOrThrow('Plopper')],
		cost: new Bank().add('Vial'),
		loot: new Bank().add('Snail oil'),
		response: () => 'You pick some snails off Ploppers skin and squeeze them into the vials.',
		addToCL: true
	},
	/**
	 *
	 * Grimy salt
	 *
	 */
	{
		items: [Items.getOrThrow('Vial'), Items.getOrThrow('Herbert')],
		cost: new Bank().add('Vial'),
		loot: new Bank().add('Grimy salt'),
		response: () => 'You scrape a knife along Herberts back, collecting some salt.',
		addToCL: true
	},
	{
		items: [Items.getOrThrow('Vial'), Items.getOrThrow('Ishi')],
		cost: new Bank().add('Vial'),
		loot: new Bank().add('Grimy salt'),
		response: () => 'You collect some salt from Ishi.',
		addToCL: true
	},
	/**
	 *
	 * Banana-butter
	 *
	 */
	{
		items: [Items.getOrThrow('Wooden spoon'), Items.getOrThrow('Fresh rat milk')],
		cost: new Bank().add('Wooden spoon').add('Fresh rat milk'),
		loot: new Bank().add('Milk with spoon'),
		response: () => 'You put a spoon in the bucket, someone just needs to mix it now.',
		addToCL: true
	},
	{
		items: [Items.getOrThrow('Milk with spoon'), Items.getOrThrow('Harry')],
		cost: new Bank().add('Milk with spoon'),
		loot: new Bank().add('Hairy banana-butter'),
		response: () =>
			'Harry mixes the butter, accidentally dropping mixing a banana into it... and some hair (someone should peck it out).',
		addToCL: true
	},
	{
		items: [Items.getOrThrow('Hairy banana-butter'), Items.getOrThrow('Peky')],
		cost: new Bank().add('Hairy banana-butter'),
		loot: new Bank().add('Banana-butter'),
		response: () =>
			'Peky picks out all their hairs from the butter, leaving you with a fresh batch of Banana-butter.',
		addToCL: true
	},
	// Phoenix egg (u)
	{
		items: [Items.getOrThrow('Logs'), Items.getOrThrow('Phoenix eggling')],
		cost: new Bank().add('Logs'),
		loot: new Bank().add('Smokey egg'),
		response: () => 'You feed some logs to your Phoenix eggling, and it poops out a hot, smokey egg.',
		addToCL: true
	},
	{
		items: [Items.getOrThrow('Egg'), Items.getOrThrow('Klik')],
		cost: new Bank().add('Egg'),
		loot: new Bank().add('Smokey egg'),
		response: () => 'You hold a egg to Klik, he sets it on fire, and it turns into a smokey egg.',
		addToCL: true
	},
	// Ginger root
	{
		items: [Items.getOrThrow('Christmas cake recipe'), Items.getOrThrow('Doug')],
		cost: new Bank(),
		loot: new Bank().add('Ginger root'),
		response: () => 'You show the recipe to Doug, who goes off digging and returns with a Ginger root.',
		addToCL: true
	},
	{
		items: [Items.getOrThrow('Christmas cake recipe'), Items.getOrThrow('Wilvus')],
		cost: new Bank(),
		loot: new Bank().add('Ginger root'),
		response: () => 'You show the recipe to Wilvus, who goes off and steals it from a mole who had one.',
		addToCL: true
	},
	// Dodgy bread
	{
		items: [Items.getOrThrow('Ashy flour'), Items.getOrThrow('Fresh rat milk')],
		cost: new Bank().add('Ashy flour').add('Fresh rat milk'),
		loot: new Bank().add('Dodgy bread'),
		response: () => 'You make some Dodgy bread.',
		addToCL: true
	},
	// Gingerbread
	{
		items: [Items.getOrThrow('Ginger root'), Items.getOrThrow('Dodgy bread')],
		cost: new Bank().add('Ginger root').add('Dodgy bread'),
		loot: new Bank().add('Gingerbread'),
		response: () => 'You make some Gingerbread.',
		addToCL: true
	},
	{
		items: [Items.getOrThrow('Pumpkin carving knife'), Items.getOrThrow('Heirloom pumpkin')],
		cost: new Bank().add('Heirloom pumpkin'),
		loot: new Bank().add('Jack-o-lantern'),
		response: () => 'You carve your Heirloom pumpkin into a Jack-o-lantern.',
		addToCL: true
	},
	{
		items: [Items.getOrThrow('Ensouled demon head'), Items.getOrThrow('Mumpkin')],
		cost: new Bank().add('Ensouled demon head').add('Mumpkin'),
		loot: new Bank().add('Mumpkin (demonic)'),
		response: () => 'Your mumpkin is now demonic.',
		addToCL: true
	},
	{
		items: [Items.getOrThrow('Pumpkin'), Items.getOrThrow('Mumpkin')],
		cost: new Bank().add('Pumpkin').add('Mumpkin'),
		loot: new Bank().add('Mumpkin (pumpkin)'),
		response: () => 'Your mumpkin is now wearing a Pumpkin on his head.',
		addToCL: true
	},
	{
		items: [Items.getOrThrow('Bones'), Items.getOrThrow('Mumpkin')],
		cost: new Bank().add('Bones').add('Mumpkin'),
		loot: new Bank().add('Mumpkin (dead)'),
		response: () => 'You have turned your mumpkin into a dead mumpkin.',
		addToCL: true
	}
];
usables.push({
	items: [Items.getOrThrow('Ivy seed')],
	run: async user => {
		if (user.bitfield.includes(BitField.HasPlantedIvy)) {
			return 'You already planted Ivy in your PoH.';
		}
		if (user.skillsAsLevels.farming < 80) {
			return 'You need 80 Farming to plant the Ivy seeds in your PoH.';
		}
		await user.removeItemsFromBank(new Bank().add('Ivy seed'));
		await user.update({
			bitfield: {
				push: BitField.HasPlantedIvy
			}
		});
		return 'You planted Ivy seeds in your PoH! You can now chop Ivy.';
	}
});
usables.push({
	items: [Items.getOrThrow('Spooky gear frame unlock')],
	run: async user => {
		const gearFrame = gearImages[1];
		if (user.user.unlocked_gear_templates.includes(gearFrame.id)) {
			return 'You already have this gear frame unlocked.';
		}
		await user.removeItemsFromBank(new Bank().add('Spooky gear frame unlock'));
		await user.update({
			unlocked_gear_templates: {
				push: gearFrame.id
			}
		});
		return 'You unlocked a spooky gear frame! You can switch to it using `/config user gearframe`';
	}
});
usables.push({
	items: [Items.getOrThrow('Mysterious token')],
	run: async () => {
		return 'Nothing mysterious happens.';
	}
});

usables.push({
	items: [Items.getOrThrow('Echo'), Items.getOrThrow('Banana')],
	run: async () => {
		return 'https://media.tenor.com/LqrZCROBYzQAAAAd/eat-banana-bat.gif';
	}
});

usables.push({
	items: [Items.getOrThrow('Mumpkin'), Items.getOrThrow('Grapes')],
	run: async () => {
		return 'https://media1.tenor.com/m/kH25W3XYcPAAAAAd/red-panda-panda.gif';
	}
});
usables.push({
	items: [Items.getOrThrow('Mumpkin'), Items.getOrThrow('Bread')],
	run: async () => {
		return 'https://media1.tenor.com/m/w7_fsFxm2yUAAAAd/red-panda.gif';
	}
});

usables.push({
	items: [Items.getOrThrow('Guthixian cache boost')],
	run: async user => {
		const cost = new Bank().add('Guthixian cache boost');
		if (!user.owns(cost)) {
			return `You don't own ${cost}.`;
		}
		await user.removeItemsFromBank(cost);
		await user.update({
			guthixian_cache_boosts_available: {
				increment: 1
			}
		});
		return `You used a Guthixian cache boost, you now have ${user.user.guthixian_cache_boosts_available} boosts available.`;
	}
});

for (const group of dyedItems) {
	for (const dyedVersion of group.dyedVersions) {
		for (const dye of allDyes.filter(i => i !== dyedVersion.dye)) {
			const resultingItem = group.dyedVersions.find(i => i.dye === dye);
			if (!resultingItem) continue;
			genericUsables.push({
				items: [dyedVersion.item, dye],
				cost: new Bank().add(dyedVersion.item.id).add(dye.id),
				loot: new Bank().add(resultingItem.item.id),
				response: () =>
					`You used a ${dye.name} on your ${dyedVersion.item.name}, and received a ${resultingItem.item.name}.`,
				addToCL: false
			});
		}
	}
}

for (const genericU of genericUsables) {
	usables.push({
		items: genericU.items,
		run: async user => {
			const cost = genericU.cost ? genericU.cost : undefined;
			const loot =
				genericU.loot === null ? undefined : genericU.loot instanceof Bank ? genericU.loot : genericU.loot();
			if (loot || cost)
				await user.transactItems({
					itemsToAdd: loot,
					itemsToRemove: cost,
					collectionLog: genericU.addToCL ?? false
				});
			return genericU.response(loot ?? new Bank());
		}
	});
}
usables.push({
	items: [Items.getOrThrow('Double loot token')],
	run: async (user: MUser) => {
		await user.removeItemsFromBank(new Bank().add('Double loot token'));
		await addToDoubleLootTimer(Time.Minute * randInt(6, 36), `${user} used a Double Loot token!`);
		return 'You used your Double Loot Token!';
	}
});

for (const zygomite of resolveItems(['Herbal zygomite spores', 'Barky zygomite spores', 'Fruity zygomite spores'])) {
	usables.push({
		items: [Items.getOrThrow(zygomite), Items.getOrThrow('Deathly toxic potion')],
		run: async (user: MUser) => {
			const cost = new Bank().add('Deathly toxic potion').add(zygomite);
			const loot = new Bank().add('Toxic zygomite spores');
			await user.transactItems({
				collectionLog: true,
				filterLoot: false,
				itemsToAdd: loot,
				itemsToRemove: cost
			});
			return 'You poured the Deathly toxic potion on the zygomite spores, turning them into Toxic zygomite spores!';
		}
	});
}

for (const [_, val] of objectEntries(mysteriousStepData)) {
	if (!val.clueItem) continue;
	usables.push({
		items: [val.clueItem],
		run: async (user: MUser) => {
			const { step, track, stepData, minionMessage } = user.getMysteriousTrailData();
			if (!step || !track || !stepData) return 'Hmmm..';
			return `You read the ${val.clueItem.name} and it says...

${bold(step.hint)}

${minionMessage}`;
		}
	});
}
usables.push({
	items: [Items.getOrThrow('Mysterious clue (1)')],
	run: async (user: MUser) => {
		const { step, track, stepData, minionMessage } = user.getMysteriousTrailData();
		if (!step || !track || !stepData) return 'Hmmm..';
		return `You read the Mysterious clue (1) and it says...

${bold(`In Lumbridge's dawn, where bovine graze,
Lay one to rest in the morning haze,
In its yield, your path will blaze.`)}

This looks like a treasure trail. ${minionMessage}`;
	}
});

usables.push({
	items: [Items.getOrThrow('Archon relic')],
	run: async (user: MUser) => {
		if (await user.minionIsBusy()) return 'Your minion is busy.';

		const tier = getEligibleTier(user);
		if (tier === null) {
			return 'You need at least level 120 in a combat skill (Attack, Strength, Defence, Ranged, Magic, Hitpoints) to attract an Archon.';
		}

		const { upgrades, maintenance } = readState(user);
		const megabossTier = getTier(upgrades, 'megaboss');
		if (megabossTier < 1 || !isCategoryMaintained(maintenance, 'megaboss', Date.now())) {
			return 'You need an Archon Sanctum (Tier 1+) built on Verdant Island to summon an Archon.';
		}

		await user.removeItemsFromBank(new Bank().add('Archon relic', 1));

		await prisma.archonEvent.create({
			data: {
				user_id: user.id,
				tier,
				expires_at: new Date(Date.now() + Time.Minute * 20),
				has_been_done: false
			}
		});

		const presentation = archonPresentations[tier];
		return {
			content: `You crushed an **Archon relic**! A **${presentation.name}** has emerged from the void and awaits battle.`,
			components: [makeArchonButton(tier)]
		};
	}
});

export const allUsableItems = new Set(usables.map(i => i.items.map(i => i.id)).flat(2));

export async function useCommand(user: MUser, _firstItem: string, _secondItem?: string): CommandResponse {
	const firstItem = Items.getItem(_firstItem);
	const secondItem = _secondItem === undefined ? null : Items.getItem(_secondItem);
	if (!firstItem || (_secondItem !== undefined && !secondItem)) return "That's not a valid item.";
	const items = [firstItem, secondItem].filter(notEmpty);
	assert(items.length === 1 || items.length === 2);
	if (items.some(item => easterUseTrollItemIDs.has(item.id))) {
		return randArrItem(easterUseTrollMessages) ?? easterUseTrollMessages[0];
	}

	const unlockItem = items.find(item => petUnlockItemIds.has(item.id));
	if (unlockItem) {
		const equipped = user.user.minion_equippedPet;
		if (equipped === null) return `Equip a pet that can use ${unlockItem.name}.`;
		const variation = getPetVariation(equipped);
		if (variation && variation.metamorphs.some(form => form.requires === unlockItem.id)) {
			const otherItem = firstItem === unlockItem ? secondItem : firstItem;
			const targetsEquippedPet =
				items.length === 1 || (otherItem && getPetVariation(otherItem.id)?.base === variation.base);
			if (targetsEquippedPet) {
				return (await unlockPetMetamorph(user, equipped, unlockItem.id)).message;
			}
			return `Use ${unlockItem.name} on your equipped ${Items.getOrThrow(equipped).name}.`;
		}
		return `Equip a pet that can use ${unlockItem.name}.`;
	}

	const checkBank = new Bank();
	for (const item of items) checkBank.add(item.id);
	if (!user.bank.has(checkBank)) return `You don't own ${checkBank}.`;
	if (items.some(item => item.id === BSOItem.HOLLY_ASH)) {
		const { getUserChristmas, setUserChristmas } = await import('@/lib/bso/christmas2026.js');
		const eventData = getUserChristmas(user);
		await setUserChristmas(user, { ...eventData, examinedHollyAsh: true });
		const { chatBoxMessage } = await import('@/lib/canvas/chatBoxMessage.js');
		const file = await chatBoxMessage({
			content:
				'The ash of a beloved living Christmas tree named Holly. All that remains is a pile of ash with her distinctive Star tree-topper among them.',
			itemID: BSOItem.HOLLY_ASH
		});
		return { content: '', files: [file] };
	}

	const usable = usables.find(
		i => i.items.length === items.length && i.items.every(t => items.some(item => item.id === t.id))
	);
	if (!usable) return `That's not a usable ${items.length === 1 ? 'item' : 'combination'}.`;
	return usable.run(user);
}

export function getUseItemPartners(user: MUser, item: Item) {
	const equipped = user.user.minion_equippedPet;
	const variation = equipped === null ? undefined : getPetVariation(equipped);

	if (petUnlockItemIds.has(item.id)) {
		return equipped !== null && variation?.metamorphs.some(form => form.requires === item.id)
			? [Items.getOrThrow(equipped)]
			: [];
	}

	if (variation && getPetVariation(item.id)?.base === variation.base) {
		const unlockIds = new Set(variation.metamorphs.map(form => form.requires).filter(notEmpty));
		return [...unlockIds].filter(id => user.bank.has(id)).map(id => Items.getOrThrow(id));
	}

	return genericUsables.flatMap(usable => {
		if (usable.items.length !== 2) return [];
		const [first, second] = usable.items;
		const partner = first.id === item.id ? second : second.id === item.id ? first : undefined;
		return partner && user.bank.has(partner.id) ? [partner] : [];
	});
}
