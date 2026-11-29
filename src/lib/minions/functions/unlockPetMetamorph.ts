import { Bank, type ItemBank, Items } from 'oldschooljs';

import { getPetVariation } from '@/lib/petVariations.js';
import { fetchUserStats } from '@/lib/util/fetchUserStats.js';
import type { TransactItemsArgs } from '@/lib/util/transactItemsFromBank.js';

export function recordPetMetamorphUnlock(userId: string, itemId: number, quantity: number) {
	const itemKey = String(itemId);
	return prisma.$executeRaw`
		INSERT INTO user_stats (user_id, metamorph_unlocks)
		VALUES (${BigInt(userId)}, jsonb_build_object(${itemKey}::text, ${quantity}::int))
		ON CONFLICT (user_id) DO UPDATE
		SET metamorph_unlocks = add_item_to_bank(user_stats.metamorph_unlocks, ${itemKey}, ${quantity}::int)
	`;
}

export async function fetchPetMetamorphUnlocks(user: MUser) {
	const stats = await prisma.userStats.findUnique({
		where: { user_id: BigInt(user.id) },
		select: { metamorph_unlocks: true }
	});
	return new Bank(stats?.metamorph_unlocks as ItemBank | undefined);
}

export async function changePetMetamorph(
	user: MUser,
	petId: number,
	cost?: Bank,
	options?: { rolledRare: boolean; otherQueries: TransactItemsArgs['otherQueries'] }
) {
	const form = getPetVariation(petId)?.metamorphs.find(form => form.pet === petId);
	const collectionLog =
		options?.rolledRare || (form?.addToCollectionLog && !user.cl.has(petId)) ? new Bank().add(petId) : undefined;
	if (cost || collectionLog || options?.otherQueries) {
		await user.transactItems({
			itemsToRemove: cost,
			otherUpdates: { minion_equippedPet: petId },
			collectionLog,
			otherQueries: options?.otherQueries
		});
	} else {
		await user.update({ minion_equippedPet: petId });
	}
}

export async function unlockPetMetamorph(
	user: MUser,
	currentPetId: number,
	unlockItem: number,
	targetPetId?: number,
	morphCost?: Bank
) {
	await user.sync();
	const variation = getPetVariation(currentPetId);
	if (!variation || user.user.minion_equippedPet !== currentPetId) {
		return { message: 'Your equipped pet changed. Run the command again.' };
	}

	const forms = variation.metamorphs.filter(form => form.requires === unlockItem);
	if (forms.length === 0 || (targetPetId !== undefined && !forms.some(form => form.pet === targetPetId))) {
		return { message: 'That item cannot unlock this pet form.' };
	}

	const stats = await fetchUserStats(user.id);
	const previousUnlocks = stats.metamorph_unlocks as ItemBank;
	const unlocks = new Bank(previousUnlocks);
	if (unlocks.has(unlockItem)) {
		return { message: 'You have already unlocked these pet forms.' };
	}

	const unlockCost = new Bank().add(unlockItem);
	if (!user.bank.has(unlockCost)) return { message: `You need ${unlockCost} to unlock this pet form.` };

	const totalCost = new Bank(morphCost).add(unlockCost);
	if (!user.bankWithGP.has(totalCost)) return { message: `You need ${totalCost} to change your pet.` };

	// /use can unlock paid forms without paying to equip one.
	const petId = targetPetId ?? forms.find(form => form.cost === undefined)?.pet;
	unlocks.add(unlockItem);
	await user.transactItems({
		itemsToRemove: totalCost,
		otherUpdates: petId === undefined ? undefined : { minion_equippedPet: petId },
		collectionLog: petId === undefined ? false : new Bank().add(petId),
		otherQueries: [
			prisma.userStats.update({
				where: { user_id: BigInt(user.id), metamorph_unlocks: { equals: previousUnlocks } },
				data: { metamorph_unlocks: unlocks.toJSON() },
				select: { user_id: true }
			})
		]
	});

	const formNames = forms.map(form => Items.getOrThrow(form.pet).name).join(', ');
	const collectionLogMessage =
		petId === undefined ? '' : ` You added ${Items.getOrThrow(petId).name} to your collection log.`;
	return {
		message: `You used ${Items.getOrThrow(unlockItem).name} to unlock ${formNames}.${collectionLogMessage}`,
		petId
	};
}
