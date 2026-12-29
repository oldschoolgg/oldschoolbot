import { Items } from 'oldschooljs';

import { cachedAutocomplete } from '@/discord/autocompleteCache.js';
import { allUsableItems, getUseItemPartners, useCommand } from '@/mahoji/lib/abstracted_commands/useCommand.js';

function usableItemChoices(user: MUser) {
	return user.bank
		.items()
		.filter(([item]) => allUsableItems.has(item.id))
		.map(([item]) => ({ name: item.name, value: item.name }));
}

export const mahojiUseCommand = defineCommand({
	name: 'use',
	flags: ['REQUIRES_LOCK'],
	description: 'Use items/things.',
	attributes: {
		requiresMinion: true,
		examples: ['/use item:Mithril seeds', '/use item:Unsired', '/use item:Red bird egg']
	},
	options: [
		{
			type: 'String',
			name: 'item',
			description: 'The item you want to pick.',
			required: true,
			autocomplete: cachedAutocomplete({
				async load({ getUser }) {
					const user = await getUser();
					return usableItemChoices(user);
				},
				match(candidates, { value }) {
					return candidates.filter(item => item.name.toLowerCase().includes(value?.toLowerCase() ?? ''));
				}
			})
		},
		{
			type: 'String',
			name: 'secondary_item',
			description: 'Optional second item to use the first one on.',
			required: false,
			autocomplete: cachedAutocomplete({
				load({ getUser }) {
					return getUser();
				},
				match(user, { value, options }) {
					const first = options.item ? Items.getItem(options.item) : null;
					if (!first) return [];
					const query = value?.toLowerCase() ?? '';
					return getUseItemPartners(user, first)
						.filter(item => item.name.toLowerCase().includes(query))
						.map(item => ({ name: item.name, value: String(item.id) }));
				}
			})
		}
	],
	run: async ({ options, user, interaction, rng }) => {
		await interaction.defer();
		return useCommand(rng, user, options.item, options.secondary_item);
	}
});
