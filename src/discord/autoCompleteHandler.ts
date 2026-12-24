import { type APIApplicationCommandOptionChoice, ApplicationCommandOptionType } from '@oldschoolgg/discord';
import type { IAutoCompleteInteraction, IAutoCompleteInteractionOption } from '@oldschoolgg/schemas';

import type { AnyCommand } from '@/discord/index.js';
import { getAutocompleteMatcher } from './autocompleteCache.js';

async function handleAutocomplete(
	userId: string,
	guildId: string | null,
	channelId: string | null,
	memberPermissions: string | undefined,
	command: AnyCommand | undefined,
	autocompleteData: IAutoCompleteInteractionOption[],
	option?: CommandOption,
	rawOptions = autocompleteData
): Promise<APIApplicationCommandOptionChoice[]> {
	if (!command || !autocompleteData.length) return [];
	const data = autocompleteData.find(i => 'focused' in i && i.focused === true) ?? autocompleteData[0];
	if (data.type === ApplicationCommandOptionType.SubcommandGroup) {
		const group = command.options.find(c => c.name === data.name);
		if (group?.type !== 'SubcommandGroup') return [];
		const subCommand = group.options?.find(c => c.name === data.options?.[0].name && c.type === 'Subcommand');
		if (!subCommand || !data.options || !data.options[0] || subCommand.type !== 'Subcommand') {
			return [];
		}
		const subcommandOptions = data.options[0].options;
		if (!subcommandOptions) return [];
		const focusedOption = subcommandOptions.find(t => t.focused);
		if (!focusedOption) return [];
		const subSubCommand = subCommand.options?.find(o => o.name === focusedOption.name);
		if (!subSubCommand) return [];
		return handleAutocomplete(
			userId,
			guildId,
			channelId,
			memberPermissions,
			command,
			subcommandOptions,
			subSubCommand,
			rawOptions
		);
	}
	if (data.type === ApplicationCommandOptionType.Subcommand) {
		if (!data.options || !data.options[0]) return [];
		const subCommand = command.options.find(c => c.name === data.name);
		if (subCommand?.type !== 'Subcommand') return [];
		const focusedOption = data.options.find(o => ('focused' in o ? Boolean(o.focused) : false)) ?? data.options[0];
		const subOption = subCommand.options?.find(c => c.name === focusedOption.name);
		if (!subOption) return [];

		return handleAutocomplete(
			userId,
			guildId,
			channelId,
			memberPermissions,
			command,
			data.options,
			subOption,
			rawOptions
		);
	}

	const optionBeingAutocompleted = option ?? command.options.find(o => o.name === data.name);

	if (
		optionBeingAutocompleted &&
		'autocomplete' in optionBeingAutocompleted &&
		optionBeingAutocompleted.autocomplete !== undefined
	) {
		const options: Record<string, string | undefined> = Object.create(null);
		for (const entry of autocompleteData) {
			// Trim values: mobile autocorrect often inserts a leading space after
			// the ":" (e.g. "/bank item: candy partyhat"), which would otherwise
			// break the substring matching in autocomplete handlers.
			if ('value' in entry && entry.value != null) options[entry.name] = String(entry.value).trim();
		}
		const context = {
			value: (typeof data.value === 'string' ? data.value.trim() : data.value) as never,
			userId,
			guildId,
			channelId,
			memberPermissions,
			options,
			rawOptions
		};
		const { autocomplete } = optionBeingAutocompleted;
		const autocompleteResult =
			typeof autocomplete !== 'function'
				? await (await getAutocompleteMatcher(userId, autocomplete))(context)
				: await autocomplete(context);
		return autocompleteResult.slice(0, 25).map(i => ({
			name: i.name,
			value: i.value.toString()
		}));
	}
	return [];
}

export async function autoCompleteHandler(interaction: IAutoCompleteInteraction, memberPermissions?: string) {
	const command = globalClient.allCommands.find(c => c.name === interaction.command_name)!;
	const choices = await handleAutocomplete(
		interaction.user_id,
		interaction.guild_id,
		interaction.channel_id,
		memberPermissions,
		command,
		interaction.options
	);
	await globalClient.respondToAutocompleteInteraction(interaction, choices);
}
