import { calcWhatPercent, formatOrdinal, RoboChimpBit, round, sumArr } from '@oldschoolgg/toolkit';
import type { Bank } from 'oldschooljs';
import { isDeepEqual } from 'remeda';

import type { PremiumTime, TriviaQuestion, User } from '@/prisma/clients/robochimp/client.js';
import { invalidateAutocompleteCache } from '@/discord/autocompleteCache.js';
import { BitField, BOT_TYPE, globalConfig, masteryKey } from '@/lib/constants.js';
import { getTotalCl } from '@/lib/data/Collections.js';
import { calculateMastery } from '@/lib/mastery.js';
import { MUserStats } from '@/lib/structures/MUserStats.js';

export type RobochimpUser = User & { premium_time: PremiumTime[] };
// Linked accounts share their bits, premium time and free weeks.
function mergeRoboChimpPerks(users: RobochimpUser[]): RobochimpUser[] {
	const bits = [...new Set(users.flatMap(groupUser => groupUser.bits))];
	const premiumTime = users.flatMap(groupUser => groupUser.premium_time);
	const extensionsUsed = Math.max(...users.map(groupUser => groupUser.legacy_extensions_used));
	return users.map(user => ({
		...user,
		bits,
		premium_time: premiumTime,
		legacy_extensions_used: extensionsUsed
	}));
}

export async function loadRoboChimpGroup(user: Pick<User, 'id' | 'user_group_id'>): Promise<RobochimpUser[]> {
	const users = await roboChimpClient.user.findMany({
		where: user.user_group_id ? { user_group_id: user.user_group_id } : { id: user.id },
		include: { premium_time: true }
	});
	return mergeRoboChimpPerks(users);
}

export async function getRandomTriviaQuestions(): Promise<TriviaQuestion[]> {
	if (!globalConfig.isProduction) {
		return [
			{
				id: 1,
				question: 'What is 1+1?',
				answers: ['2']
			},
			{
				id: 2,
				question: 'What is 2+2?',
				answers: ['4']
			}
		];
	}
	const random: TriviaQuestion[] = await roboChimpClient.$queryRaw`SELECT id, question, answers
FROM (
	SELECT DISTINCT ON (lower(answers[1])) id, question, answers
	FROM trivia_question
	ORDER BY lower(answers[1]), random()
) AS distinct_answers
ORDER BY random()
LIMIT 10;`;
	return random;
}

const clKey: keyof User = BOT_TYPE === 'OSB' ? 'osb_cl_percent' : 'bso_cl_percent';
const levelKey: keyof User = BOT_TYPE === 'OSB' ? 'osb_total_level' : 'bso_total_level';
const totalXPKey: keyof User = BOT_TYPE === 'OSB' ? 'osb_total_xp' : 'bso_total_xp';

export async function syncOriginalCyrSupporterBit(user: MUser, roboChimpUser: RobochimpUser) {
	if (!roboChimpUser.bits.includes(RoboChimpBit.CyrsOriginalPatrons)) return;

	if (user.bitfield.includes(BitField.OriginalCyrSupporter)) return;

	await prisma.user.update({
		where: {
			id: user.id
		},
		data: {
			bitfield: {
				push: BitField.OriginalCyrSupporter
			}
		}
	});
	invalidateAutocompleteCache(user.id);
}
export async function roboChimpSyncData(user: MUser, newCL?: Bank) {
	const id = BigInt(user.id);
	const newCLArray: number[] = (newCL ?? user.cl).itemIDs;
	const clArrayUpdateObject = {
		cl_array: newCLArray,
		cl_array_length: newCLArray.length
	} as const;

	const stats = new MUserStats(
		await prisma.userStats.upsert({
			where: {
				user_id: id
			},
			create: {
				user_id: id,
				...clArrayUpdateObject
			},
			update: {
				...clArrayUpdateObject
			}
		})
	);

	const [totalClItems, clItems] = getTotalCl(user, 'collection', stats);
	const clCompletionPercentage = round(calcWhatPercent(clItems, totalClItems), 2);
	const totalXP = sumArr(Object.values(user.skillsAsXP));

	const { totalMastery } = await calculateMastery(user, stats);

	const updateObj = {
		[clKey]: clCompletionPercentage,
		[levelKey]: user.totalLevel,
		[totalXPKey]: totalXP,
		[masteryKey]: totalMastery
	} as const;

	const newUser: RobochimpUser = await roboChimpClient.user.upsert({
		include: { premium_time: true },
		where: {
			id: BigInt(user.id)
		},
		update: updateObj,
		create: {
			id: BigInt(user.id),
			...updateObj
		}
	});

	if (!isDeepEqual(newUser.store_bitfield, user.user.store_bitfield)) {
		await user.update({ store_bitfield: newUser.store_bitfield });
	}
	await syncOriginalCyrSupporterBit(user, newUser);
	await Cache.setRoboChimpUser(newUser);
	return newUser;
}

export async function calculateOwnCLRanking(userID: string) {
	const clPercentRank = (
		await roboChimpClient.$queryRaw<{ count: number }[]>`SELECT COUNT(*)::int
FROM public.user
WHERE osb_cl_percent >= (SELECT osb_cl_percent FROM public.user WHERE id = ${BigInt(userID)});`
	)[0].count;

	return formatOrdinal(clPercentRank);
}
