import { stringMatches } from '@oldschoolgg/toolkit';

import { SQL } from '@/lib/rawSql.js';
import { LEADERBOARD_OVERFETCH, leaderboardEligibility } from '@/lib/util/leaderboardEligibility.js';
import { userEventsToMap } from '@/lib/util/userEvents.js';

export async function fetchMultipleCLLeaderboards(
	leaderboards: {
		ironmenOnly: boolean;
		items: Set<number>;
		resultLimit: number;
		clName: string;
	}[]
) {
	const eligibility = await leaderboardEligibility();
	const userEvents = await prisma.userEvent.findMany({
		where: {
			type: 'CLCompletion'
		},
		orderBy: {
			date: 'asc'
		}
	});
	const parsedLeaderboards = leaderboards.map(l => {
		const userEventMap = userEventsToMap(
			userEvents.filter(e => e.collection_log_name && stringMatches(e.collection_log_name, l.clName))
		);
		return {
			...l,
			userEventMap
		};
	});

	const results = await prisma.$transaction([
		...parsedLeaderboards.map(({ items, userEventMap, ironmenOnly, resultLimit }) => {
			const SQL_ITEMS = `ARRAY[${Array.from(items)
				.map(i => `${i}`)
				.join(', ')}]`;
			const userIds = Array.from(userEventMap.keys());
			const userIdsList = userIds.length > 0 ? userIds.map(i => `'${i}'`).join(', ') : 'NULL';

			const query = `
SELECT id, qty, full_name
FROM (
    	SELECT u.id, CARDINALITY(cl_array & ${SQL_ITEMS}) AS qty, ${SQL.SELECT_FULL_NAME}
    	FROM users u
		${SQL.LEFT_JOIN_BADGES}
    	WHERE (cl_array && ${SQL_ITEMS}
		${ironmenOnly ? 'AND "u"."minion.ironman" = true' : ''}) ${userIds.length > 0 ? `OR u.id IN (${userIdsList})` : ''}
		${SQL.GROUP_BY_U_ID}
	) AS subquery
ORDER BY qty DESC
LIMIT ${resultLimit * LEADERBOARD_OVERFETCH};
`;
			return prisma.$queryRawUnsafe<{ id: string; qty: number }[]>(query);
		})
	]);

	return results.map((res, index) => {
		const src = parsedLeaderboards[index];

		const users = res
			.filter(user => eligibility.includes(user.id))
			.sort((a, b) => {
				const valueDifference = b.qty - a.qty;
				if (valueDifference !== 0) {
					return valueDifference;
				}
				const dateA = src.userEventMap.get(a.id);
				const dateB = src.userEventMap.get(b.id);
				if (dateA && dateB) {
					return dateA - dateB;
				}
				if (dateA) {
					return -1;
				}
				if (dateB) {
					return 1;
				}
				return 0;
			})
			.filter(i => i.qty > 0)
			.slice(0, src.resultLimit);

		return {
			...src,
			users
		};
	});
}

export async function fetchCLLeaderboard({
	ironmenOnly,
	items,
	resultLimit,
	clName
}: {
	ironmenOnly: boolean;
	items: Set<number>;
	resultLimit: number;
	method?: 'cl_array';
	clName: string;
}) {
	const start = performance.now();
	const result = await fetchMultipleCLLeaderboards([{ ironmenOnly, items, resultLimit, clName }]);
	const end = performance.now();
	Logging.logPerf({
		duration: end - start,
		text: `CLLeaderBoard.${clName}`,
		collection_log: clName,
		total_items: items.size
	});
	return result[0];
}

export async function fetchTameCLLeaderboard({ items, resultLimit }: { items: Set<number>; resultLimit: number }) {
	const itemIdsStr = Array.from(items)
		.map(i => `'${i}'`)
		.join(', ');
	const users = (
		await prisma.$queryRawUnsafe<{ user_id: string; qty: number }[]>(`
SELECT user_id::text, (cardinality(u.cl_keys) - u.inverse_length) as qty
				  FROM (
  SELECT array(SELECT * FROM jsonb_object_keys("tame_cl_bank")) "cl_keys",
				user_id, "tame_cl_bank",
			    cardinality(array(SELECT * FROM jsonb_object_keys("tame_cl_bank" - array[${itemIdsStr}]))) "inverse_length"
  FROM user_stats
  WHERE "tame_cl_bank" ?| array[${itemIdsStr}]
) u
ORDER BY qty DESC
LIMIT ${resultLimit};
`)
	).filter(i => i.qty > 0);
	return users;
}
