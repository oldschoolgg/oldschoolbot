import { Bank, itemID, resolveItems } from 'oldschooljs';
import { expect, test } from 'vitest';

import { maxMageGear, maxMeleeGear, maxRangeGear } from '../../../src/lib/data/cox.js';
import { raidCommand } from '../../../src/mahoji/commands/raid.js';
import { mockClient, mockUser } from '../util.js';

test('CoX ', async () => {
	await mockClient();

	const user = await mockUser({
		rangeGear: resolveItems(['Venator bow']),
		rangeLevel: 70,
		venatorBowCharges: 1000,
		slayerLevel: 70
	});
	await user.max();
	await user.update({
		tum_shadow_charges: 10000,
		scythe_of_vitur_charges: 100
	});
	await user.updateGear([
		{ setup: 'mage', gear: maxMageGear.raw() },
		{ setup: 'melee', gear: maxMeleeGear.raw() },
		{
			setup: 'range',
			gear: {
				...maxRangeGear.raw(),
				ammo: {
					item: itemID('Dragon arrow'),
					quantity: 10000
				}
			}
		}
	]);
	await user.setBank(
		new Bank()
			.add('Shark', 10000)
			.add('Stamina potion(4)', 10000)
			.add('Super restore(4)', 10000)
			.add('Saradomin brew(4)', 10000)
	);
	await user.equip('melee', resolveItems(['Scythe of vitur']));
	const res = await user.runCmdAndTrip(raidCommand, {
		cox: {
			start: {
				type: 'solo',
				max_team_size: 5
			}
		}
	});
	expect(res.commandResult).toContain('doing a Chambers of Xeric raid');
	expect(res.commandResult).toMatch(
		/[Tt]he total trip will take (?:in \d+ (?:seconds?|minutes?|hours?|days?)|<t:\d+:R>)/
	);
	expect(user.bank.amount('Scythe of vitur (uncharged)')).toBe(1);
	expect(user.bank.amount('Scythe of vitur')).toBe(0);
	expect(user.gear.melee.get('weapon')?.item).toBeUndefined();
	expect(user.allItemsOwned.amount('Scythe of vitur (uncharged)')).toBe(1);
	expect(user.allItemsOwned.amount('Scythe of vitur')).toBe(0);
});
