import { dataPoints, statsCommand } from '@/mahoji/lib/abstracted_commands/statCommand.js';

export const dataCommand = defineCommand({
	name: 'data',
	description: 'View various pieces of data.',
	attributes: {
		examples: ['/data name:Personal Activity Types']
	},
	options: [
		{
			type: 'String',
			name: 'name',
			description: 'The data you want to see.',
			autocomplete: async ({ value }: StringAutoComplete) => {
				return dataPoints
					.map(i => i.name)
					.filter(i => (!value ? true : i.toLowerCase().includes(value.toLowerCase())))
					.map(i => ({
						name: i,
						value: i
					}));
			},
			required: true
		},
		{
			type: 'Boolean',
			name: 'text',
			description: 'Return a text file instead of an image.',
			required: false
		}
	],
	run: async ({ interaction, options, user }) => {
		await interaction.defer();
		return statsCommand(user, options.name, options.text, interaction);
	}
});
