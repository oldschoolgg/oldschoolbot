import { z } from 'zod';

const extraSettings = z
	.object({
		tradeEnableEmbed: z.boolean().default(false),
		tradeMaxPull: z.number().int().positive().default(70),
		tradeTimeout: z.number().int().positive().default(15),
		tradeEmbedTimeout: z.number().int().positive().default(25),
		tradeAllowAll: z.boolean().default(false),
		admFancyRates: z
			.boolean()
			.nullish()
			.transform(value => value ?? true),
		return_ephemeral: z.enum(['default', 'explicit']).default('default'),
		edit_reply: z.enum(['edit', 'noedit']).default('edit'),
		return_behavior: z.enum(['prefer_webhooks', 'prefer_followUps']).default('prefer_followUps'),
		metamorph_random_default: z
			.union([z.enum(['buttons', 'default', 'random']), z.literal([1, 0]), z.boolean()])
			.default('random')
	})
	.strict();

export const ZExtraSettings = z.preprocess(value => {
	if (value && typeof value === 'object' && 'slotTable' in value) {
		const { slotTable: _legacySlotsSetting, ...settings } = value;
		return settings;
	}
	return value;
}, extraSettings);

export type IExtraSettings = z.infer<typeof ZExtraSettings>;
