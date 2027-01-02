import { MockedRedis, RedisKeys } from '@oldschoolgg/util';
import { Redis } from 'ioredis';

import { globalConfig } from '@/constants.js';

function makeRedis() {
	if (globalConfig.isProduction) {
		return new Redis();
	} else {
		try {
			const redis = new Redis({ reconnectOnError: () => false });
			redis.on('error', () => {
				redis.disconnect();
				return new MockedRedis() as any as Redis;
			});
			return redis;
		} catch {
			return new MockedRedis() as any as Redis;
		}
	}
}

export const redis: Redis = makeRedis();

/** Makes both bots reload perks from the database on their next command. */
export async function invalidatePerkCaches(userIDs: readonly bigint[]) {
	if (userIDs.length === 0) return;
	await redis.del(
		...userIDs.flatMap(id => [
			RedisKeys.RoboChimpUser(id),
			RedisKeys.OSB.PerkTier(id.toString()),
			RedisKeys.BSO.PerkTier(id.toString())
		])
	);
}
