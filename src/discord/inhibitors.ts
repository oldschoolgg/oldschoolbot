import { InteractionType } from '@oldschoolgg/discord';
import { PerkTier } from '@oldschoolgg/toolkit';

import { ADMIN_COMMAND_NAME, commandPathIndex, findDisabledCommandPath } from '@/discord/commands/commandPaths.js';
import type { InhibitorResult } from '@/discord/preCommand.js';
import { mentionCommand } from '@/discord/utils.js';
import { BadgesEnum, Channel, globalConfig } from '@/lib/constants.js';
import { minionBuyButton } from '@/lib/sharedComponents.js';

type InhibitorRunOptions = {
	user: MUser;
	command: AnyCommand;
	interaction: MInteraction;
	options: CommandOptions;
};
interface Inhibitor {
	name: string;
	run: (options: InhibitorRunOptions) => false | BaseSendableMessage | Promise<BaseSendableMessage | false>;
	silent?: true;
}

const inhibitors: Inhibitor[] = [
	{
		name: 'Restarting',
		run: () => {
			if (globalClient.isShuttingDown || !globalClient.isReady) {
				return { content: 'The bot is currently restarting, please try again later.' };
			}
			return false;
		}
	},
	{
		name: 'hasMinion',
		run: ({ user, command }) => {
			if (!command.attributes?.requiresMinion) return false;

			if (!user.hasMinion) {
				return {
					content: 'You need a minion to use this command.',
					components: [minionBuyButton],
					flags: undefined
				};
			}

			return false;
		}
	},
	{
		name: 'minionNotBusy',
		run: async ({ user, command }) => {
			if (!command.attributes?.requiresMinionNotBusy) return false;

			if (await user.minionIsBusy()) {
				return { content: 'Your minion must not be busy to use this command.' };
			}

			return false;
		}
	},
	{
		name: 'disabled',
		run: async ({ command, interaction, options, user }) => {
			if (command.name === ADMIN_COMMAND_NAME) return false;
			if (!globalConfig.adminUserIDs.includes(user.id)) {
				const disabledCommands = await Cache.getDisabledCommands();
				if (command.attributes?.enabled === false) {
					return { content: 'This command is globally disabled.' };
				}
				if (disabledCommands.length > 0) {
					const disabled = findDisabledCommandPath(
						commandPathIndex.get(command.name),
						options,
						new Set(disabledCommands)
					);
					if (disabled) {
						const [, ...subcommands] = disabled.path.split(':');
						const option = disabled.type === 'option' ? subcommands.pop() : undefined;
						const raw = interaction.rawInteraction;
						const id =
							raw.type === InteractionType.ApplicationCommand && raw.data.name === command.name
								? raw.data.id
								: undefined;
						const mention = mentionCommand({ name: command.name, id }, ...subcommands);
						if (option) {
							return {
								content: `The \`${option}\` option for ${mention} is globally disabled. You can still run the command without it.`
							};
						}
						const label =
							disabled.type === 'group'
								? 'Subcommand group'
								: disabled.type === 'subcommand'
									? 'Subcommand'
									: 'Command';
						return { content: `${label} ${mention} is globally disabled.` };
					}
				}
			}
			if (!interaction.guildId) return false;
			const cachedSettings = await Cache.getGuild(interaction.guildId);
			if (cachedSettings.disabled_commands.includes(command.name)) {
				return { content: 'This command is disabled in this server.' };
			}
			return false;
		}
	},
	{
		name: 'commandRoleLimit',
		run: async ({ interaction, user }) => {
			if (!interaction.guildId || interaction.guildId !== globalConfig.supportServerID || !interaction.channelId)
				return false;
			if (interaction.channelId !== Channel.ServerGeneral) return false;
			const perkTier = await user.fetchPerkTier();
			if (interaction.member && perkTier >= PerkTier.Two) {
				return false;
			}

			return { content: "You cannot use commands in the general channel unless you're a patron" };
		},
		silent: true
	},
	{
		name: 'onlyStaffCanUseCommands',
		run: async ({ user, interaction }) => {
			if (!interaction.guildId || !interaction.member || !interaction.channelId) return false;
			// Allow green gem badge holders to run commands in support channel:
			if (interaction.channelId === Channel.HelpAndSupport && user.user.badges.includes(BadgesEnum.GreenGem)) {
				return false;
			}

			// Allow contributors + moderators to use disabled channels in SupportServer
			if (interaction.guildId === globalConfig.supportServerID && user.isModOrAdmin) {
				return false;
			}

			// Allow guild-moderators to use commands in disabled channels
			const guildSettings = await Cache.getGuild(interaction.guildId);
			if (!guildSettings.staff_only_channels.includes(interaction.channelId)) return false;
			const hasPerms = await globalClient.memberHasPermissions(interaction.member, ['BAN_MEMBERS']);
			if (!hasPerms) {
				return { content: "You need the 'Ban Members' permission to use commands in disabled channels." };
			}
			return false;
		},
		silent: true
	}
];

export async function runInhibitors(opts: InhibitorRunOptions): Promise<undefined | InhibitorResult> {
	for (const { run, silent } of inhibitors) {
		const result = await run(opts);
		if (result !== false) {
			return { reason: result, silent: Boolean(silent) };
		}
	}
}
