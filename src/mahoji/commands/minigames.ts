import { cachedAutocomplete } from '@/discord/autocompleteCache.js';
import { choicesOf } from '@/discord/index.js';
import { NMZ_STRATEGY } from '@/lib/constants.js';
import TrekShopItems from '@/lib/data/buyables/trekBuyables.js';
import { ValeTotemsBuyables, ValeTotemsSellables } from '@/lib/data/buyables/valeTotemsBuyables.js';
import { LMSBuyables } from '@/lib/data/CollectionsExport.js';
import { masteringMixologyBuyables, mixologyHerbs } from '@/lib/minions/data/masteringMixology.js';
import { zeroTimeFletchables } from '@/lib/skilling/skills/fletching/fletchables/index.js';
import {
	agilityArenaBuyables,
	agilityArenaBuyCommand,
	agilityArenaCommand,
	agilityArenaXPCommand
} from '@/mahoji/lib/abstracted_commands/agilityArenaCommand.js';
import {
	BarbBuyables,
	barbAssaultBuyCommand,
	barbAssaultGambleCommand,
	barbAssaultLevelCommand,
	barbAssaultStartCommand,
	barbAssaultStatsCommand,
	GambleTiers
} from '@/mahoji/lib/abstracted_commands/barbAssault.js';
import { castleWarsStartCommand, castleWarsStatsCommand } from '@/mahoji/lib/abstracted_commands/castleWarsCommand.js';
import { fishingTrawlerCommand } from '@/mahoji/lib/abstracted_commands/fishingTrawler.js';
import { gauntletCommand } from '@/mahoji/lib/abstracted_commands/gauntletCommand.js';
import {
	giantsFoundryAlloys,
	giantsFoundryBuyables,
	giantsFoundryShopCommand,
	giantsFoundryStartCommand,
	giantsFoundryStatsCommand
} from '@/mahoji/lib/abstracted_commands/giantsFoundryCommand.js';
import { gnomeRestaurantCommand } from '@/mahoji/lib/abstracted_commands/gnomeRestaurantCommand.js';
import { guardiansOfTheRiftStartCommand } from '@/mahoji/lib/abstracted_commands/guardiansOfTheRiftCommand.js';
import { lmsCommand } from '@/mahoji/lib/abstracted_commands/lmsCommand.js';
import {
	mageTrainingArenaBuyables,
	mageTrainingArenaBuyCommand,
	mageTrainingArenaPointsCommand,
	mageTrainingArenaStartCommand
} from '@/mahoji/lib/abstracted_commands/mageTrainingArenaCommand.js';
import {
	contractTiers,
	mahoganyHomesBuildCommand,
	mahoganyHomesBuyables,
	mahoganyHomesBuyCommand,
	mahoganyHomesPointsCommand
} from '@/mahoji/lib/abstracted_commands/mahoganyHomesCommand.js';
import {
	MasteringMixologyBuyCommand,
	MasteringMixologyContractStartCommand,
	MasteringMixologyStatusCommand,
	MixologyPasteCreationCommand
} from '@/mahoji/lib/abstracted_commands/masteringMixologyCommand.js';
import {
	nightmareZoneBuyables,
	nightmareZoneImbueables,
	nightmareZoneImbueCommand,
	nightmareZoneShopCommand,
	nightmareZoneStartCommand,
	nightmareZoneStatsCommand
} from '@/mahoji/lib/abstracted_commands/nightmareZoneCommand.js';
import {
	pestControlBuyables,
	pestControlBuyCommand,
	pestControlStartCommand,
	pestControlStatsCommand,
	pestControlXPCommand
} from '@/mahoji/lib/abstracted_commands/pestControlCommand.js';
import { pyramidPlunderCommand } from '@/mahoji/lib/abstracted_commands/pyramidPlunderCommand.js';
import { roguesDenCommand } from '@/mahoji/lib/abstracted_commands/roguesDenCommand.js';
import { sepulchreCommand } from '@/mahoji/lib/abstracted_commands/sepulchreCommand.js';
import {
	pyreLogRecipes,
	shades,
	shadesLogs,
	shadesOfMortonCreatePyreLogsCommand,
	shadesOfMortonSacredOilCommand,
	shadesOfMortonStartCommand
} from '@/mahoji/lib/abstracted_commands/shadesOfMortonCommand.js';
import {
	soulWarsBuyables,
	soulWarsBuyCommand,
	soulWarsImbueables,
	soulWarsImbueCommand,
	soulWarsStartCommand
} from '@/mahoji/lib/abstracted_commands/soulWarsCommand.js';
import { stealingArtefactsCommand } from '@/mahoji/lib/abstracted_commands/stealingArtefactsCommand.js';
import { tearsOfGuthixCommand } from '@/mahoji/lib/abstracted_commands/tearsOfGuthixCommand.js';
import { trekCommand, trekShop } from '@/mahoji/lib/abstracted_commands/trekCommand.js';
import { troubleBrewingStartCommand } from '@/mahoji/lib/abstracted_commands/troubleBrewingCommand.js';
import {
	ValeTotemsDecorations,
	valeTotemsBuyCommand,
	valeTotemsRummageCommand,
	valeTotemsSellCommand,
	valeTotemsStartCommand
} from '@/mahoji/lib/abstracted_commands/valeTotemsCommand.js';
import {
	VolcanicMineShop,
	volcanicMineCommand,
	volcanicMineShopCommand,
	volcanicMineStatsCommand
} from '@/mahoji/lib/abstracted_commands/volcanicMineCommand.js';
export const minigamesCommand = defineCommand({
	name: 'minigames',
	description: 'Send your minion to do various minigames.',
	options: [
		/**
		 *
		 * Barbarian Assault
		 *
		 */
		{
			type: 'SubcommandGroup',
			name: 'barb_assault',
			description: 'The Barbarian Assault minigame.',
			options: [
				{
					type: 'Subcommand',
					name: 'start',
					description: 'Start a trip.'
				},
				{
					type: 'Subcommand',
					name: 'buy',
					description: 'Purchase items with Honour points.',
					options: [
						{
							type: 'String',
							name: 'name',
							description: 'The item to buy.',
							required: true,
							autocomplete: async ({ value }: StringAutoComplete) => {
								return BarbBuyables.filter(i =>
									!value ? true : i.item.name.toLowerCase().includes(value.toLowerCase())
								).map(i => ({ name: i.item.name, value: i.item.name }));
							}
						},
						{
							type: 'Integer',
							name: 'quantity',
							description: 'Quantity.',
							required: false,
							min_value: 1,
							max_value: 1000
						}
					]
				},
				{
					type: 'Subcommand',
					name: 'level',
					description: 'Level up Honour Level with Honour points.'
				},
				{
					type: 'Subcommand',
					name: 'gamble',
					description: 'Gamble for rewards with Honour points.',
					options: [
						{
							type: 'String',
							name: 'tier',
							description: 'What tier of gamble to do.',
							required: true,
							choices: choicesOf(GambleTiers.map(i => i.name))
						},
						{
							type: 'Integer',
							name: 'quantity',
							description: 'The amount of gambles to do.',
							required: true,
							min_value: 1
						}
					]
				},
				{
					type: 'Subcommand',
					name: 'stats',
					description: 'Show Barbarian Assault stats.'
				}
			]
		},
		/**
		 *
		 * Castle Wars
		 *
		 */
		{
			type: 'SubcommandGroup',
			name: 'castle_wars',
			description: 'The Castle Wars minigame.',
			options: [
				{
					type: 'Subcommand',
					name: 'stats',
					description: 'Show Castle Wars stats.'
				},
				{
					type: 'Subcommand',
					name: 'start',
					description: 'Start a trip.',
					options: [
						{
							type: 'Integer',
							name: 'quantity',
							description: 'The amount of games to do.',
							required: false,
							min_value: 1
						}
					]
				}
			]
		},
		/**
		 *
		 * LMS
		 *
		 */
		{
			name: 'lms',
			description: 'The Last Man Standing minigame.',
			type: 'SubcommandGroup',
			options: [
				{
					type: 'Subcommand',
					name: 'stats',
					description: 'Show Last Man Standing stats.'
				},
				{
					type: 'Subcommand',
					name: 'start',
					description: 'Start a Trip'
				},
				{
					type: 'Subcommand',
					name: 'buy',
					description: 'Buy a reward using points.',
					options: [
						{
							name: 'name',
							description: 'The item to purchase.',
							type: 'String',
							required: true,
							autocomplete: async ({ value }: StringAutoComplete) => {
								return LMSBuyables.filter(i =>
									!value ? true : i.item.name.toLowerCase().includes(value.toLowerCase())
								).map(i => ({ name: i.item.name, value: i.item.name }));
							}
						},
						{
							name: 'quantity',
							description: 'Quantity.',
							type: 'Integer',
							required: false,
							min_value: 1,
							max_value: 1000
						}
					]
				},
				{
					type: 'Subcommand',
					name: 'simulate',
					description: 'Simulate a Last Man Standing game with Discord friends.',
					options: [
						{
							name: 'names',
							description: 'Names. e.g. Magnaboy, Kyra, Alex',
							required: false,
							type: 'String'
						}
					]
				}
			]
		},
		/**
		 *
		 * Pest Control
		 *
		 */ {
			name: 'pest_control',
			description: 'The Pest Control minigame.',
			type: 'SubcommandGroup',
			options: [
				{
					type: 'Subcommand',
					name: 'stats',
					description: 'Show Pest Control stats.'
				},
				{
					type: 'Subcommand',
					name: 'start',
					description: 'Start a trip.'
				},
				{
					type: 'Subcommand',
					name: 'xp',
					description: 'Buy XP with Pest Control commendation points.',
					options: [
						{
							type: 'String',
							name: 'skill',
							required: true,
							description: 'The skill to put XP in.',
							choices: choicesOf([
								'attack',
								'strength',
								'defence',
								'hitpoints',
								'ranged',
								'magic',
								'prayer'
							])
						},
						{
							type: 'Integer',
							name: 'amount',
							description: 'The amount of points you want to spend.',
							min_value: 1,
							max_value: 1000,
							required: true
						}
					]
				},
				{
					type: 'Subcommand',
					name: 'buy',
					description: 'Buy items with Pest Control commendation points.',
					options: [
						{
							type: 'String',
							name: 'name',
							required: true,
							description: 'The item you want to buy.',
							autocomplete: async ({ value }: StringAutoComplete) => {
								return pestControlBuyables
									.filter(i =>
										!value ? true : i.item.name.toLowerCase().includes(value.toLowerCase())
									)
									.map(i => ({ name: i.item.name, value: i.item.name }));
							}
						}
					]
				}
			]
		},
		/**
		 *
		 * Fishing Trawler
		 *
		 */ {
			name: 'fishing_trawler',
			description: 'The Fishing Trawler minigame.',
			type: 'SubcommandGroup',
			options: [
				{
					type: 'Subcommand',
					name: 'start',
					description: 'Start a trip.'
				}
			]
		},
		/**
		 *
		 * Gnome Restaurant
		 *
		 */
		{
			name: 'gnome_restaurant',
			description: 'The Gnome Restaurant minigame.',
			type: 'SubcommandGroup',
			options: [
				{
					type: 'Subcommand',
					name: 'start',
					description: 'Start a trip.'
				}
			]
		},
		/**
		 *
		 * The Temple Trekking
		 *
		 */
		{
			name: 'temple_trek',
			description: 'The Temple Trekking minigame',
			type: 'SubcommandGroup',
			options: [
				{
					type: 'Subcommand',
					name: 'start',
					description: 'Start a trip.',
					options: [
						{
							name: 'difficulty',
							description: 'The difficulty of the trek.',
							type: 'String',
							required: true,
							choices: [
								{
									name: 'Easy',
									value: 'Easy'
								},
								{
									name: 'Medium',
									value: 'Medium'
								},
								{
									name: 'Hard',
									value: 'Hard'
								}
							]
						},
						{
							name: 'quantity',
							description: 'Amount of treks.',
							type: 'Integer',
							required: false,
							min_value: 1,
							max_value: 1000
						}
					]
				},
				{
					type: 'Subcommand',
					name: 'buy',
					description: 'Exchange reward tokens.',
					options: [
						{
							name: 'difficulty',
							description: 'The difficulty of token to use',
							type: 'String',
							required: true,
							choices: [
								{
									name: 'Easy',
									value: 'Easy'
								},
								{
									name: 'Medium',
									value: 'Medium'
								},
								{
									name: 'Hard',
									value: 'Hard'
								}
							]
						},
						{
							name: 'reward',
							description: 'The reward to purchase.',
							type: 'String',
							required: true,
							autocomplete: async ({ value, options }: StringAutoComplete) => {
								const search = value?.toLowerCase() ?? '';
								return TrekShopItems.filter(
									item =>
										item.name.toLowerCase().includes(search) ||
										item.aliases?.some(alias => alias.includes(search))
								).map(item => {
									const range = {
										Easy: item.easyRange,
										Medium: item.medRange,
										Hard: item.hardRange
									};
									const difficulty = options.difficulty;
									const bounds =
										difficulty === 'Easy' || difficulty === 'Medium' || difficulty === 'Hard'
											? range[difficulty]
											: undefined;
									return {
										name: bounds ? `${item.name} (${bounds.join('–')} roll per token)` : item.name,
										value: item.name
									};
								});
							}
						},

						{
							name: 'quantity',
							description: 'Quantity',
							type: 'Integer',
							required: false,
							min_value: 1,
							max_value: 1000
						}
					]
				}
			]
		},
		/**
		 *
		 * Sepulchre
		 *
		 */
		{
			name: 'sepulchre',
			description: 'The Hallowed Sepulchre minigame.',
			type: 'SubcommandGroup',
			options: [
				{
					type: 'Subcommand',
					name: 'start',
					description: 'Start a Sepulchre trip.',
					options: [
						{
							type: 'Integer',
							name: 'fletching',
							description: 'The item you wish to fletch',
							required: false,
							autocomplete: async ({ value }: NumberAutoComplete) => {
								const search = value?.toString() ?? '';
								return zeroTimeFletchables
									.filter(i => i.name.toLowerCase().includes(search.toLowerCase()))
									.map(i => ({
										name: i.name,
										value: i.id
									}));
							}
						}
					]
				}
			]
		},
		/**
		 *
		 * Gauntlet
		 *
		 */
		{
			name: 'gauntlet',
			description: 'The Gauntlet minigame.',
			type: 'SubcommandGroup',
			options: [
				{
					type: 'Subcommand',
					name: 'start',
					description: 'Start a Gauntlet trip.',
					options: [
						{
							type: 'Boolean',
							name: 'corrupted',
							description: 'Corrupted Gauntlet.',
							required: false
						}
					]
				}
			]
		},
		/**
		 *
		 * Mage Training Arena
		 *
		 */
		{
			name: 'mage_training_arena',
			description: 'The Mage Training Arena minigame.',
			type: 'SubcommandGroup',
			options: [
				{
					type: 'Subcommand',
					name: 'start',
					description: 'Start a trip.'
				},
				{
					type: 'Subcommand',
					name: 'points',
					description: 'Mage Training Arena point balance.'
				},
				{
					name: 'buy',
					type: 'Subcommand',
					description: 'Buy items with Mage Training Arena points.',
					options: [
						{
							type: 'String',
							name: 'name',
							required: true,
							description: 'The item to buy.',
							autocomplete: async ({ value }: StringAutoComplete) => {
								return mageTrainingArenaBuyables
									.filter(i =>
										!value ? true : i.item.name.toLowerCase().includes(value.toLowerCase())
									)
									.map(i => ({ name: i.item.name, value: i.item.name }));
							}
						}
					]
				}
			]
		},
		/**
		 *
		 * Mahogany Homes
		 *
		 */
		{
			name: 'mahogany_homes',
			description: 'The Mahogany Homes minigame.',
			type: 'SubcommandGroup',
			options: [
				{
					type: 'Subcommand',
					name: 'start',
					description: 'Start a trip.',
					options: [
						{
							type: 'String',
							name: 'tier',
							required: false,
							description: 'The tier contract you wish to do.',
							autocomplete: async ({ value }: StringAutoComplete) => {
								return contractTiers
									.filter(i => (!value ? true : i.name.toLowerCase().includes(value.toLowerCase())))
									.map(i => ({ name: i.name, value: i.tier.toString() }));
							}
						}
					]
				},
				{
					name: 'buy',
					type: 'Subcommand',
					description: 'Buy items with points.',
					options: [
						{
							type: 'String',
							name: 'name',
							required: true,
							description: 'The item to buy.',
							autocomplete: async ({ value }: StringAutoComplete) => {
								return mahoganyHomesBuyables
									.filter(i =>
										!value ? true : i.item.name.toLowerCase().includes(value.toLowerCase())
									)
									.map(i => ({ name: i.item.name, value: i.item.name }));
							}
						},
						{
							type: 'Integer',
							name: 'quantity',
							description: 'Quantity.',
							required: false,
							min_value: 1,
							max_value: 1000
						}
					]
				},
				{
					name: 'points',
					type: 'Subcommand',
					description: 'Mahogany Homes point balance.'
				}
			]
		},
		/**
		 *
		 * Mastering Mixology
		 *
		 */
		{
			name: 'mastering_mixology',
			description: 'The Mastering Mixology minigame.',
			type: 'SubcommandGroup',
			options: [
				{
					type: 'Subcommand',
					name: 'create',
					description: 'Choose a herb to use for creating mixology paste.',
					options: [
						{
							type: 'String',
							name: 'herb',
							description: 'The herb you want to use for paste.',
							required: true,
							autocomplete: cachedAutocomplete({
								async load({ getUser }) {
									const user = await getUser();
									return mixologyHerbs.map(herb => ({
										name: herb.name,
										quantity: user.bank.amount(herb.name)
									}));
								},
								match(candidates, { value }) {
									return candidates
										.filter(herb => !value || herb.name.toLowerCase().includes(value.toLowerCase()))
										.map(({ name, quantity }) => ({
											name: quantity > 0 ? `${name} (${quantity}x Owned)` : name,
											value: name
										}))
										.slice(0, 25);
								}
							})
						},
						{
							type: 'Integer',
							name: 'quantity',
							description: 'How many herbs to use.',
							required: false,
							min_value: 1
						}
					]
				},
				{
					type: 'Subcommand',
					name: 'start',
					description: 'Start a mixology trip.',
					options: [
						{
							type: 'Integer',
							name: 'contracts',
							description: 'How many contracts to do.',
							required: false,
							min_value: 1
						}
					]
				},
				{
					type: 'Subcommand',
					name: 'buy',
					description: 'Buy items with mixology points.',
					options: [
						{
							type: 'String',
							name: 'name',
							required: true,
							description: 'The item to buy.',
							autocomplete: async ({ value }: StringAutoComplete) => {
								return masteringMixologyBuyables
									.filter(i =>
										!value ? true : i.item.name.toLowerCase().includes(value.toLowerCase())
									)
									.map(i => ({ name: i.item.name, value: i.item.name }));
							}
						},
						{
							type: 'Integer',
							name: 'quantity',
							description: 'Quantity.',
							required: false,
							min_value: 1,
							max_value: 1000
						}
					]
				},
				{
					type: 'Subcommand',
					name: 'status',
					description: 'Show your mixology status.'
				}
			]
		},

		/**
		 *
		 * Tears of Guthix
		 *
		 */
		{
			name: 'tears_of_guthix',
			description: 'The Tears of Guthix minigame.',
			type: 'SubcommandGroup',
			options: [
				{
					type: 'Subcommand',
					name: 'start',
					description: 'Start a trip.'
				}
			]
		},
		/**
		 *
		 * Pyramid Plunder
		 *
		 */
		{
			name: 'pyramid_plunder',
			description: 'The Pyramid Plunder minigame.',
			type: 'SubcommandGroup',
			options: [
				{
					type: 'Subcommand',
					name: 'start',
					description: 'Start a trip.'
				}
			]
		},
		/**
		 *
		 * Rogues Den
		 *
		 */
		{
			name: 'rogues_den',
			description: 'The Rogues Den minigame.',
			type: 'SubcommandGroup',
			options: [
				{
					type: 'Subcommand',
					name: 'start',
					description: 'Start a trip.'
				}
			]
		},
		/**
		 *
		 * Stealing artefacts
		 *
		 */
		{
			name: 'stealing_artefacts',
			description: 'The Stealing artefacts minigame.',
			type: 'SubcommandGroup',
			options: [
				{
					type: 'Subcommand',
					name: 'start',
					description: 'Start a trip.',
					options: [
						{
							type: 'Integer',
							name: 'quantity',
							description: 'Deliveries to complete.',
							required: false,
							min_value: 1
						},
						{
							type: 'Boolean',
							name: 'stamina',
							description: 'Use stamina for a 30% boost.',
							required: false
						},
						{
							type: 'Boolean',
							name: 'teleport',
							description: 'Enable teleport efficiency checks.',
							required: false
						},
						{
							type: 'String',
							name: 'glassblow_product',
							description: 'Glassblow while stealing artefacts.',
							required: false,
							choices: choicesOf([
								'none',
								'beer_glass',
								'empty_candle_lantern',
								'empty_oil_lamp',
								'vial',
								'empty_fishbowl',
								'unpowered_orb',
								'lantern_lens',
								'empty_light_orb'
							])
						}
					]
				}
			]
		},
		/**
		 *
		 * Soul Wars
		 *
		 */
		{
			name: 'soul_wars',
			description: 'The Soul Wars minigame.',
			type: 'SubcommandGroup',
			options: [
				{
					type: 'Subcommand',
					name: 'start',
					description: 'Start a trip.'
				},
				{
					type: 'Subcommand',
					name: 'tokens',
					description: 'Zeal token balance.'
				},
				{
					name: 'buy',
					type: 'Subcommand',
					description: 'Buy using Zeal Tokens.',
					options: [
						{
							type: 'String',
							name: 'name',
							required: true,
							description: 'The item to buy.',
							autocomplete: async ({ value }: StringAutoComplete) => {
								return soulWarsBuyables
									.filter(i =>
										!value ? true : i.item.name.toLowerCase().includes(value.toLowerCase())
									)
									.map(i => ({ name: i.item.name, value: i.item.name }));
							}
						},
						{
							type: 'Integer',
							name: 'quantity',
							description: 'Quantity.',
							required: false,
							min_value: 1
						}
					]
				},
				{
					name: 'imbue',
					type: 'Subcommand',
					description: 'Imbue using Zeal Tokens.',
					options: [
						{
							type: 'String',
							name: 'name',
							required: true,
							description: 'The item to imbue.',
							autocomplete: async ({ value }: StringAutoComplete) => {
								return soulWarsImbueables
									.filter(i =>
										!value ? true : i.input.name.toLowerCase().includes(value.toLowerCase())
									)
									.map(i => ({ name: i.input.name, value: i.input.name }));
							}
						}
					]
				}
			]
		},
		{
			type: 'SubcommandGroup',
			name: 'volcanic_mine',
			description: 'The Volcanic Mine minigame.',
			options: [
				{
					type: 'Subcommand',
					name: 'start',
					description: 'Start a trip.',
					options: [
						{
							type: 'Integer',
							name: 'quantity',
							description: 'The amount of games to do.',
							required: false,
							min_value: 1
						}
					]
				},
				{
					type: 'Subcommand',
					name: 'buy',
					description: 'Purchase using reward points.',
					options: [
						{
							type: 'String',
							name: 'item',
							description: 'The item to buy.',
							required: true,
							autocomplete: async ({ value }: StringAutoComplete) => {
								return VolcanicMineShop.filter(i =>
									!value ? true : i.name.toLowerCase().includes(value.toLowerCase())
								).map(i => ({ name: `${i.name}`, value: i.name }));
							}
						},
						{
							type: 'Integer',
							name: 'quantity',
							description: 'Quantity.',
							required: false,
							min_value: 1
						}
					]
				},
				{
					type: 'Subcommand',
					name: 'stats',
					description: 'Show Volcanic Mine stats.'
				}
			]
		},
		{
			type: 'SubcommandGroup',
			name: 'agility_arena',
			description: 'The Brimhaven Agility Arena minigame.',
			options: [
				{
					type: 'Subcommand',
					name: 'start',
					description: 'Start a trip.',
					options: [
						{
							type: 'Integer',
							name: 'quantity',
							description: 'How many minutes to spend in the Brimhaven Agility Arena.',
							required: false,
							min_value: 1
						}
					]
				},
				{
					type: 'Subcommand',
					name: 'buy',
					description: 'Purchase a reward.',
					options: [
						{
							type: 'String',
							name: 'item',
							description: 'The item to buy.',
							required: true,
							choices: choicesOf(agilityArenaBuyables.map(i => i.name))
						},
						{
							type: 'Integer',
							name: 'quantity',
							description: 'Quantity.',
							required: false,
							min_value: 1
						}
					]
				},
				{
					type: 'Subcommand',
					name: 'xp',
					description: 'Purchase XP using tickets.',
					options: [
						{
							type: 'Integer',
							name: 'quantity',
							description: 'Quantity.',
							required: true,
							choices: choicesOf([1, 10, 25, 100, 1000])
						}
					]
				}
			]
		},
		{
			type: 'SubcommandGroup',
			name: 'trouble_brewing',
			description: 'The Trouble Brewing minigame.',
			options: [
				{
					type: 'Subcommand',
					name: 'start',
					description: 'Start a trip.'
				}
			]
		},
		{
			type: 'SubcommandGroup',
			name: 'giants_foundry',
			description: "The Giants' Foundry minigame.",
			options: [
				{
					type: 'Subcommand',
					name: 'start',
					description: 'Start a trip.',
					options: [
						{
							type: 'String',
							name: 'name',
							description: 'The alloy/metal to use.',
							required: true,
							autocomplete: async ({ value }: StringAutoComplete) => {
								return giantsFoundryAlloys
									.filter(i => (!value ? true : i.name.toLowerCase().includes(value.toLowerCase())))
									.map(i => ({ name: i.name, value: i.name }));
							}
						},
						{
							type: 'Integer',
							name: 'quantity',
							description: 'The amount of weapons to make.',
							required: false,
							min_value: 1
						}
					]
				},
				{
					name: 'buy',
					type: 'Subcommand',
					description: 'Buy items with Foundry Reputation.',
					options: [
						{
							type: 'String',
							name: 'item',
							description: 'The item to buy.',
							required: false,
							autocomplete: async ({ value }: StringAutoComplete) => {
								return giantsFoundryBuyables
									.filter(i => (!value ? true : i.name.toLowerCase().includes(value.toLowerCase())))
									.map(i => ({ name: `${i.name}`, value: i.name }));
							}
						},
						{
							type: 'Integer',
							name: 'quantity',
							description: 'Quantity.',
							required: false,
							min_value: 1
						}
					]
				},
				{
					name: 'stats',
					type: 'Subcommand',
					description: "Giants' Foundry stats"
				}
			]
		},
		{
			type: 'SubcommandGroup',
			name: 'gotr',
			description: 'The Guardians of the Rift minigame.',
			options: [
				{
					type: 'Subcommand',
					name: 'start',
					description: 'Start a trip.',
					options: [
						{
							name: 'combination_runes',
							description: 'Craft combination runes for extra points.',
							type: 'Boolean',
							required: false
						}
					]
				}
			]
		},
		{
			type: 'SubcommandGroup',
			name: 'nmz',
			description: 'The Nightmare Zone minigame.',
			options: [
				{
					type: 'Subcommand',
					name: 'start',
					description: 'Start a trip.',
					options: [
						{
							type: 'String',
							name: 'strategy',
							description: 'The strategy to use.',
							required: true,
							choices: choicesOf(NMZ_STRATEGY)
						}
					]
				},
				{
					name: 'buy',
					type: 'Subcommand',
					description: 'Buy items with Nightmare Zone points.',
					options: [
						{
							type: 'String',
							name: 'item',
							description: 'The item to buy.',
							required: false,
							autocomplete: async ({ value }: StringAutoComplete) => {
								return nightmareZoneBuyables
									.filter(i => (!value ? true : i.name.toLowerCase().includes(value.toLowerCase())))
									.map(i => ({ name: `${i.name}`, value: i.name }));
							}
						},
						{
							type: 'Integer',
							name: 'quantity',
							description: 'Quantity.',
							required: false,
							min_value: 1
						}
					]
				},
				{
					name: 'stats',
					type: 'Subcommand',
					description: 'Nightmare Zone stats'
				},
				{
					name: 'imbue',
					type: 'Subcommand',
					description: 'Imbue using Nightmare Zone points.',
					options: [
						{
							type: 'String',
							name: 'name',
							required: true,
							description: 'The item to imbue.',
							autocomplete: async ({ value }: StringAutoComplete) => {
								return nightmareZoneImbueables
									.filter(i =>
										!value ? true : i.input.name.toLowerCase().includes(value.toLowerCase())
									)
									.map(i => ({ name: i.input.name, value: i.input.name }));
							}
						}
					]
				}
			]
		},
		{
			type: 'SubcommandGroup',
			name: 'shades_of_morton',
			description: "The Shades of Mort'ton minigame.",
			options: [
				{
					type: 'Subcommand',
					name: 'start',
					description: 'Start a cremation trip.',
					options: [
						{
							type: 'String',
							name: 'shade',
							description: 'The shade you want to use.',
							required: true,
							choices: choicesOf(shades.map(i => i.shadeName))
						},
						{
							name: 'logs',
							description: 'The pyre logs you want to use.',
							type: 'String',
							required: true,
							autocomplete: async ({ value, options }: StringAutoComplete) => {
								const shade = shades.find(candidate => candidate.shadeName === options.shade);
								const search = value?.toLowerCase() ?? '';
								return shadesLogs
									.filter(
										log =>
											(!shade || Boolean(log.prayerXP[shade.shadeName])) &&
											log.oiledLog.name.toLowerCase().includes(search)
									)
									.map(log => ({ name: log.oiledLog.name, value: log.oiledLog.name }));
							}
						}
					]
				},
				{
					type: 'Subcommand',
					name: 'sacred_oil',
					description: "Sanctify Olive oil(4) into Sacred oil(4) at the Mort'ton temple (400/hr)."
				},
				{
					type: 'Subcommand',
					name: 'create_pyre_logs',
					description: 'Apply Sacred oil(4) to logs to make pyre logs (1400/hr, 20 FM xp each).',
					options: [
						{
							type: 'String',
							name: 'logs',
							description: 'The logs you want to apply sacred oil to.',
							required: true,
							choices: pyreLogRecipes.map(r => ({ name: r.log.name, value: r.log.name }))
						},
						{
							type: 'Integer',
							name: 'quantity',
							description: 'How many logs to oil.',
							required: false,
							min_value: 1
						}
					]
				}
			]
		},
		/**
		 *
		 * Vale Totems
		 *
		 */
		{
			type: 'SubcommandGroup',
			name: 'vale_totems',
			description: 'Vale Totems fletching minigame.',
			options: [
				{
					type: 'Subcommand',
					name: 'start',
					description: 'Start a trip.',
					options: [
						{
							type: 'String',
							name: 'item_to_fletch',
							description: 'Item to fletch during minigame.',
							required: true,
							autocomplete: async ({ value }: StringAutoComplete) => {
								return ValeTotemsDecorations.filter(i =>
									!value ? true : i.item.name.toLowerCase().includes(value.toLowerCase())
								).map(i => ({ name: i.item.name, value: i.item.name }));
							}
						},
						{
							type: 'Boolean',
							name: 'stamina_pot',
							description: 'Whether to use Stamina Potion for trip.',
							required: false
						}
					]
				},
				{
					type: 'Subcommand',
					name: 'buy',
					description: 'Buy Vale Totem minigame reward.',
					options: [
						{
							type: 'String',
							name: 'item',
							description: 'Item to buy using research points.',
							required: false,
							choices: choicesOf(ValeTotemsBuyables.map(i => i.name))
						},
						{
							type: 'Integer',
							name: 'quantity',
							description: 'Quantity.',
							required: false,
							min_value: 1
						}
					]
				},
				{
					type: 'Subcommand',
					name: 'sell',
					description: 'Sell Vale Totem minigame reward.',
					options: [
						{
							type: 'String',
							name: 'item',
							description: 'The item to sell for Vale Research points.',
							required: true,
							choices: choicesOf(ValeTotemsSellables.map(i => i.name))
						},
						{
							type: 'Integer',
							name: 'quantity',
							description: 'Quantity.',
							required: false,
							min_value: 1
						}
					]
				},
				{
					type: 'Subcommand',
					name: 'rummage',
					description: 'Rummage Vale offerings.',
					options: [
						{
							type: 'Integer',
							name: 'quantity',
							description: 'Quantity.',
							required: false,
							min_value: 1
						},
						{
							type: 'Boolean',
							name: 'all',
							description: 'Rummage all offerings.',
							required: false
						}
					]
				}
			]
		}
	],
	run: async ({ interaction, options, user, channelId, rng }) => {
		/**
		 *
		 * Barbarian Assault
		 *
		 */
		if (options.barb_assault?.start) {
			return barbAssaultStartCommand(interaction);
		}
		if (options.barb_assault?.buy) {
			return barbAssaultBuyCommand(
				interaction,
				user,
				options.barb_assault.buy.name,
				options.barb_assault.buy.quantity
			);
		}
		if (options.barb_assault?.level) {
			return barbAssaultLevelCommand(user);
		}
		if (options.barb_assault?.gamble) {
			return barbAssaultGambleCommand(
				interaction,
				user,
				options.barb_assault.gamble.tier,
				options.barb_assault.gamble.quantity
			);
		}
		if (options.barb_assault?.stats) {
			return barbAssaultStatsCommand(user);
		}

		/**
		 *
		 * Castle Wars
		 *
		 */
		if (options.castle_wars?.stats) {
			return castleWarsStatsCommand(user);
		}
		if (options.castle_wars?.start) {
			return castleWarsStartCommand(user, channelId, options.castle_wars.start.quantity);
		}

		/**
		 *
		 * LMS
		 *
		 */
		if (options.lms) return lmsCommand(options.lms, user, channelId, interaction, rng);

		/**
		 *
		 * Pest Control
		 *
		 */
		if (options.pest_control?.stats) return pestControlStatsCommand(user);
		if (options.pest_control?.xp) {
			return pestControlXPCommand(
				interaction,
				user,
				options.pest_control.xp.skill,
				options.pest_control.xp.amount
			);
		}
		if (options.pest_control?.start) {
			return pestControlStartCommand(user, channelId);
		}
		if (options.pest_control?.buy) {
			return pestControlBuyCommand(user, options.pest_control.buy.name);
		}

		/**
		 *
		 * Fishing Trawler
		 *
		 */
		if (options.fishing_trawler?.start) return fishingTrawlerCommand(user, channelId);

		/**
		 *
		 * Gnome Restaurant
		 *
		 */
		if (options.gnome_restaurant?.start) return gnomeRestaurantCommand(rng, user, channelId);

		/**
		 *
		 * The Temple Trekking
		 *
		 */
		if (options.temple_trek) {
			if (options.temple_trek.buy) {
				const { reward, difficulty, quantity } = options.temple_trek.buy!;
				return trekShop(rng, user, reward, difficulty, quantity, interaction);
			}
			if (options.temple_trek.start) {
				const { difficulty, quantity } = options.temple_trek.start!;
				return trekCommand(user, channelId, difficulty, quantity);
			}
		}

		/**
		 *
		 * Sepulchre
		 *
		 */
		if (options.sepulchre?.start) {
			const fletchingItem = options.sepulchre.start.fletching;
			return sepulchreCommand(user, channelId, fletchingItem);
		}

		/**
		 *
		 * Gauntlet
		 *
		 */
		if (options.gauntlet?.start) {
			return gauntletCommand(rng, user, channelId, options.gauntlet.start.corrupted ? 'corrupted' : 'normal');
		}
		/**
		 *
		 * Mage Training Arena
		 *
		 */
		if (options.mage_training_arena) {
			if (options.mage_training_arena.buy) {
				return mageTrainingArenaBuyCommand(user, options.mage_training_arena.buy.name);
			}
			if (options.mage_training_arena.start) {
				return mageTrainingArenaStartCommand(user, channelId);
			}
			if (options.mage_training_arena.points) {
				return mageTrainingArenaPointsCommand(user);
			}
		}

		/**
		 *
		 * Mahogany Homes
		 *
		 */
		if (options.mahogany_homes) {
			if (options.mahogany_homes.buy) {
				return mahoganyHomesBuyCommand(
					user,
					options.mahogany_homes.buy.name,
					options.mahogany_homes.buy.quantity
				);
			}
			if (options.mahogany_homes.start) {
				return mahoganyHomesBuildCommand(rng, user, channelId, options.mahogany_homes.start.tier);
			}
			if (options.mahogany_homes.points) {
				return mahoganyHomesPointsCommand(user);
			}
		}
		/**
		 *
		 * Mastering Mixology
		 *
		 */
		if (options.mastering_mixology?.create) {
			return MixologyPasteCreationCommand(
				user,
				channelId,
				options.mastering_mixology.create.herb,
				options.mastering_mixology.create.quantity
			);
		}

		if (options.mastering_mixology?.buy) {
			return MasteringMixologyBuyCommand(
				user,
				options.mastering_mixology.buy.name,
				options.mastering_mixology.buy.quantity
			);
		}

		if (options.mastering_mixology?.start) {
			return MasteringMixologyContractStartCommand(user, channelId, options.mastering_mixology.start.contracts);
		}

		if (options.mastering_mixology?.status) {
			return MasteringMixologyStatusCommand(user);
		}

		/**
		 *
		 * Tears of Guthix
		 *
		 */
		if (options.tears_of_guthix) {
			return tearsOfGuthixCommand(user, channelId);
		}

		/**
		 *
		 * Pyramid Plunder
		 *
		 */
		if (options.pyramid_plunder) {
			return pyramidPlunderCommand(user, channelId);
		}

		/**
		 *
		 * Rogues Den
		 *
		 */
		if (options.rogues_den) {
			return roguesDenCommand(user, channelId);
		}

		/**
		 *
		 * Stealing artefacts
		 *
		 */
		if (options.stealing_artefacts?.start) {
			return stealingArtefactsCommand(user, channelId, options.stealing_artefacts.start);
		}

		/**
		 *
		 * Soul Wars
		 *
		 */
		if (options.soul_wars) {
			if (options.soul_wars.start) {
				return soulWarsStartCommand(rng, user, channelId);
			}
			if (options.soul_wars.imbue) {
				return soulWarsImbueCommand(user, options.soul_wars.imbue.name);
			}
			if (options.soul_wars.buy) {
				return soulWarsBuyCommand(user, options.soul_wars.buy.name, options.soul_wars.buy.quantity);
			}
			if (options.soul_wars.tokens) {
				return `You have ${user.user.zeal_tokens} Zeal Tokens.`;
			}
		}

		/**
		 *
		 * Volcanic Mine
		 *
		 */
		if (options.volcanic_mine?.start) {
			return volcanicMineCommand(user, channelId, options.volcanic_mine.start.quantity);
		}
		if (options.volcanic_mine?.buy) {
			return volcanicMineShopCommand(
				interaction,
				user,
				options.volcanic_mine.buy.item,
				options.volcanic_mine.buy.quantity
			);
		}
		if (options.volcanic_mine?.stats) {
			return volcanicMineStatsCommand(user);
		}

		/**
		 *
		 * Agility Arena
		 *
		 */
		if (options.agility_arena?.start) {
			return agilityArenaCommand(user, channelId, options.agility_arena.start.quantity);
		}
		if (options.agility_arena?.buy) {
			return agilityArenaBuyCommand(user, options.agility_arena.buy.item, options.agility_arena.buy.quantity);
		}
		if (options.agility_arena?.xp) {
			return agilityArenaXPCommand(user, options.agility_arena.xp.quantity);
		}

		/**
		 *
		 * Trouble Brewing
		 *
		 */
		if (options.trouble_brewing) {
			return troubleBrewingStartCommand(user, channelId);
		}

		/**
		 *
		 * Giants' Foundry
		 *
		 */
		if (options.giants_foundry?.start) {
			return giantsFoundryStartCommand(
				user,
				options.giants_foundry.start.name,
				options.giants_foundry.start.quantity,
				channelId
			);
		}
		if (options.giants_foundry?.buy) {
			return giantsFoundryShopCommand(
				interaction,
				user,
				options.giants_foundry.buy.item,
				options.giants_foundry.buy.quantity
			);
		}
		if (options.giants_foundry?.stats) return giantsFoundryStatsCommand(user);

		/**
		 *
		 * Guardians Of The Rift
		 *
		 */
		if (options.gotr) {
			return guardiansOfTheRiftStartCommand(rng, user, channelId, options.gotr.start?.combination_runes);
		}

		/**
		 *
		 * Nightmare Zone
		 *
		 */
		if (options.nmz?.start) {
			return nightmareZoneStartCommand(user, options.nmz.start.strategy, channelId);
		}
		if (options.nmz?.buy) {
			return nightmareZoneShopCommand(interaction, user, options.nmz.buy.item, options.nmz.buy.quantity);
		}
		if (options.nmz?.stats) return nightmareZoneStatsCommand(user);
		if (options.nmz?.imbue) {
			return nightmareZoneImbueCommand(user, options.nmz.imbue.name);
		}

		/**
		 *
		 * Shades of Morton
		 *
		 */
		if (options.shades_of_morton?.start) {
			return shadesOfMortonStartCommand(
				user,
				channelId,
				options.shades_of_morton.start.logs,
				options.shades_of_morton.start.shade
			);
		}
		if (options.shades_of_morton && 'sacred_oil' in options.shades_of_morton) {
			return shadesOfMortonSacredOilCommand(user, channelId);
		}
		if (options.shades_of_morton?.create_pyre_logs) {
			return shadesOfMortonCreatePyreLogsCommand(
				user,
				channelId,
				options.shades_of_morton.create_pyre_logs.logs,
				options.shades_of_morton.create_pyre_logs.quantity
			);
		}

		/**
		 *
		 * Vale Totems
		 *
		 */
		if (options.vale_totems?.start) {
			return valeTotemsStartCommand(
				user,
				channelId,
				options.vale_totems?.start.item_to_fletch,
				options.vale_totems?.start.stamina_pot
			);
		}
		if (options.vale_totems?.buy) {
			return valeTotemsBuyCommand(
				interaction,
				user,
				options.vale_totems.buy.item,
				options.vale_totems.buy.quantity
			);
		}
		if (options.vale_totems?.sell) {
			return valeTotemsSellCommand(
				interaction,
				user,
				options.vale_totems.sell.item,
				options.vale_totems.sell.quantity
			);
		}
		if (options.vale_totems?.rummage) {
			return valeTotemsRummageCommand(
				interaction,
				user,
				options.vale_totems.rummage.quantity,
				options.vale_totems.rummage.all
			);
		}

		return 'Invalid command.';
	}
});
