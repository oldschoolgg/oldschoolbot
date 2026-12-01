import { describe, test } from 'vitest';

import { dataPoints } from '../../src/mahoji/lib/abstracted_commands/statCommand.js';
import { createTestUser, mockClient } from './util.js';

describe('Datapoints', async () => {
	await mockClient();

	test('Data points', async () => {
		const user = await createTestUser();
		const perkTier = await user.fetchPerkTier();
		const stats = await global.prisma!.userStats.upsert({
			where: { user_id: BigInt(user.id) },
			create: { user_id: BigInt(user.id) },
			update: {}
		});
		for (const a of dataPoints) {
			try {
				await a.run(user, stats!, perkTier);
			} catch (err) {
				throw new Error(`Error running ${a.name}: ${err}`);
			}
		}
	});
});
