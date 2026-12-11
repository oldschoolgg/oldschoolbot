import { CacheManager } from './CacheManager.js';
import { Ratelimit, type RatelimitConfig } from './Ratelimit.js';

const TTL = Ratelimit.TTL;

export type RatelimitType =
	| 'random_events'
	| 'global_buttons'
	| 'stats_command'
	| 'disco_inquire'
	| 'delay_member_fetch'
	| 'delay_guild_fetch'
	| 'disco_bank_search'
	| 'disco_leaderboard';

export const RATELIMITS: Record<RatelimitType, RatelimitConfig> = {
	global_buttons: { windowSeconds: 2, max: 3 },
	random_events: { windowSeconds: TTL.Hour * 3, max: 5 },
	stats_command: { windowSeconds: 5, max: 1 },
	disco_inquire: { windowSeconds: TTL.Minute * 30, max: 5 },
	delay_member_fetch: { windowSeconds: 5 * 60, max: 1 },
	delay_guild_fetch: { windowSeconds: 5 * 60, max: 1 },
	disco_bank_search: { windowSeconds: TTL.Minute * 15, max: 4 },
	disco_leaderboard: { windowSeconds: TTL.Minute * 10, max: 1 }
} as const;

global.Cache = new CacheManager();

declare global {
	var Cache: CacheManager;
}
