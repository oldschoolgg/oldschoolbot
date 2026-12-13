import { Bank, EMonster, Monsters } from 'oldschooljs';
import { expect, test } from 'vitest';

import { minionKCommand } from '../../src/mahoji/commands/k.js';
import { createTestUser, mockClient } from './util.js';

test('Killing Men', async () => {
	await mockClient();
	const user = await createTestUser();
	const startingBank = new Bank().add('Shark', 1_000_000);
	await user.addItemsToBank({ items: startingBank });
	await user.max();
	await user.runCmdAndTrip(minionKCommand, {
		name: 'general graardor'
	});

	expect(user.bank.amount('Shark')).toBeLessThan(1_000_000);

	expect(
		await global.prisma!.xPGain.count({
			where: {
				user_id: BigInt(user.id)
			}
		})
	).toBeGreaterThan(0);
});

test('Yama uses its activity and awards KC on return', async () => {
	await mockClient();
	const user = await createTestUser();
	await user.max();
	await user.setQP(200);
	await user.addItemsToBank({
		items: new Bank()
			.add('Purging staff')
			.add('Emberlight')
			.add('Shark', 10000)
			.add('Cosmic rune', 10000)
			.add('Soul rune', 10000)
			.add('Fire rune', 10000)
			.add('Saradomin brew(4)', 1000)
			.add('Super restore(4)', 1000)
			.add('Super combat potion(4)', 1000)
	});
	await user.incrementKC(EMonster.YAMA, 10000);
	expect(Monsters.Yama.id).toBe(14176);
	expect(Monsters.Yama.data.hitpoints).toBe(2500);
	const commandResult = await user.runCommand(minionKCommand, { name: 'yama', quantity: 1 });
	expect(commandResult).toContain('now killing 1x Yama');
	const activity = await prisma.activity.findFirstOrThrow({ where: { user_id: BigInt(user.id), completed: false } });
	expect(activity.type).toBe('Yama');
	const data = activity.data as { teamMembers: { deathChance: number }[] };
	data.teamMembers[0].deathChance = 0;
	await prisma.activity.update({ where: { id: activity.id }, data: { data } });
	await user.runActivity();
	expect(await user.getKC(EMonster.YAMA)).toBe(10001);
});
