import { cachedAutocomplete } from '@/discord/autocompleteCache.js';
import { ownedItemOption } from '@/discord/index.js';
import { canvasToBuffer, loadImage } from '@/lib/canvas/canvasUtil.js';
import { Planks } from '@/lib/minions/data/planks.js';
import Potions from '@/lib/minions/data/potions.js';
import { quests } from '@/lib/minions/data/quests.js';
import Agility from '@/lib/skilling/skills/agility.js';
import birdhouses from '@/lib/skilling/skills/hunter/birdHouseTrapping.js';
import { Castables } from '@/lib/skilling/skills/magic/castables.js';
import { Enchantables } from '@/lib/skilling/skills/magic/enchantables.js';
import Prayer from '@/lib/skilling/skills/prayer.js';
import { aerialFishingCommand } from '@/mahoji/lib/abstracted_commands/aerialFishingCommand.js';
import { alchCommand } from '@/mahoji/lib/abstracted_commands/alchCommand.js';
import { birdhouseCheckCommand, birdhouseHarvestCommand } from '@/mahoji/lib/abstracted_commands/birdhousesCommand.js';
import { buryCommand } from '@/mahoji/lib/abstracted_commands/buryCommand.js';
import { butlerCommand } from '@/mahoji/lib/abstracted_commands/butlerCommand.js';
import { camdozaalCommand } from '@/mahoji/lib/abstracted_commands/camdozaalCommand.js';
import { castCommand } from '@/mahoji/lib/abstracted_commands/castCommand.js';
import { chargeGloriesCommand } from '@/mahoji/lib/abstracted_commands/chargeGloriesCommand.js';
import { chargeWealthCommand } from '@/mahoji/lib/abstracted_commands/chargeWealthCommand.js';
import { chompyHuntClaimCommand, chompyHuntCommand } from '@/mahoji/lib/abstracted_commands/chompyHuntCommand.js';
import { collectCommand } from '@/mahoji/lib/abstracted_commands/collectCommand.js';
import { decantCommand } from '@/mahoji/lib/abstracted_commands/decantCommand.js';
import { driftNetCommand } from '@/mahoji/lib/abstracted_commands/driftNetCommand.js';
import { enchantCommand } from '@/mahoji/lib/abstracted_commands/enchantCommand.js';
import { fightCavesCommand } from '@/mahoji/lib/abstracted_commands/fightCavesCommand.js';
import { infernoStartCommand, infernoStatsCommand } from '@/mahoji/lib/abstracted_commands/infernoCommand.js';
import { myNotesCommand } from '@/mahoji/lib/abstracted_commands/myNotesCommand.js';
import { otherActivities, otherActivitiesCommand } from '@/mahoji/lib/abstracted_commands/otherActivitiesCommand.js';
import puroOptions, { puroPuroStartCommand } from '@/mahoji/lib/abstracted_commands/puroPuroCommand.js';
import { questCommand } from '@/mahoji/lib/abstracted_commands/questCommand.js';
import { sawmillCommand } from '@/mahoji/lib/abstracted_commands/sawmillCommand.js';
import { scatterCommand } from '@/mahoji/lib/abstracted_commands/scatterCommand.js';
import { unchargeGloriesCommand } from '@/mahoji/lib/abstracted_commands/unchargeGloriesCommand.js';
import { underwaterAgilityThievingCommand } from '@/mahoji/lib/abstracted_commands/underwaterCommand.js';
import { warriorsGuildCommand } from '@/mahoji/lib/abstracted_commands/warriorsGuildCommand.js';
import { collectables } from '@/mahoji/lib/collectables.js';
import { ancientMycologyCommand } from '../lib/abstracted_commands/ancientMycologyCommand.js';
import { archaicMiningCommand } from '../lib/abstracted_commands/archaicMiningCommand.js';
import { gemscaleBreakdownCommand } from '../lib/abstracted_commands/gemscaleBreakdownCommand.js';
import { gemstoneFishingCommand } from '../lib/abstracted_commands/gemstoneFishingCommand.js';

export const activitiesCommand = defineCommand({
	name: 'activities',
	description: 'Miscellaneous activities you can do.',
	options: [
		{
			type: 'Subcommand',
			name: 'plank_make',
			description: 'Turn logs into planks.',
			options: [
				{
					type: 'String',
					name: 'action',
					description: 'The method you wish to make planks.',
					required: true,
					choices: [
						{ name: 'Demon Butler', value: 'butler' },
						{ name: 'Sawmill', value: 'sawmill' }
					]
				},
				{
					type: 'String',
					name: 'type',
					description: 'The type of planks to make.',
					required: true,
					choices: Planks.map(i => ({ name: i.name, value: i.name }))
				},
				{
					type: 'Integer',
					name: 'quantity',
					description: 'The quantity of planks to make.',
					required: false,
					min_value: 1
				},
				{
					type: 'Integer',
					name: 'speed',
					description: 'The speed at which you want to make planks.',
					required: false,
					min_value: 1,
					max_value: 5
				}
			]
		},
		{
			type: 'Subcommand',
			name: 'chompy_hunt',
			description: 'Send your minion to hunt Chompys.',
			options: [
				{
					type: 'String',
					name: 'action',
					description: 'Start a Chompy hunting trip, or claim hats.',
					choices: ['start', 'claim'].map(i => ({ name: i, value: i })),
					required: true
				}
			]
		},
		{
			type: 'Subcommand',
			name: 'my_notes',
			description: 'Send your minion to rummage skeletons for Ancient pages.'
		},
		{
			type: 'Subcommand',
			name: 'beach_combing',
			description: 'Send your minion to spend some time on the shoreline.',
			options: [
				{
					type: 'String',
					name: 'focus',
					description: 'What your minion should focus on while at the beach.',
					required: true,
					choices: ['Surfing', 'BeachCombing', 'BuildSandcastles', 'PickupTrash'].map(i => ({
						name: i,
						value: i
					}))
				},
				{
					type: 'Integer',
					name: 'minutes',
					description: 'The number of minutes to stay out.',
					required: false,
					min_value: 10
				}
			]
		},
		{
			type: 'Subcommand',
			name: 'warriors_guild',
			description: 'Send your minion to the Warriors Guild.',
			options: [
				{
					type: 'String',
					name: 'action',
					description: 'Get tokens, or kill Cyclops.',
					choices: ['tokens', 'cyclops'].map(i => ({ name: i, value: i })),
					required: true
				},
				{
					type: 'Integer',
					name: 'quantity',
					description: 'The quantity (optional).',
					required: false,
					min_value: 1
				}
			]
		},
		{
			type: 'Subcommand',
			name: 'camdozaal',
			description: 'Camdozaal activities',
			options: [
				{
					type: 'String',
					name: 'action',
					description: 'Mining, smithing, or fishing inside the Ruins of Camdozaal',
					choices: ['mining', 'smithing', 'fishing'].map(i => ({ name: i, value: i })),
					required: true
				},
				{
					type: 'Integer',
					name: 'quantity',
					description: 'The quantity to do (optional).',
					required: false,
					min_value: 1
				}
			]
		},
		{
			type: 'Subcommand',
			name: 'gemstone_fishing',
			description: 'Fish for gemstone fish, or break down gemscales into gemstones',
			options: [
				{
					type: 'String',
					name: 'action',
					description: 'The action to perform.',
					required: false,
					choices: [
						{ name: 'Fish', value: 'fish' },
						{ name: 'Breakdown', value: 'breakdown' }
					]
				},
				{
					type: 'String',
					name: 'fish_type',
					description: 'The type of gemscale to break down (optional, defaults to all).',
					required: false,
					choices: [
						{ name: 'All Gemscales (Breakdown Everything)', value: 'all' },
						{ name: 'Juvenile gemscale (Tier 1)', value: 'Juvenile gemscale' },
						{ name: 'Adolescent gemscale (Tier 2)', value: 'Adolescent gemscale' },
						{ name: 'Mature gemscale (Tier 3)', value: 'Mature gemscale' },
						{ name: 'Ancient gemscale (Tier 4)', value: 'Ancient gemscale' },
						{ name: 'Elder gemscale (Tier 5)', value: 'Elder gemscale' }
					]
				},
				{
					type: 'Integer',
					name: 'quantity',
					description: 'The quantity of fish to catch or break down (optional).',
					required: false,
					min_value: 1
				}
			]
		},
		{
			type: 'Subcommand',
			name: 'ancient_mycology',
			description: 'Harvest Ancient Myconid growth',
			options: [
				{
					type: 'String',
					name: 'growth',
					description: 'The specific growth/wood tier to target (optional, defaults to highest available).',
					required: false,
					choices: [
						{ name: 'Verdant logs (Level 95)', value: 'Verdant logs' },
						{ name: 'Ancient cap (Level 100)', value: 'Ancient cap' },
						{ name: 'Colossal stem (Level 105)', value: 'Colossal stem' },
						{ name: 'Living bark (Level 110)', value: 'Living bark' },
						{ name: 'Ancient verdant logs (Level 115)', value: 'Ancient verdant logs' }
					]
				},
				{
					type: 'Integer',
					name: 'quantity',
					description: 'The number of growths to harvest (optional).',
					required: false,
					min_value: 1
				}
			]
		},
		{
			type: 'Subcommand',
			name: 'archaic_mining',
			description: 'Mine archaic ores',
			options: [
				{
					type: 'String',
					name: 'type',
					description: 'The type of ore to mine',
					required: true,
					choices: [
						{
							name: 'Dragonbone',
							value: 'dragonbone'
						},
						{
							name: 'Crystalline',
							value: 'crystalline'
						}
					]
				},
				{
					type: 'Integer',
					name: 'quantity',
					description: 'The number of ores to mine (optional).',
					required: false,
					min_value: 1
				}
			]
		},
		{
			type: 'Subcommand',
			name: 'collect',
			description: 'Sends your minion to collect items.',
			options: [
				{
					type: 'String',
					name: 'item',
					description: 'The item to collect.',
					autocomplete: async ({ value }: StringAutoComplete) => {
						return collectables
							.filter(p => (!value ? true : p.item.name.toLowerCase().includes(value.toLowerCase())))
							.map(p => ({ name: p.item.name, value: p.item.name }));
					},
					required: true
				},
				{
					type: 'Integer',
					name: 'quantity',
					description: 'The quantity of collecting trips.',
					required: false,
					min_value: 1
				},
				{
					type: 'Boolean',
					name: 'no_stams',
					description: "Don't use stamina potions when collecting.",
					required: false
				}
			]
		},
		{
			type: 'Subcommand',
			name: 'quest',
			description: 'Send your minion to do quests.',
			options: [
				{
					type: 'String',
					name: 'name',
					description: 'The name of the quest (optional).',
					autocomplete: cachedAutocomplete({
						async load({ getUser }) {
							const user = await getUser();
							return quests.map(quest => ({
								name: quest.name,
								completed: user.user.finished_quest_ids.includes(quest.id)
							}));
						},
						match(candidates, { value }) {
							const search = value.toLowerCase();
							const matching = candidates.filter(
								quest => !search || quest.name.toLowerCase().includes(search)
							);
							const unfinished = matching.filter(quest => !quest.completed);
							return unfinished.length
								? unfinished.map(quest => ({ name: quest.name, value: quest.name }))
								: matching.map(quest => ({ name: `${quest.name} (completed)`, value: quest.name }));
						}
					}),
					required: false
				}
			]
		},
		{
			type: 'Subcommand',
			name: 'decant',
			description: 'Decant potions into different dosages.',
			options: [
				{
					type: 'String',
					name: 'potion_name',
					description: 'The name of the potion.',
					autocomplete: async ({ value }: StringAutoComplete) => {
						return Potions.filter(p =>
							!value ? true : p.name.toLowerCase().includes(value.toLowerCase())
						).map(p => ({ name: p.name, value: p.name }));
					},
					required: true
				},
				{
					type: 'Integer',
					name: 'dose',
					description: 'The dosage to decant them too. (default 4)',
					required: false,
					min_value: 1,
					max_value: 4
				}
			]
		},
		{
			type: 'Subcommand',
			name: 'charge',
			description: 'Charge/uncharge glories, or charge rings of wealth.',
			options: [
				{
					type: 'String',
					name: 'item',
					description: 'The jewellery you want to charge or uncharage',
					required: true,
					choices: [
						{
							name: 'Charge Amulet of glory',
							value: 'glory'
						},
						{
							name: 'Charge Ring of wealth',
							value: 'wealth'
						},
						{
							name: "Uncharge Glory's manually in a trip",
							value: 'glory_uncharge'
						},
						{
							name: "Uncharge Glory's (Instant via GE for 5000 gp/ea)",
							value: 'glory_exchange'
						}
					]
				},
				{
					type: 'Integer',
					name: 'quantity',
					description: 'The amount to do. (optional)',
					required: false,
					min_value: 1
				}
			]
		},
		{
			type: 'Subcommand',
			name: 'fight_caves',
			description: 'Fight TzTok-Jad and do the Fight Caves.'
		},
		{
			type: 'Subcommand',
			name: 'inferno',
			description: 'Fight TzKal-Zuk and do the Inferno.',
			options: [
				{
					type: 'String',
					name: 'action',
					description: 'The action you want to perform',
					required: true,
					choices: [
						{ name: 'Start Inferno Trip', value: 'start' },
						{ name: 'Check Inferno Stats', value: 'stats' }
					]
				},
				{
					type: 'Boolean',
					name: 'emerged',
					description: 'If you want this Inferno trip to be an Emerged Zuk trip.',
					required: false
				}
			]
		},
		{
			type: 'Subcommand',
			name: 'birdhouses',
			description: 'Plant Birdhouse traps.',
			options: [
				{
					type: 'String',
					name: 'action',
					description: 'The action to perform.',
					required: true,
					choices: [
						{ name: 'Check Birdhouses', value: 'check' },
						{ name: 'Collect and Plant Birdhouses', value: 'harvest' }
					]
				},
				{
					type: 'String',
					name: 'birdhouse',
					description: 'The birdhouse to plant.',
					required: false,
					choices: birdhouses.map(i => ({ name: i.name, value: i.name }))
				}
			]
		},
		{
			type: 'Subcommand',
			name: 'aerial_fishing',
			description: 'The Aerial Fishing activity.'
		},
		{
			type: 'Subcommand',
			name: 'enchant',
			description: 'Enchant items, like jewellry and bolts.',
			options: [
				{
					type: 'String',
					name: 'name',
					description: 'The item to enchant.',
					required: true,
					autocomplete: async ({ value }: StringAutoComplete) => {
						return Enchantables.filter(i =>
							!value ? true : i.name.toLowerCase().includes(value.toLowerCase())
						).map(i => ({ name: i.name, value: i.name }));
					}
				},
				{
					type: 'Integer',
					name: 'quantity',
					description: 'The quantity to enchant.',
					required: false,
					min_value: 1
				}
			]
		},
		{
			type: 'Subcommand',
			name: 'bury',
			description: 'Bury bones!',
			options: [
				{
					type: 'String',
					name: 'name',
					description: 'The bone to bury.',
					required: true,
					autocomplete: async ({ value }: StringAutoComplete) => {
						return Prayer.Bones.filter(i =>
							!value ? true : i.name.toLowerCase().includes(value.toLowerCase())
						).map(i => ({ name: i.name, value: i.name }));
					}
				},
				{
					type: 'Integer',
					name: 'quantity',
					description: 'The quantity to bury.',
					required: false,
					min_value: 1
				}
			]
		},
		{
			type: 'Subcommand',
			name: 'scatter',
			description: 'Scatter ashes!',
			options: [
				{
					type: 'String',
					name: 'name',
					description: 'The ash to scatter.',
					required: true,
					autocomplete: async ({ value }: StringAutoComplete) => {
						return Prayer.Ashes.filter(i =>
							!value ? true : i.name.toLowerCase().includes(value.toLowerCase())
						).map(i => ({ name: i.name, value: i.name }));
					}
				},
				{
					type: 'Integer',
					name: 'quantity',
					description: 'The quantity to scatter.',
					required: false,
					min_value: 1
				}
			]
		},
		{
			type: 'Subcommand',
			name: 'puro_puro',
			description: 'Hunt implings in Puro-Puro.',
			options: [
				{
					type: 'String',
					name: 'impling',
					description: 'The impling to hunt',
					required: true,
					choices: puroOptions.map(i => ({ name: i.name, value: i.name }))
				},
				{
					type: 'Boolean',
					name: 'dark_lure',
					description: 'Use Dark Lure spell?',
					required: false
				}
			]
		},
		{
			type: 'Subcommand',
			name: 'alch',
			description: 'Alch items for GP.',
			options: [
				{
					...ownedItemOption(i => Boolean(i.highalch)),
					required: true
				},
				{
					type: 'Integer',
					name: 'quantity',
					description: 'The quantity to alch.',
					required: false,
					min_value: 1
				},
				{
					type: 'Integer',
					name: 'speed',
					description: 'Alch faster, but use more runes.',
					required: false,
					min_value: 1,
					max_value: 5
				}
			]
		},
		{
			type: 'Subcommand',
			name: 'cast',
			description: 'Cast spells to train Magic.',
			options: [
				{
					type: 'String',
					name: 'spell',
					description: 'The spell to cast.',
					required: true,
					autocomplete: async ({ value }: StringAutoComplete) => {
						return Castables.filter(i =>
							!value ? true : i.name.toLowerCase().includes(value.toLowerCase())
						).map(i => ({ name: i.name, value: i.name }));
					}
				},
				{
					type: 'Integer',
					name: 'quantity',
					description: 'The quantity to cast (Optional).',
					required: false,
					min_value: 1
				}
			]
		},
		{
			type: 'SubcommandGroup',
			name: 'underwater',
			description: 'The Underwater.',
			options: [
				{
					type: 'Subcommand',
					name: 'agility_thieving',
					description: 'Underwater Agility and Thieving.',
					options: [
						{
							type: 'String',
							name: 'training_skill',
							description: 'The skill/skills to train.',
							required: true,
							choices: Agility.underwaterAgilityThievingTrainingSkill.map(i => ({ name: i, value: i }))
						},
						{
							type: 'Integer',
							name: 'minutes',
							description: 'How many minutes to do (optional).',
							required: false,
							min_value: 1
						},
						{
							type: 'Boolean',
							name: 'no_stams',
							description: "Don't use stams?",
							required: false
						}
					]
				},
				{
					type: 'Subcommand',
					name: 'drift_net_fishing',
					description: 'The Drift Net fishing activity.',
					options: [
						{
							type: 'Integer',
							name: 'minutes',
							description: 'How many minutes to do (optional).',
							required: false,
							min_value: 1
						},
						{
							type: 'Boolean',
							name: 'no_stams',
							description: "Don't use stams?",
							required: false
						}
					]
				}
			]
		},
		{
			type: 'Subcommand',
			name: 'other',
			description: 'Other, smaller activities.',
			options: [
				{
					type: 'String',
					name: 'activity',
					description: 'The activity to do.',
					required: true,
					choices: otherActivities.map(i => ({ name: i.name, value: i.type }))
				}
			]
		}
	],
	run: async ({ options, channelId, user, interaction, rng }) => {
		// Minion can be busy
		if (options.decant) {
			return decantCommand(user, options.decant.potion_name, options.decant.dose);
		}
		if (options.charge?.item === 'glory_exchange') {
			return unchargeGloriesCommand(user, channelId, options.charge.quantity, true);
		}
		if (options.inferno?.action === 'stats') return infernoStatsCommand({ rng, user });
		if (options.birdhouses?.action === 'check') return birdhouseCheckCommand(user);
		if (options.gemstone_fishing?.action === 'breakdown') {
			return gemscaleBreakdownCommand(
				user,
				options.gemstone_fishing.fish_type,
				options.gemstone_fishing.quantity
			);
		}

		// Minion must be free
		const isBusy = await user.minionIsBusy();
		const busyStr = `${user.minionName} is currently busy.`;
		if (isBusy) return busyStr;

		if (options.other) {
			return otherActivitiesCommand({ interaction, type: options.other.activity, user, channelId, rng });
		}
		if (options.birdhouses?.action === 'harvest') {
			return birdhouseHarvestCommand(user, channelId, options.birdhouses.birdhouse);
		}
		if (options.inferno?.action === 'start')
			return infernoStartCommand({ rng, user, channelId, emerged: Boolean(options.inferno.emerged) });
		if (options.plank_make?.action === 'sawmill') {
			return sawmillCommand(
				user,
				options.plank_make.type,
				options.plank_make.quantity,
				channelId,
				options.plank_make.speed
			);
		}
		if (options.plank_make?.action === 'butler') {
			return butlerCommand(user, options.plank_make.type, options.plank_make.quantity, channelId);
		}
		if (options.chompy_hunt?.action === 'start') {
			return chompyHuntCommand(interaction);
		}
		if (options.chompy_hunt?.action === 'claim') {
			return chompyHuntClaimCommand(user);
		}
		if (options.my_notes) {
			return myNotesCommand(user, channelId);
		}
		if (options.beach_combing) {
			const content = 'This command is no longer available...';

			return {
				content,
				files: [
					{
						name: 'byebyebeach.png',
						buffer: await canvasToBuffer(await loadImage('src/lib/resources/images/byebyebeach.png'))
					}
				]
			};
		}
		if (options.warriors_guild) {
			return warriorsGuildCommand(
				user,
				channelId,
				options.warriors_guild.action,
				options.warriors_guild.quantity
			);
		}
		if (options.camdozaal) {
			return camdozaalCommand(rng, user, channelId, options.camdozaal.action, options.camdozaal.quantity);
		}
		if (options.gemstone_fishing) {
			return gemstoneFishingCommand(user, channelId, options.gemstone_fishing.quantity);
		}
		if (options.ancient_mycology) {
			return ancientMycologyCommand(
				user,
				channelId,
				options.ancient_mycology.quantity,
				options.ancient_mycology.growth
			);
		}
		if (options.archaic_mining) {
			const { type, quantity } = options.archaic_mining;
			return archaicMiningCommand(user, channelId, type as 'dragonbone' | 'crystalline', quantity);
		}
		if (options.collect) {
			return collectCommand(
				user,
				channelId,
				options.collect.item,
				options.collect.quantity,
				options.collect.no_stams
			);
		}
		if (options.quest) {
			return questCommand(user, channelId, options.quest.name);
		}
		if (options.charge?.item === 'glory') {
			return chargeGloriesCommand(user, channelId, options.charge.quantity);
		}
		if (options.charge?.item === 'wealth') {
			return chargeWealthCommand(user, channelId, options.charge.quantity);
		}
		if (options.charge?.item === 'glory_uncharge') {
			return unchargeGloriesCommand(user, channelId, options.charge.quantity, false);
		}
		if (options.fight_caves) {
			return fightCavesCommand({ rng, user, channelId });
		}
		if (options.aerial_fishing) {
			return aerialFishingCommand({ rng, user, channelId });
		}
		if (options.enchant) {
			return enchantCommand(user, channelId, options.enchant.name, options.enchant.quantity);
		}
		if (options.bury) {
			return buryCommand(user, channelId, options.bury.name, options.bury.quantity);
		}
		if (options.scatter) {
			return scatterCommand(user, channelId, options.scatter.name, options.scatter.quantity);
		}
		if (options.alch) {
			return alchCommand(
				interaction,
				channelId,
				user,
				options.alch.item,
				options.alch.quantity,
				options.alch.speed
			);
		}
		if (options.puro_puro) {
			return puroPuroStartCommand(user, channelId, options.puro_puro.impling, options.puro_puro.dark_lure);
		}
		if (options.cast) {
			return castCommand(channelId, user, options.cast.spell, options.cast.quantity);
		}
		if (options.underwater) {
			if (options.underwater.agility_thieving) {
				return underwaterAgilityThievingCommand({
					rng,
					channelId,
					user,
					trainingSkill: options.underwater.agility_thieving.training_skill,
					minutes: options.underwater.agility_thieving.minutes,
					noStams: options.underwater.agility_thieving.no_stams
				});
			}
			if (options.underwater.drift_net_fishing) {
				return driftNetCommand(
					interaction,
					options.underwater.drift_net_fishing.minutes,
					options.underwater.drift_net_fishing.no_stams
				);
			}
		}

		return 'Invalid command.';
	}
});
