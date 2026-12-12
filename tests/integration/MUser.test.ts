import { GLOBAL_BSO_XP_MULTIPLIER } from '@/lib/bso/bsoConstants.js';

import { objectEntries, PerkTier, Time, UserError } from '@oldschoolgg/toolkit';
import { randArrItem, randInt } from 'node-rng';
import { Bank, convertLVLtoXP, convertXPtoLVL } from 'oldschooljs';
import { describe, expect, test, vi } from 'vitest';

import { activity_type_enum } from '@/prisma/main.js';
import { ClueTiers } from '../../src/lib/clues/clueTiers.js';
import { assert } from '../../src/lib/util/logError.js';
import { claimCommand } from '../../src/mahoji/commands/claim.js';
import { createTestUser, mockClient, mockedId } from './util.js';

async function stressTest(userID: string) {
	const user = await mUserFetch(userID);
	const currentBank = user.bank;
	const currentGP = user.GP;
	const gpBank = new Bank().add('Coins', currentGP);
	async function assertGP(amnt: number) {
		await user.sync();
		assert(Number(user.GP) === amnt, `1 GP should match ${amnt} === ${Number(user.GP)}`);
	}
	async function assertBankMatches() {
		const currentBank = user.bank.clone();
		await user.sync();
		const mahojiBank = user.bank;
		assert(mahojiBank.equals(currentBank), 'Mahoji bank should match');
		assert(mahojiBank.equals(currentBank), `Updated bank should match: ${mahojiBank.difference(currentBank)}`);
		assert(currentGP === Number(user.GP), `2 GP should match ${currentGP} === ${Number(user.GP)}`);
	}

	await user.sync();
	const currentCL = user.cl.clone();

	await assertBankMatches();

	await user.transactItems({ itemsToRemove: currentBank, filterLoot: false });
	await user.transactItems({ itemsToAdd: currentBank, filterLoot: false });
	await assertBankMatches();
	await user.removeItemsFromBank(currentBank);
	await assertGP(currentGP);
	await user.addItemsToBank({ items: currentBank, filterLoot: false });
	await assertGP(currentGP);
	await user.removeItemsFromBank(currentBank);
	await user.addItemsToBank({ items: currentBank, filterLoot: false });
	await assertBankMatches();

	await assertGP(currentGP);
	await user.transactItems({ itemsToRemove: gpBank, filterLoot: false });
	await assertGP(0);
	await user.transactItems({ itemsToAdd: gpBank, filterLoot: false });
	await assertBankMatches();
	await assertGP(currentGP);

	// Adding and removing at same time
	const everything = currentBank.clone().add(gpBank);
	await user.transactItems({ itemsToRemove: everything, itemsToAdd: everything, filterLoot: false });
	await assertBankMatches();

	// Collection Log
	const clBankChange = new Bank().add('Coins').add('Twisted bow').freeze();
	await user.sync();
	assert(currentCL.equals(user.cl));
	const { previousCL, newCL } = await user.transactItems({
		itemsToAdd: clBankChange,
		collectionLog: true,
		filterLoot: false
	});
	assert(newCL.equals(currentCL.clone().add(clBankChange)), 'Should match 2');
	assert(previousCL.equals(currentCL), 'Should match 3');
	await user.removeItemsFromBank(clBankChange);

	await assertBankMatches();
	await assertGP(currentGP);

	const specialRemoveBank = new Bank().add('Egg').add('Twisted bow', 100);
	await user.addItemsToBank({ items: specialRemoveBank });
	await user.specialRemoveItems(specialRemoveBank);
}

describe('MUser', () => {
	test('queued user errors reach the command and are logged as debug', async () => {
		await mockClient();
		const user = await createTestUser();
		await prisma.user.update({ where: { id: user.id }, data: { member_claimed_christmas_2026: true } });
		vi.spyOn(user, 'fetchPerkTier').mockResolvedValue(PerkTier.Five);
		const message = 'You need Cyr Tier 3+ or you already claimed it.';
		expect(await user.runCommand(claimCommand, { name: 'Claim Patreon Bonus' })).toEqual({ content: message });
		await vi.waitFor(async () => {
			const logs = await prisma.systemLogs.findMany({ where: { msg: message } });
			expect(logs).toHaveLength(1);
			expect(logs[0].type).toBe('DEBUG');
		});
	});

	test('missing items reject with a user error', async () => {
		const user = await createTestUser();
		await expect(user.removeItemsFromBank(new Bank().add('Raw tuna', 2))).rejects.toThrow(UserError);
		await expect(user.removeItemsFromBank(new Bank().add('Raw tuna', 2))).rejects.toThrow('Missing: 2x Raw tuna');
	});
	test('mUserFetch applies updates when creating a user', async () => {
		const user = await mUserFetch(mockedId(), { username: 'FreshUser' });
		expect(user.username).toBe('FreshUser');

		const refetchedUser = await mUserFetch(user.id);
		expect(refetchedUser.username).toBe('FreshUser');
	});

	test('Should pass stress test', async () => {
		const firstUser = await createTestUser();
		const secondUser = await createTestUser();
		await Promise.all([stressTest(firstUser.id), stressTest(secondUser.id)]);
	});

	test('Should add XP', async () => {
		const user = await createTestUser();
		expect(user.skillsAsLevels.agility).toEqual(1);
		const result = await user.addXP({ skillName: 'agility', amount: 1000 });
		expect(user.skillsAsLevels.agility).toEqual(20);
		const xpMultiplied = 1000 * GLOBAL_BSO_XP_MULTIPLIER;
		expect(result).toEqual(`You received ${xpMultiplied.toLocaleString()} <:agility:630911040355565568> XP.
**Congratulations! Your Agility level is now 20** 🎉`);
		const xpAdded = await global.prisma!.xPGain.findMany({
			where: {
				user_id: BigInt(user.id),
				skill: 'agility',
				xp: xpMultiplied
			}
		});
		expect(xpAdded.length).toEqual(1);
		expect(xpAdded[0].xp).toEqual(xpMultiplied);
	});

	test('skillsAsLevels/skillsAsXP', async () => {
		const user = await createTestUser();
		for (const [key, val] of objectEntries(user.skillsAsLevels)) {
			const expectedVal = key === 'hitpoints' ? 10 : 1;
			expect(val).toEqual(expectedVal);
		}
		for (const [key, val] of objectEntries(user.skillsAsXP)) {
			const expectedVal = key === 'hitpoints' ? convertLVLtoXP(10) : convertLVLtoXP(1);
			expect(val).toEqual(expectedVal);
		}

		const xpToAdd = convertLVLtoXP(50);
		const expectedXP = xpToAdd * GLOBAL_BSO_XP_MULTIPLIER;
		const expectedLevel = convertXPtoLVL(expectedXP);
		await user.addXP({ skillName: 'agility', amount: xpToAdd });
		await user.addXP({ skillName: 'attack', amount: xpToAdd });

		expect(user.skillsAsLevels.agility).toEqual(expectedLevel);
		expect(user.skillsAsLevels.attack).toEqual(expectedLevel);
		expect(user.skillsAsXP.agility).toEqual(expectedXP);
		expect(user.skillsAsXP.attack).toEqual(expectedXP);
	});

	test('addItemsToCollectionLog', async () => {
		const user = await createTestUser();
		const loot = new Bank().add('Coal', 73);
		{
			const previousCL = await user.fetchCL();
			await user.addItemsToCollectionLog({ itemsToAdd: loot });
			const newCL = await user.fetchCL();
			expect(newCL.equals(loot)).toEqual(true);
			expect(previousCL.equals(new Bank())).toEqual(true);
		}

		{
			const previousCL = await user.fetchCL();
			await user.addItemsToCollectionLog({ itemsToAdd: loot });
			const newCL = await user.fetchCL();
			expect(newCL.equals(loot.clone().multiply(2))).toEqual(true);
			expect(previousCL.equals(loot)).toEqual(true);
		}
	});

	test('calcActualClues', async () => {
		const user = await createTestUser();
		const clues = [];
		for (let i = 0; i < 100; i++) {
			const tier = randArrItem(ClueTiers)!;
			clues.push({
				user_id: BigInt(user.id),
				start_date: new Date(Date.now() - Time.Hour),
				duration: Time.Hour,
				finish_date: new Date(),
				completed: true,
				type: activity_type_enum.ClueCompletion,
				channel_id: BigInt(1),
				group_activity: false,
				data: {
					userID: user.id,
					ci: tier.id,
					q: randInt(1, 10)
				}
			});
		}
		await prisma.activity.createMany({
			data: clues
		});
		await user.calcActualClues();
	});
});
