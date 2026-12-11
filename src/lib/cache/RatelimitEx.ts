import { Ratelimit, type RatelimitConfig, type RatelimitResult } from './Ratelimit.js';

export type RatelimitExConfig = RatelimitConfig & {
	limitHandler?: (options: {
		user: MUser | string;
		ttl: number;
		config: RatelimitExConfig;
		interaction?: MInteraction;
	}) =>
		| boolean
		| void
		| { bypass: boolean; reset?: boolean }
		| Promise<boolean | void | { bypass: boolean; reset?: boolean }>;
};

export class RatelimitEx extends Ratelimit {
	async tryRatelimit(
		key: string,
		config: RatelimitExConfig,
		user: MUser | string,
		interaction?: MInteraction
	): Promise<RatelimitResult> {
		const result = await this.checkWindow(key, config);
		if (result.success) return result;

		const decision = await config.limitHandler?.({ user, ttl: result.timeRemainingMs, config, interaction });
		const bypass = typeof decision === 'object' ? decision.bypass : decision === true;
		if (typeof decision === 'object' && decision.reset) {
			await this.resetWindow(key, config, result.expiresAt, bypass);
		}
		return bypass ? { success: true } : { success: false, timeRemainingMs: result.timeRemainingMs };
	}
}
