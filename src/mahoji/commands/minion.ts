import { bold } from '@oldschoolgg/discord';
import {
	FormattedCustomEmoji,
	formatDuration,
	formatOrdinal,
	notEmpty,
	roboChimpCLRankQuery,
	stringMatches
} from '@oldschoolgg/toolkit';
import { convertLVLtoXP, Items } from 'oldschooljs';

import { cachedAutocomplete } from '@/discord/autocompleteCache.js';
import { skillOption } from '@/discord/index.js';
import { bankImageTask } from '@/lib/canvas/bankImage.js';
import { BitFieldData, MAX_LEVEL, PerkTier } from '@/lib/constants.js';
import { degradeableItems } from '@/lib/degradeableItems.js';
import { diaries } from '@/lib/diaries.js';
import { calculateMastery } from '@/lib/mastery.js';
import { effectiveMonsters } from '@/lib/minions/data/killableMonsters/index.js';
import { blowpipeCommand, blowpipeDarts } from '@/lib/minions/functions/blowpipeCommand.js';
import { degradeableItemsCommand } from '@/lib/minions/functions/degradeableItemsCommand.js';
import { allPossibleStyles, trainCommand } from '@/lib/minions/functions/trainCommand.js';
import { Minigames } from '@/lib/settings/minigames.js';
import creatures from '@/lib/skilling/skills/hunter/creatures/index.js';
import { Skills } from '@/lib/skilling/skills/index.js';
import { MUserStats } from '@/lib/structures/MUserStats.js';
import { calcMaxTripLengthSync } from '@/lib/util/calcMaxTripLength.js';
import { getAllKillCounts, getKCByName } from '@/lib/util/getKCByName.js';
import { minionStatsEmbed } from '@/lib/util/minionStatsEmbed.js';
import { getPeakTimesString } from '@/lib/util/peaks.js';
import { refreshUserCache } from '@/lib/util/refreshCache.js';
import { isValidNickname, isValidSkill, patronMsg } from '@/lib/util/smallUtils.js';
import {
	achievementDiaryCommand,
	claimAchievementDiaryCommand
} from '@/mahoji/lib/abstracted_commands/achievementDiaryCommand.js';
import { bankBgCommand } from '@/mahoji/lib/abstracted_commands/bankBgCommand.js';
import { cancelTaskCommand } from '@/mahoji/lib/abstracted_commands/cancelTaskCommand.js';
import { crackerCommand } from '@/mahoji/lib/abstracted_commands/crackerCommand.js';
import { dailyCommand } from '@/mahoji/lib/abstracted_commands/dailyCommand.js';
import { ironmanCommand } from '@/mahoji/lib/abstracted_commands/ironmanCommand.js';
import { Lampables, lampCommand } from '@/mahoji/lib/abstracted_commands/lampCommand.js';
import { minionBuyCommand } from '@/mahoji/lib/abstracted_commands/minionBuyCommand.js';
import { minionStatusCommand } from '@/mahoji/lib/abstracted_commands/minionStatusCommand.js';

const patMessages = [
	'You pat {name} on the head.',
	'You gently pat {name} on the head, they look back at you happily.',
	'You pat {name} softly on the head, and thank them for their hard work.',
	'You pat {name} on the head, they feel happier now.',
	'After you pat {name}, they feel more motivated now and in the mood for PVM.',
	'You give {name} head pats, they get comfortable and start falling asleep.'
];

export async function getUserInfo(user: MUser) {
	await refreshUserCache({ user });
	const roboChimpUser = await Cache.getRoboChimpUser(user.id);
	const leaguesRanking = await roboChimpClient.user.count({
		where: {
			leagues_points_total: {
				gte: roboChimpUser.leagues_points_total
			}
		}
	});
	const clRankRaw = await roboChimpClient.$queryRawUnsafe<{ count: number }[]>(roboChimpCLRankQuery(BigInt(user.id)));
	const clRank = clRankRaw[0].count;

	const bitfields = `${user.bitfield
		.map(i => BitFieldData[i])
		.filter(notEmpty)
		.map(i => i.name)
		.join(', ')}`;

	const task = await ActivityManager.getActivityOfUser(user.id);
	const taskText = task ? `${task.type}` : 'None';

	const result = {
		perkTier: user.perkTier,
		isBlacklisted: await user.isBlacklisted(),
		badges: user.badgesString,
		isIronman: user.isIronman,
		bitfields,
		currentTask: taskText,
		patreon: roboChimpUser.patreon_id ? 'Yes' : 'None',
		github: roboChimpUser.github_id ? 'Yes' : 'None',
		maxTripLength: calcMaxTripLengthSync(user, roboChimpUser),
		perkDebugInfo: [] as string[]
	};

	const globalCLPercent = (((roboChimpUser.bso_cl_percent ?? 0) + (roboChimpUser.osb_cl_percent ?? 0)) / 2).toFixed(
		2
	);

	const perkTierDisplay = user.getPerkTierDisplay(roboChimpUser);
	const premiumTimeActive = Boolean(
		roboChimpUser.premium_balance_tier &&
			roboChimpUser.premium_balance_expiry_date &&
			roboChimpUser.premium_balance_expiry_date > Date.now()
	);

	result.perkDebugInfo.push(`**Raw perk tier**: ${user.perkTier}`);
	result.perkDebugInfo.push(`**Robo perk tier**: ${roboChimpUser.perk_tier}`);

	if (roboChimpUser.premium_balance_tier || roboChimpUser.premium_balance_expiry_date) {
		result.perkDebugInfo.push(`**Premium Balance Tier**: ${roboChimpUser.premium_balance_tier}`);
		result.perkDebugInfo.push(
			`**Premium Balance Expiry**: ${premiumTimeActive ? '🟢' : '🔴'} ${roboChimpUser.premium_balance_expiry_date} (${formatDuration(Number(roboChimpUser.premium_balance_expiry_date))}))`
		);
	}

	return {
		...result,
		everythingString: `${user.badgedUsername}[${user.id}]
**Current Trip:** ${taskText}
**Perk Tier:** ${perkTierDisplay}
**Blacklisted:** ${result.isBlacklisted}
**Badges:** ${result.badges}
**Ironman:** ${result.isIronman}
**Max Trip Length:** ${formatDuration(result.maxTripLength)} ⏱️
**Bitfields:** ${result.bitfields}
**Patreon Connected:** ${result.patreon}
**Github Connected:** ${result.github}
**Leagues:** ${roboChimpUser.leagues_completed_tasks_ids.length} tasks, ${
			roboChimpUser.leagues_points_total
		} points (Rank ${leaguesRanking > 500 ? 'Unranked! Get more points!' : formatOrdinal(leaguesRanking)})
**Global CL:** ${globalCLPercent}% (${clRank > 500 ? 'Unranked! Get more CL slots completed!' : formatOrdinal(clRank)})
`
	};
}

export const minionCommand = defineCommand({
	name: 'minion',
	description: 'Manage and control your minion.',
	options: [
		{
			type: 'Subcommand',
			name: 'buy',
			description: 'Get a free minion and start playing.',
			options: [
				{
					type: 'Boolean',
					name: 'ironman',
					description: 'Do you want to be an ironman?',
					required: false
				}
			]
		},
		{
			type: 'Subcommand',
			name: 'status',
			description: 'View the status of your minion.'
		},
		{
			type: 'Subcommand',
			name: 'cracker',
			description: 'Use a Christmas Cracker on someone.',
			options: [
				{
					type: 'User',
					name: 'user',
					description: 'The user you want to use the cracker on.',
					required: true
				}
			]
		},
		{
			type: 'Subcommand',
			name: 'stats',
			description: 'Check the stats of your minion.'
		},
		{
			type: 'Subcommand',
			name: 'achievementdiary',
			description: 'Manage your achievement diary.',
			options: [
				{
					type: 'String',
					name: 'diary',
					description: 'The achievement diary name.',
					required: false,
					choices: diaries.map(i => ({ name: i.name, value: i.name }))
				},
				{
					type: 'Boolean',
					name: 'claim',
					description: 'Claim your rewards?',
					required: false
				}
			]
		},
		{
			type: 'Subcommand',
			name: 'bankbg',
			description: 'Change your bank background.',
			options: [
				{
					type: 'String',
					name: 'name',
					description: 'The name of the bank background you want.',
					autocomplete: cachedAutocomplete({
						async load({ getUser }) {
							const user = await getUser();
							const isModOrAdmin = user.isModOrAdmin;
							return bankImageTask.backgroundImages.filter(
								bg =>
									isModOrAdmin ||
									bg.available ||
									(bg.storeBitField && user.user.store_bitfield.includes(bg.storeBitField))
							);
						},
						match(candidates, { value }) {
							return candidates
								.filter(i => !value || i.name.toLowerCase().includes(value.toLowerCase()))
								.map(i => ({
									name: i.perkTierNeeded
										? `${i.name} (Tier ${i.perkTierNeeded - 1} patrons)`
										: i.name,
									value: i.name
								}));
						}
					})
				}
			]
		},
		{
			type: 'Subcommand',
			name: 'lamp',
			description: 'Use lamps to claim XP.',
			options: [
				{
					...skillOption,
					required: true,
					name: 'skill',
					description: 'The skill you want to use the item on.'
				},
				{
					type: 'String',
					name: 'item',
					description: 'The item you want to use.',
					autocomplete: cachedAutocomplete({
						async load({ getUser }) {
							const user = await getUser();
							return user.bank.items().flatMap(([item, quantity]) => {
								const lamp = Lampables.find(candidate => candidate.items.includes(item.id));
								if (!lamp) return [];
								const [skills] = lamp.function({ user, item, quantity: 1 });
								return [{ item, quantity, skills }];
							});
						},
						match(candidates, { value, options }) {
							const skill = options.skill;
							return candidates
								.filter(
									({ item, skills }) =>
										(!skill || (isValidSkill(skill) && Boolean(skills[skill]))) &&
										(!value || item.name.toLowerCase().includes(value.toLowerCase()))
								)
								.map(({ item, quantity }) => ({
									name: `${item.name} (${quantity}x Owned)`,
									value: item.name.toLowerCase()
								}));
						}
					}),
					required: true
				},
				{
					type: 'Integer',
					name: 'quantity',
					description: 'You quantity you want to use.',
					required: false,
					min_value: 1,
					max_value: 100_000
				}
			]
		},
		{
			type: 'Subcommand',
			name: 'cancel',
			description: 'Cancel your current trip.'
		},
		{
			type: 'Subcommand',
			name: 'set_icon',
			description: 'Set the icon for your minion.',
			options: [
				{
					type: 'String',
					name: 'icon',
					description: 'The icon you want to pick.',
					required: true
				}
			]
		},
		{
			type: 'Subcommand',
			name: 'set_name',
			description: 'Set the name of your minion.',
			options: [
				{
					type: 'String',
					name: 'name',
					description: 'The name you want to pick.',
					required: true
				}
			]
		},
		{
			type: 'Subcommand',
			name: 'level',
			description: 'Check your level/XP in a skill.',
			options: [
				{
					...skillOption,
					required: true
				}
			]
		},
		{
			type: 'Subcommand',
			name: 'kc',
			description: 'Check your KC.',
			options: [
				{
					type: 'String',
					name: 'name',
					description: 'The monster/thing you want to check your KC of.',
					required: true,
					autocomplete: async ({ value }: StringAutoComplete) => {
						const results = [...effectiveMonsters, ...Minigames, ...creatures]
							.filter(i => (!value ? true : i.aliases.some(alias => alias.includes(value.toLowerCase()))))
							.map(i => ({ name: i.name, value: i.name }));
						const allOption = {
							name: 'All killcounts (export to text file)',
							value: 'all'
						};
						return [allOption, ...results].slice(0, 25);
					}
				},
				{
					type: 'String',
					name: 'sort',
					description: 'How to sort the exported KC list when using the all option.',
					required: false,
					choices: [
						{ name: 'Alphabetical (A → Z)', value: 'alphabetical' },
						{ name: 'Highest KC first', value: 'highest' },
						{ name: 'Lowest KC first', value: 'lowest' }
					]
				}
			]
		},
		{
			type: 'Subcommand',
			name: 'ironman',
			description: 'Become an ironman, or de-iron.',
			options: [
				{
					type: 'Boolean',
					name: 'permanent',
					description: 'Do you want to become a permanent ironman?',
					required: false
				}
			]
		},
		{
			type: 'Subcommand',
			name: 'charge',
			description: 'Charge an item.',
			options: [
				{
					type: 'String',
					name: 'item',
					description: 'The item you want to charge',
					required: false,
					choices: degradeableItems.map(i => ({ name: i.item.name, value: i.item.name }))
				},
				{
					type: 'Integer',
					name: 'amount',
					description: 'The amount you want to charge',
					required: false
				},
				{
					type: 'String',
					name: 'method',
					description: 'The charging method to use (if the item supports multiple).',
					required: false,
					autocomplete: async ({ value, options }: StringAutoComplete) => {
						const items = options.item
							? degradeableItems.filter(item =>
									[item.item.name, ...item.aliases].some(name => stringMatches(name, options.item))
								)
							: degradeableItems;
						if (items.length === 0) return [];

						const alternatives = new Set(items.flatMap(item => item.altChargeInput?.name ?? []));
						return [
							{ name: 'Runes', value: 'runes' },
							...[...alternatives].map(name => ({ name, value: name }))
						].filter(method => !value || method.name.toLowerCase().includes(value.toLowerCase()));
					}
				}
			]
		},
		{
			type: 'Subcommand',
			name: 'daily',
			description: 'Answer a daily trivia question to earn rewards.'
		},
		{
			type: 'Subcommand',
			name: 'train',
			description: 'Select what combat style you want to train.',
			options: [
				{
					type: 'String',
					name: 'style',
					description: 'The attack style you want to train with',
					required: true,
					choices: allPossibleStyles.map(i => ({ name: i, value: i }))
				}
			]
		},
		{
			type: 'Subcommand',
			name: 'pat',
			description: 'Pat your minion on the head!'
		},
		{
			type: 'Subcommand',
			name: 'blowpipe',
			description: 'Charge and uncharge your blowpipe.',
			options: [
				{
					type: 'Boolean',
					name: 'remove_darts',
					description: 'Remove all darts from your blowpipe',
					required: false
				},
				{
					type: 'Boolean',
					name: 'uncharge',
					description: 'Remove all darts and scales from your blowpipe',
					required: false
				},
				{
					type: 'String',
					name: 'add',
					description: 'Add darts or scales to your blowpipe',
					required: false,
					choices: [...blowpipeDarts, Items.getOrThrow("Zulrah's scales")].map(i => ({
						name: i.name,
						value: i.name
					}))
				},
				{
					type: 'Integer',
					name: 'quantity',
					description: 'The quantity of darts/scales to add',
					required: false,
					min_value: 1
				}
			]
		},
		{
			type: 'Subcommand',
			name: 'info',
			description: 'View general information about your account and minion.'
		},
		{
			type: 'Subcommand',
			name: 'peak',
			description: 'View Peak time activity for the Wilderness.'
		},
		{
			type: 'Subcommand',
			name: 'mastery',
			description: 'View your minions mastery.'
		}
	],
	run: async ({ user, options, interaction, rng }) => {
		const perkTier = await user.fetchPerkTier();

		if (options.info) return (await getUserInfo(user)).everythingString;
		if (options.status) return minionStatusCommand(user);

		if (options.stats) {
			return { embeds: [await minionStatsEmbed({ user, rng })] };
		}

		if (options.achievementdiary) {
			if (options.achievementdiary.claim) {
				return claimAchievementDiaryCommand(user, options.achievementdiary.diary ?? '');
			}
			return achievementDiaryCommand(user, options.achievementdiary.diary ?? '');
		}

		if (options.bankbg) {
			return bankBgCommand(interaction, user, options.bankbg.name ?? '');
		}
		if (options.cracker) {
			return crackerCommand({
				ownerID: user.id,
				otherPersonID: options.cracker.user.user.id,
				interaction,
				otherPersonAPIUser: options.cracker.user.user
			});
		}

		if (options.lamp) {
			return lampCommand(user, options.lamp.item, options.lamp.skill, options.lamp.quantity);
		}

		if (options.cancel) return cancelTaskCommand(user, interaction);

		if (options.set_icon) {
			if (perkTier < PerkTier.Four) return patronMsg(PerkTier.Four);

			const res = FormattedCustomEmoji.exec(options.set_icon.icon);
			if (!res || !res[0]) return "That's not a valid emoji.";

			await interaction.confirmation('Icons cannot be inappropriate or NSFW. Do you understand?');
			await user.update({
				minion_icon: res[0]
			});

			return `Changed your minion icon to ${res}.`;
		}
		if (options.set_name) {
			if (!isValidNickname(options.set_name.name)) return "That's not a valid name for your minion.";
			await user.update({
				minion_name: options.set_name.name
			});
			return `Renamed your minion to ${user.minionName}.`;
		}

		if (options.level) {
			const skill = Object.values(Skills).find(i => i.id === options.level?.skill);
			if (!skill) return 'Invalid skill.';
			const level = user.skillLevel(skill.id);
			const xp = Number(user.user[`skills_${skill.id}`]);

			let str = `${skill.emoji} Your ${skill.name} level is **${level}** (${xp.toLocaleString()} XP).`;
			if (level < MAX_LEVEL) {
				const xpToLevel = convertLVLtoXP(level + 1) - xp;
				str += ` ${xpToLevel.toLocaleString()} XP away from level ${level + 1}`;
			}
			return str;
		}

		if (options.kc) {
			if (options.kc.name?.toLowerCase() === 'all') {
				const sort = options.kc.sort ?? 'alphabetical';
				const sortDescriptions = {
					alphabetical: 'alphabetically (A → Z)',
					highest: 'by highest KC',
					lowest: 'by lowest KC'
				} as const;
				const allKillCounts = await getAllKillCounts(user);
				const sortedKillCounts = [...allKillCounts].sort((a, b) => {
					if (sort === 'alphabetical') {
						return a.name.localeCompare(b.name);
					}
					if (sort === 'highest') {
						return b.amount - a.amount || a.name.localeCompare(b.name);
					}
					return a.amount - b.amount || a.name.localeCompare(b.name);
				});

				const lines = [
					`Killcount export for ${user.username}`,
					`Total entries: ${sortedKillCounts.length}`,
					`Sorted ${sortDescriptions[sort]}`,
					''
				];
				for (const entry of sortedKillCounts) {
					const label = entry.type === 'Monster' ? entry.name : `${entry.name} [${entry.type}]`;
					lines.push(`${label}: ${entry.amount.toLocaleString()}`);
				}

				return {
					content: `Exported ${sortedKillCounts.length.toLocaleString()} killcounts sorted ${sortDescriptions[sort]}.`,
					files: [
						{
							buffer: Buffer.from(lines.join('\n')),
							name: `minion-kc-${user.id}.txt`
						}
					]
				};
			}

			const [kcName, kcAmount] = await getKCByName(user, options.kc.name);
			if (!kcName) {
				return "That's not a valid monster, minigame or hunting creature.";
			}
			return `Your ${kcName} KC is: ${kcAmount}.`;
		}

		if (options.buy) return minionBuyCommand(user, Boolean(options.buy.ironman));
		if (options.ironman) return ironmanCommand(user, interaction, Boolean(options.ironman.permanent));
		if (options.charge) {
			return degradeableItemsCommand(
				interaction,
				user,
				options.charge.item,
				options.charge.amount,
				options.charge.method
			);
		}
		if (options.daily) {
			return dailyCommand(rng, interaction, user);
		}
		if (options.train) return trainCommand(user, options.train.style);
		if (options.pat) return rng.pick(patMessages).replace('{name}', user.minionName);
		if (options.blowpipe) {
			return blowpipeCommand(
				user,
				options.blowpipe.remove_darts,
				options.blowpipe.uncharge,
				options.blowpipe.add,
				options.blowpipe.quantity
			);
		}

		if (options.peak) return getPeakTimesString();

		if (options.mastery) {
			const { masteryFactors, totalMastery } = await calculateMastery(user, await MUserStats.fromID(user.id));
			const substr = masteryFactors.map(i => `${bold(i.name)}: ${i.percentage.toFixed(2)}%`).join('\n');
			return `You have ${totalMastery.toFixed(2)}% mastery.

${substr}`;
		}

		return 'Unknown command';
	}
});
