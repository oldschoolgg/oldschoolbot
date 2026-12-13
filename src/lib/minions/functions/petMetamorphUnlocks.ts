import { Bank, type ItemBank } from 'oldschooljs';

import { riftGuardianIds } from '@/lib/skilling/skills/runecraft.js';

export async function fetchPetMetamorphUnlocks(user: MUser) {
	const stats = await prisma.userStats.findUnique({
		where: { user_id: BigInt(user.id) },
		select: { metamorph_unlocks: true }
	});
	return new Bank(stats?.metamorph_unlocks as ItemBank | undefined);
}

export function getRiftGuardianUnlocks(unlocks: Bank, guardian: number): boolean;
export function getRiftGuardianUnlocks(unlocks: Bank): number[];
export function getRiftGuardianUnlocks(user: MUser, guardian: number): Promise<boolean>;
export function getRiftGuardianUnlocks(user: MUser): Promise<number[]>;
export function getRiftGuardianUnlocks(userOrUnlocks: MUser | Bank, guardian?: number) {
	const check = (unlocks: Bank) =>
		guardian === undefined
			? riftGuardianIds.filter(id => unlocks.has(id))
			: riftGuardianIds.includes(guardian) && unlocks.has(guardian);
	return userOrUnlocks instanceof Bank ? check(userOrUnlocks) : fetchPetMetamorphUnlocks(userOrUnlocks).then(check);
}

export async function getRiftGuardianUnlockQueries(user: MUser, guardian: number) {
	if (await getRiftGuardianUnlocks(user, guardian)) return [];
	const guardianKey = String(guardian);
	return [
		prisma.$executeRaw`
			INSERT INTO user_stats (user_id, metamorph_unlocks)
			VALUES (${BigInt(user.id)}, jsonb_build_object(${guardianKey}::text, 1))
			ON CONFLICT (user_id) DO UPDATE
			SET metamorph_unlocks = user_stats.metamorph_unlocks || EXCLUDED.metamorph_unlocks
			WHERE COALESCE((user_stats.metamorph_unlocks->>${guardianKey}::text)::int, 0) < 1
		`
	];
}
