import { isDeepStrictEqual } from 'node:util';
import {
	type APIApplicationCommand,
	type APIApplicationCommandOption,
	ApplicationCommandType
} from '@oldschoolgg/discord';

import { convertCommandOptionToAPIOption } from '@/discord/commands/commandOptionConversions.js';
import { BOT_TYPE } from '@/lib/constants.js';

function settings(options: APIApplicationCommandOption[]) {
	const userSettings = options.find(option => option.name === 'user');
	return userSettings && 'options' in userSettings
		? (userSettings.options ?? []).filter(option => option.name.startsWith('slots_'))
		: [];
}

function shape(option: APIApplicationCommandOption): object {
	return {
		name: option.name,
		type: option.type,
		description: option.description,
		required: option.required ?? false,
		autocomplete: 'autocomplete' in option && Boolean(option.autocomplete),
		choices: 'choices' in option ? (option.choices ?? []) : [],
		options: 'options' in option ? (option.options ?? []).map(shape) : []
	};
}

export async function syncSlotsCommands() {
	if (BOT_TYPE !== 'BSO') return;
	const registered = globalClient.applicationCommands;
	if (!registered) throw new Error('Discord commands are unavailable during slots registration');

	for (const name of ['gamble', 'config']) {
		const command = globalClient.allCommands.find(command => command.name === name);
		if (!command) continue;
		const current = registered.find(
			command => command.name === name && command.type === ApplicationCommandType.ChatInput
		);
		const options = command.options.map(convertCommandOptionToAPIOption);
		const select =
			name === 'gamble'
				? (items: APIApplicationCommandOption[]) => items.filter(i => i.name === 'slots')
				: settings;
		if (current && isDeepStrictEqual(select(current.options ?? []).map(shape), select(options).map(shape)))
			continue;

		const route = globalClient.apiCommandsRoute();
		const saved = current
			? await globalClient.rest.patch(`${route}/${current.id}`, { body: { options } })
			: await globalClient.rest.post(route, {
					body: { name, description: command.description, type: ApplicationCommandType.ChatInput, options }
				});
		const updated = saved as APIApplicationCommand;
		if (current) registered[registered.indexOf(current)] = updated;
		else registered.push(updated);
	}
}
