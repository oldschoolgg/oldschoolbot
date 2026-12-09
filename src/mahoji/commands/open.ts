import { stringMatches, truncateString } from '@oldschoolgg/toolkit';
import { clamp } from 'remeda';

import { cachedAutocomplete } from '@/discord/autocompleteCache.js';
import { allOpenables, allOpenablesIDs } from '@/lib/openables.js';
import {
	abstractedOpenCommand,
	abstractedOpenUntilCommand,
	userOpenUntilItems
} from '@/mahoji/lib/abstracted_commands/openCommand.js';

export const openCommand = defineCommand({
	name: 'open',
	description: 'Open an item (caskets, keys, boxes, etc).',
	options: [
		{
			type: 'String',
			name: 'name',
			description: 'The thing you want to open.',
			required: false,
			autocomplete: cachedAutocomplete({
				async load({ getUser }) {
					return (await getUser()).bank.items().filter(i => allOpenablesIDs.has(i[0].id));
				},
				match(candidates, { value }) {
					return candidates
						.filter(([item]) => {
							if (!value) return true;
							const openable = allOpenables.find(o => o.id === item.id);
							if (!openable) return false;
							return [item.name.toLowerCase(), ...openable.aliases].some(val =>
								val.toLowerCase().includes(value.toLowerCase())
							);
						})
						.map(([item, quantity]) => ({
							name: `${item.name} (${quantity}x Owned)`,
							value: item.name.toLowerCase()
						}))
						.concat([{ name: 'All (Open Everything)', value: 'all' }]);
				}
			})
		},
		{
			type: 'Integer',
			name: 'quantity',
			description: 'The quantity you want to open (defaults to one).',
			required: false,
			min_value: 1,
			max_value: 100_000
		},
		{
			type: 'String',
			name: 'open_until',
			description: 'Keep opening items until you get this item.',
			required: false,
			autocomplete: cachedAutocomplete({
				async load({ getUser }) {
					const user = await getUser();
					return { user, allTargets: userOpenUntilItems(user) };
				},
				match({ user, allTargets }, { value, options }) {
					const name = options.name;
					const selected = name
						? allOpenables.find(openable =>
								[openable.openedItem.name, ...openable.aliases].some(alias =>
									stringMatches(alias, name)
								)
							)
						: undefined;
					const candidates = selected ? userOpenUntilItems(user, selected) : allTargets;
					return candidates
						.filter(i => !value || i.name.toLowerCase().includes(value.toLowerCase()))
						.map(i => ({ name: i.name, value: i.name }));
				}
			})
		},
		{
			type: 'Integer',
			name: 'result_quantity',
			description: 'The quantity of the result item to open until.',
			required: false
		},
		{
			type: 'Boolean',
			name: 'disable_pets',
			description: 'Disables octo & smokey when opening.',
			required: false
		}
	],
	run: async ({ user, options, interaction, rng }) => {
		if (interaction) await interaction.defer();
		if (!options.name) {
			return `You have... ${truncateString(
				user.bank.filter(item => allOpenablesIDs.has(item.id)).toString(),
				1950
			)}.`;
		}

		if (options.quantity !== undefined && (!Number.isInteger(options.quantity) || options.quantity < 1)) {
			return 'The quantity must be a positive integer.';
		}

		if (options.open_until) {
			return abstractedOpenUntilCommand(
				rng,
				user,
				options.name,
				options.open_until,
				options.quantity,
				options.result_quantity,
				options.disable_pets
			);
		}

		options.quantity = clamp(options.quantity ?? 1, { min: 1, max: 100_000_000 });

		if (options.name.toLowerCase() === 'all') {
			return abstractedOpenCommand(rng, interaction, user, ['all'], 'auto', false);
		}

		return abstractedOpenCommand(rng, interaction, user, [options.name], options.quantity, options.disable_pets);
	}
});
