import { Time } from '@oldschoolgg/toolkit';
import { MockedRedis } from '@oldschoolgg/util';
import { Mutex } from 'async-mutex';
import type { Redis } from 'ioredis';

export type RatelimitConfig = {
	windowSeconds: number;
	max: number;
};

export type RatelimitResult = { success: true } | { success: false; timeRemainingMs: number };

type FailedCheck = { success: false; timeRemainingMs: number; expiresAt: number };

// Redis serializes each script, so incrementing, expiration, and conditional resets are atomic.
const CHECK_SCRIPT = `
local count = redis.call('INCR', KEYS[1])
local ttl = redis.call('PTTL', KEYS[1])
if ttl < 0 then
  redis.call('PEXPIRE', KEYS[1], ARGV[1])
  ttl = tonumber(ARGV[1])
end
local now = redis.call('TIME')
return {count, ttl, now[1] * 1000 + math.floor(now[2] / 1000) + ttl}
`;

const RESET_WINDOW_SCRIPT = `
local ttl = redis.call('PTTL', KEYS[1])
local now = redis.call('TIME')
local expiresAt = now[1] * 1000 + math.floor(now[2] / 1000) + ttl
local sameWindow = ttl >= 0 and math.abs(expiresAt - tonumber(ARGV[1])) <= 2
if sameWindow then redis.call('DEL', KEYS[1]) end
if ARGV[2] == '1' then
  local count = redis.call('INCR', KEYS[1])
  if count == 1 or redis.call('PTTL', KEYS[1]) < 0 then
    redis.call('PEXPIRE', KEYS[1], ARGV[3])
  end
end
`;

const mockMutexes = new WeakMap<MockedRedis, Mutex>();

export class Ratelimit {
	static readonly TTL = {
		Minute: Time.Minute / Time.Second,
		Hour: Time.Hour / Time.Second,
		Day: Time.Day / Time.Second
	} as const;

	constructor(private readonly getClient: () => Redis) {}

	private mockMutex(client: MockedRedis): Mutex {
		let mutex = mockMutexes.get(client);
		if (!mutex) {
			mutex = new Mutex();
			mockMutexes.set(client, mutex);
		}
		return mutex;
	}

	protected async checkWindow(key: string, config: RatelimitConfig): Promise<{ success: true } | FailedCheck> {
		const client = this.getClient();
		const windowMs = config.windowSeconds * 1000;
		let count: number;
		let ttl: number;
		let expiresAt: number;
		if (client instanceof MockedRedis) {
			[count, ttl, expiresAt] = await this.mockMutex(client).runExclusive(async () => {
				const mockCount = await client.incr(key);
				let mockTTL = await client.pttl(key);
				if (mockTTL < 0) {
					await client.pexpire(key, windowMs);
					mockTTL = windowMs;
				}
				return [mockCount, mockTTL, Date.now() + mockTTL];
			});
		} else {
			[count, ttl, expiresAt] = (await client.eval(CHECK_SCRIPT, 1, key, windowMs)) as [number, number, number];
		}
		return count <= config.max ? { success: true } : { success: false, timeRemainingMs: ttl, expiresAt };
	}

	async check(key: string, config: RatelimitConfig): Promise<RatelimitResult> {
		const result = await this.checkWindow(key, config);
		return result.success ? result : { success: false, timeRemainingMs: result.timeRemainingMs };
	}

	protected async resetWindow(
		key: string,
		config: RatelimitConfig,
		expiresAt: number,
		bypass: boolean
	): Promise<void> {
		const client = this.getClient();
		const windowMs = config.windowSeconds * 1000;
		if (client instanceof MockedRedis) {
			await this.mockMutex(client).runExclusive(async () => {
				const ttl = await client.pttl(key);
				if (ttl >= 0 && Math.abs(Date.now() + ttl - expiresAt) <= 2) await client.del(key);
				if (bypass) {
					const count = await client.incr(key);
					if (count === 1 || (await client.pttl(key)) < 0) await client.pexpire(key, windowMs);
				}
			});
		} else {
			await client.eval(RESET_WINDOW_SCRIPT, 1, key, expiresAt, bypass ? 1 : 0, windowMs);
		}
	}

	async getTTL(key: string): Promise<number> {
		const ttl = await this.getClient().ttl(key);
		return ttl < 0 ? 0 : ttl;
	}

	async reset(key: string): Promise<void> {
		await this.getClient().del(key);
	}
}
