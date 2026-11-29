import { Items } from 'oldschooljs';

import { getPetVariation } from '@/lib/petVariations.js';
import { allUsableItems, useCommand } from '@/mahoji/lib/abstracted_commands/useCommand.js';

function usableItemChoices(user: MUser, query: string) {
	return user.bank
		.items()
		.filter(([item]) => allUsableItems.has(item.id) && item.name.toLowerCase().includes(query))
		.map(([item]) => ({ name: item.name, value: item.name }));
}

export const mahojiUseCommand = defineCommand({
	name: 'use',
	flags: ['REQUIRES_LOCK'],
	description: 'Use items/things.',
	attributes: {
		requiresMinion: true,
		examples: ['/use name:Mithril seeds']
	},
	options: [
		{
			type: 'String',
			name: 'item',
			description: 'The item you want to pick.',
			required: true,
			autocomplete: async ({ value, user }: StringAutoComplete) =>
				usableItemChoices(user, value?.toLowerCase() ?? '')
		},
		{
			type: 'String',
			name: 'secondary_item',
			description: 'Optional second item to use the first one on.',
			required: false,
			autocomplete: async ({ value, user }: StringAutoComplete) => {
				const query = value?.toLowerCase() ?? '';
				const choices = usableItemChoices(user, query);
				const equipped = user.user.minion_equippedPet;
				const variation = equipped === null ? undefined : getPetVariation(equipped);
				if (equipped !== null && variation?.metamorphs.some(form => form.requires !== undefined)) {
					const name = Items.getOrThrow(equipped).name;
					if (name.toLowerCase().includes(query)) choices.unshift({ name, value: String(equipped) });
				}
				return choices;
			}
		}
	],
	run: async ({ options, user }) => {
		return useCommand(user, options.item, options.secondary_item);
	}
});
