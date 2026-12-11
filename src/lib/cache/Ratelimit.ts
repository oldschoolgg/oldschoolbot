import { Time } from '@oldschoolgg/toolkit';
import type { Redis } from 'ioredis';

export type RatelimitConfig = {
	windowSeconds: number;
	max: number;
};

export type RatelimitResult = { success: true } | { success: false; timeRemainingMs: number };

export class Ratelimit {
	static readonly TTL = {
		Minute: Time.Minute / Time.Second,
		Hour: Time.Hour / Time.Second,
		Day: Time.Day / Time.Second
	} as const;

	constructor(private readonly client: Redis) {}

	async check(key: string, config: RatelimitConfig): Promise<RatelimitResult> {
		const count = await this.client.incr(key);
		if (count === 1) await this.client.expire(key, config.windowSeconds);
		if (count <= config.max) return { success: true };

		let ttl = await this.client.pttl(key);
		if (ttl < 0) {
			await this.client.pexpire(key, config.windowSeconds * 1000);
			ttl = config.windowSeconds * 1000;
		}
		return { success: false, timeRemainingMs: ttl };
	}

	async getTTL(key: string): Promise<number> {
		const ttl = await this.client.ttl(key);
		return ttl < 0 ? 0 : ttl;
	}

	async reset(key: string): Promise<void> {
		await this.client.del(key);
	}
}
