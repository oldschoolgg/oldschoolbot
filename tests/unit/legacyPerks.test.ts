import { describe, expect, test } from 'vitest';

import { legacyExtensionMessage } from '@/lib/legacyPerks.js';

describe('expired legacy perks', () => {
	test('offers a free week and counts down', () => {
		const message = legacyExtensionMessage('123', 3, 1);
		expect(message.content).toContain('Tier 2');
		expect(message.content).toContain('2 free weeks left');
		expect(message.components).toHaveLength(1);
	});

	test('uses the singular for the last free week', () => {
		expect(legacyExtensionMessage('123', 3, 2).content).toContain('1 free week left');
	});

	test('points to Patreon with no button once the free weeks are gone', () => {
		const message = legacyExtensionMessage('123', 3, 3);
		expect(message.content).toContain('patreon.com');
		expect(message.components).toBeUndefined();
	});
});
