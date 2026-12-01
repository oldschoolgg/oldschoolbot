import { convertLVLtoXP } from 'oldschooljs';
import { describe, expect, it } from 'vitest';

import './setup.js';

import {
	compostBinPlantNameAutoComplete,
	farmingPlantNameAutoComplete,
	farmingPreferredSeedAutoComplete,
	titheFarmBuyRewardAutoComplete
} from '@/lib/skilling/skills/farming/autocompletes.js';
import { mockMUser } from './userutil.js';

async function matchPlants(user: MUser, value: string) {
	const context = { userId: user.id, guildId: null, options: {}, value };
	const match = await farmingPlantNameAutoComplete.prepare({ ...context, getUser: async () => user });
	return match(context);
}

describe('farming autocompletes', () => {
	it('farmingPlantNameAutoComplete respects farming level and search term', async () => {
		const highLevelUser = mockMUser({
			skills_farming: convertLVLtoXP(85)
		});
		const lowLevelUser = mockMUser({
			skills_farming: convertLVLtoXP(5)
		});

		const highLevelResults = await matchPlants(highLevelUser, 'tree');
		const lowLevelResults = await matchPlants(lowLevelUser, 'tree');

		expect(highLevelResults.some(option => option.name === 'Magic tree')).toBe(true);
		expect(lowLevelResults.some(option => option.name === 'Magic tree')).toBe(false);
	});

	it('farmingPlantNameAutoComplete returns empty array when no match is found', async () => {
		const user = mockMUser({
			skills_farming: convertLVLtoXP(80)
		});

		const results = await matchPlants(user, 'no-such-plant');

		expect(results).toEqual([]);
	});

	it('titheFarmBuyRewardAutoComplete filters by name substring', async () => {
		const matching = await titheFarmBuyRewardAutoComplete({ value: 'seed' } as any);
		const nonMatching = await titheFarmBuyRewardAutoComplete({ value: 'not-a-buyable' } as any);

		expect(matching.some(option => option.name === 'Seed box')).toBe(true);
		expect(matching.every(option => option.name.toLowerCase().includes('seed'))).toBe(true);
		expect(nonMatching).toEqual([]);
	});

	it('compostBinPlantNameAutoComplete handles partial and missing input', async () => {
		const partial = await compostBinPlantNameAutoComplete({ value: 'pine' } as any);
		const empty = await compostBinPlantNameAutoComplete({ value: '' } as any);
		const none = await compostBinPlantNameAutoComplete({ value: 'not-compostable' } as any);

		expect(partial).toContainEqual({ name: 'Pineapple', value: 'Pineapple' });
		expect(empty.length).toBeGreaterThan(partial.length);
		expect(none).toEqual([]);
	});

	it('farmingPreferredSeedAutoComplete includes special options and filters by selected patch', async () => {
		const results = await farmingPreferredSeedAutoComplete({
			value: 'guam',
			rawOptions: [
				{
					name: 'set_preferred',
					options: [
						{ name: 'patch', value: 'herb' },
						{ name: 'seed', value: 'guam', focused: true }
					]
				}
			]
		} as any);

		expect(results).toContainEqual({ name: 'Guam seed (Guam)', value: 'Guam seed' });
		expect(results.some(option => option.name.includes('Oak'))).toBe(false);

		const specialOptions = await farmingPreferredSeedAutoComplete({ value: '', rawOptions: [] } as any);
		expect(specialOptions.slice(0, 2)).toEqual([
			{ name: 'highest_available', value: 'highest_available' },
			{ name: 'empty', value: 'empty' }
		]);
	});
});
