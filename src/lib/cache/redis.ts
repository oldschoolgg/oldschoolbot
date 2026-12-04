import type { MegaDuckLocation } from '@/lib/bso/megaDuck.js';

import { PermissionFlags } from '@oldschoolgg/discord';
import {
	type IChannel,
	type IEmoji,
	type IGuild,
	type IMember,
	type IRole,
	type IWebhook,
	type IWebhookPermissions,
	ZMember,
	ZRole,
	ZWebhook,
	ZWebhookPermissions
} from '@oldschoolgg/schemas';
import { cleanUsername, Time } from '@oldschoolgg/toolkit';
import { isValidDiscordSnowflake, MockedRedis, RedisKeys } from '@oldschoolgg/util';
import { Mutex } from 'async-mutex';
import { Redis } from 'ioredis';

import type { Guild, Prisma } from '@/prisma/main.js';
import { BitField, BOT_TYPE, globalConfig } from '@/lib/constants.js';
import type { RobochimpUser } from '@/lib/roboChimp.js';
import { type IExtraSettings, ZExtraSettings } from '@/lib/settings/extraSettings.js';
import { type StaffGrants, ZStaffGrants } from '@/lib/staffBestow.js';
import { makeBadgeString } from '@/lib/util/makeBadgeString.js';

type LockStatus = 'locked' | 'unlocked';

const TTL = {
	Minute: Time.Minute / Time.Second,
	Hour: Time.Hour / Time.Second,
	Day: Time.Day / Time.Second
};

type RatelimitConfig = {
	windowSeconds: number;
	max: number;
};

type RatelimitType =
	| 'random_events'
	| 'global_buttons'
	| 'stats_command'
	| 'disco_inquire'
	| 'delay_member_fetch'
	| 'delay_guild_fetch'
	| 'disco_bank_search'
	| 'disco_leaderboard';

const RATELIMITS: Record<RatelimitType, RatelimitConfig> = {
	global_buttons: { windowSeconds: 2, max: 3 },
	random_events: { windowSeconds: TTL.Hour * 3, max: 5 },
	stats_command: { windowSeconds: 5, max: 1 },
	disco_inquire: { windowSeconds: TTL.Minute * 30, max: 5 },
	delay_member_fetch: { windowSeconds: 5 * 60, max: 1 },
	delay_guild_fetch: { windowSeconds: 5 * 60, max: 1 },
	disco_bank_search: { windowSeconds: TTL.Minute * 15, max: 4 },
	disco_leaderboard: { windowSeconds: TTL.Minute * 10, max: 1 }
} as const;

const BotKeys = RedisKeys[BOT_TYPE];
const ROBOCHIMP_USER_CACHE_TTL_SECONDS = TTL.Minute * 5;
const roboChimpBigIntFields = [
	'id',
	'migrated_user_id',
	'osb_total_xp',
	'bso_total_xp',
	'premium_balance_expiry_date',
	'last_patreon_gift'
] as const;
type CachedGuildSettings = Pick<
	Guild,
	'id' | 'disabledCommands' | 'petchannel' | 'staffOnlyChannels' | 'bingoAdminRole'
>;
type CachedGuild = IGuild & { bingo_admin_role: string | null; bingo_role_version: string };
type CachedMember = IMember & { bingo_role_version?: string };
type GuildSettingsUpdate = Partial<{
	bingo_admin_role: string | null;
	disabled_commands: string[];
	petchannel: string | null;
	staff_only_channels: string[];
	mega_duck_location: MegaDuckLocation | Prisma.InputJsonValue;
}>;

class CacheManager {
	private client: Redis;
	private readonly christmasSnowTotalKey = `${BOT_TYPE}:christmas_2026:total_snow`;
	private disabledCommandsMutex = new Mutex();
	private readyPromise = Promise.withResolvers<void>();

	async waitTillReady() {
		return this.readyPromise;
	}
	async getChristmasSnowTotal(): Promise<number | null> {
		const value = await this.client.get(this.christmasSnowTotalKey);
		return value === null ? null : Number(value);
	}
	async addChristmasSnowTotal(qty: number): Promise<number> {
		return this.client.incrby(this.christmasSnowTotalKey, qty);
	}
	constructor() {
		if (globalConfig.isProduction) {
			this.client = new Redis();
			this.client.on('ready', () => this.readyPromise.resolve());
		} else {
			try {
				const host: string = process.env.REDIS_HOST ?? 'localhost';
				const port: number = Number(process.env.REDIS_PORT ?? 6379);
				const redis = new Redis({ host, port });
				redis.on('error', () => {
					redis.disconnect();
					this.client = new MockedRedis() as any as Redis;
					this.readyPromise.resolve();
				});
				redis.on('ready', () => this.readyPromise.resolve());
				this.client = redis;
			} catch {
				this.client = new MockedRedis() as any as Redis;
				this.readyPromise.resolve();
			}
		}
	}

	private async setString(key: string, value: string, ttlSeconds: number) {
		await this.client.set(key, value, 'EX', ttlSeconds);
	}

	private async setJson(key: string, value: object) {
		await this.client.set(key, JSON.stringify(value));
	}

	private async setJsonWithTTL(key: string, value: object, ttlSeconds: number) {
		await this.client.set(key, JSON.stringify(value), 'EX', ttlSeconds);
	}

	private async getJson<T = unknown>(key: string): Promise<T | null> {
		const raw = await this.client.get(key);
		return raw ? JSON.parse(raw) : null;
	}

	private deserializeRoboChimpUser(user: RobochimpUser): RobochimpUser {
		const result = { ...user } as Record<string, unknown>;
		for (const field of roboChimpBigIntFields) {
			if (typeof result[field] === 'string') result[field] = BigInt(result[field]);
		}
		return result as unknown as RobochimpUser;
	}

	private async getString(key: string): Promise<string | null> {
		return this.client.get(key);
	}

	private async bulkSet<T>(items: T[], getKey: (x: T) => string): Promise<void> {
		const pipeline = this.client.pipeline();
		for (const item of items) {
			const json = JSON.stringify(item);
			pipeline.set(getKey(item), json);
		}
		await pipeline.exec();
	}

	private async getGuildSettings(id: string): Promise<CachedGuildSettings | null> {
		const guildSettings = await prisma.guild.findUnique({
			where: { id },
			select: {
				id: true,
				disabledCommands: true,
				petchannel: true,
				staffOnlyChannels: true,
				bingoAdminRole: true
			}
		});
		return guildSettings;
	}

	async getGuild(guildId: string): Promise<CachedGuild> {
		const version = (await this.getString(`${BotKeys.GuildSettings(guildId)}:bingo_role_version`)) ?? '0';
		const delayCheck = await this.tryRatelimit(guildId, 'delay_guild_fetch');
		if (!delayCheck.success) {
			// If we're under time out, it could be assumed to be cached, but...
			const cacheGuild = await this.getJson<CachedGuild>(BotKeys.GuildSettings(guildId));
			if (cacheGuild && cacheGuild.bingo_admin_role !== undefined && cacheGuild.bingo_role_version === version) {
				return cacheGuild;
			}
		}

		const guildSettings = await this.getGuildSettings(guildId);
		const guild: CachedGuild = guildSettings
			? {
					id: guildSettings.id,
					disabled_commands: guildSettings.disabledCommands,
					petchannel: guildSettings.petchannel,
					bingo_admin_role: guildSettings.bingoAdminRole,
					bingo_role_version: version,
					staff_only_channels: guildSettings.staffOnlyChannels
				}
			: {
					id: guildId,
					disabled_commands: [],
					petchannel: null,
					bingo_admin_role: null,
					bingo_role_version: version,
					staff_only_channels: []
				};

		await this.setJson(BotKeys.GuildSettings(guild.id), guild);
		return guild;
	}

	public async updateGuild(guildId: string, updates: GuildSettingsUpdate) {
		const versionKey = `${BotKeys.GuildSettings(guildId)}:bingo_role_version`;
		let version = (await this.getString(versionKey)) ?? '0';
		const guildSettings = await prisma.guild.upsert({
			where: { id: guildId },
			create: {
				id: guildId,
				disabledCommands: updates.disabled_commands ?? undefined,
				petchannel: updates.petchannel ?? undefined,
				bingoAdminRole: updates.bingo_admin_role,
				staffOnlyChannels: updates.staff_only_channels ?? undefined,
				mega_duck_location: updates.mega_duck_location as Prisma.InputJsonValue | undefined
			},
			update: {
				disabledCommands: updates.disabled_commands ?? undefined,
				petchannel: updates.petchannel ?? undefined,
				bingoAdminRole: updates.bingo_admin_role,
				staffOnlyChannels: updates.staff_only_channels ?? undefined,
				mega_duck_location: updates.mega_duck_location as Prisma.InputJsonValue | undefined
			}
		});

		if (updates.bingo_admin_role !== undefined) {
			version = String(await this.client.incr(versionKey));
		}
		const newGuild: CachedGuild = {
			id: guildSettings.id,
			disabled_commands: guildSettings.disabledCommands,
			petchannel: guildSettings.petchannel,
			bingo_admin_role: guildSettings.bingoAdminRole,
			bingo_role_version: version,
			staff_only_channels: guildSettings.staffOnlyChannels
		};
		return this.setJson(BotKeys.GuildSettings(guildId), newGuild);
	}

	async getMember({
		guildId,
		userId,
		cacheOnly,
		refreshCache,
		externalServer,
		forceCheck
	}: {
		guildId: string;
		userId: string;
		cacheOnly?: boolean;
		refreshCache?: boolean;
		externalServer?: boolean;
		forceCheck?: boolean;
	}): Promise<IMember | null> {
		const cachedServer = globalConfig.guildIdsToCache.includes(guildId);
		if (!cachedServer && !forceCheck && !externalServer) return null;
		const version = forceCheck
			? `${BOT_TYPE}:${(await this.getString(`${BotKeys.GuildSettings(guildId)}:bingo_role_version`)) ?? '0'}`
			: undefined;
		if (!refreshCache) {
			const key = RedisKeys.Discord.Member(guildId, userId);
			const member = await this.getJson<CachedMember>(key);
			if (
				member &&
				(!forceCheck || member.bingo_role_version === version) &&
				(cacheOnly || (await this.client.ttl(key)) > 0)
			)
				return member;
		}
		if (cacheOnly) return null;
		const member = await globalClient.fetchMember({ guildId, userId });
		if (cachedServer || forceCheck)
			await this.setMember(forceCheck ? { ...member, bingo_role_version: version } : member);
		return member;
	}

	private get lastRoleSyncKey() {
		return `${BOT_TYPE}:sync_roles:${globalConfig.clientID}:last_success`;
	}

	async getLastRoleSync(): Promise<number> {
		return Number(await this.getString(this.lastRoleSyncKey)) || 0;
	}

	async setLastRoleSync(timestamp: number): Promise<void> {
		await this.client.set(this.lastRoleSyncKey, String(timestamp));
	}

	private managedRoleKey(guildId: string, roleId: string) {
		return `${BOT_TYPE}:managed-role:${guildId}:${roleId}`;
	}

	async getManagedRoleMembers(guildId: string, roleId: string): Promise<string[] | null> {
		const members = await this.client.smembers(this.managedRoleKey(guildId, roleId));
		return members.includes('initialized') ? members.filter(id => id !== 'initialized') : null;
	}

	async initializeManagedRole(guildId: string, roleId: string, userIds: string[]) {
		await this.client.sadd(this.managedRoleKey(guildId, roleId), 'initialized', ...userIds);
	}

	async updateManagedRole(guildId: string, roleId: string, userId: string, hasRole: boolean) {
		const key = this.managedRoleKey(guildId, roleId);
		if (!(await this.client.sismember(key, 'initialized'))) return;
		if (hasRole) await this.client.sadd(key, userId);
		else await this.client.srem(key, userId);
	}

	async getChannel(channelId: string): Promise<IChannel> {
		const key = RedisKeys.Discord.Channel(channelId);
		const cached = await this.getJson<IChannel>(key);
		if (cached) return cached;

		const rawChannel = await globalClient.fetchChannel(channelId);
		if (!rawChannel) throw new Error(`Tried to fetch non existent channel ${channelId}`);

		const channel: IChannel = {
			id: rawChannel.id,
			type: rawChannel.type,
			guild_id: 'guild_id' in rawChannel && rawChannel.guild_id ? rawChannel.guild_id : null
		};

		await this.client.set(key, JSON.stringify(channel));
		return channel;
	}

	async getMainServerMember(userId: string) {
		return this.getJson<IMember>(RedisKeys.Discord.Member(globalConfig.supportServerID, userId));
	}

	async setMember(member: CachedMember): Promise<void> {
		ZMember.parse(member);
		await this.setJsonWithTTL(RedisKeys.Discord.Member(member.guild_id, member.user_id), member, TTL.Day * 10);
	}

	async clearMember(guildId: string, userId: string) {
		await this.client.del(RedisKeys.Discord.Member(guildId, userId));
	}

	async bulkSetMembers(members: IMember[]): Promise<void> {
		await Promise.all(members.map(member => this.setMember(member)));
	}

	async bulkSetEmojis(emojis: IEmoji[]): Promise<void> {
		await this.bulkSet(emojis, e => RedisKeys.Discord.Emoji(e.guild_id, e.id));
	}

	async getRole(guildId: string, roleId: string) {
		return this.getJson<IRole>(RedisKeys.Discord.Role(guildId, roleId));
	}

	async setRole(role: IRole) {
		ZRole.parse(role);
		await this.setJson(RedisKeys.Discord.Role(role.guild_id, role.id), role);
	}

	async bulkSetRoles(roles: IRole[]) {
		await this.bulkSet(roles, r => RedisKeys.Discord.Role(r.guild_id, r.id));
	}

	private isCompleteRoboChimpUser(user: RobochimpUser): boolean {
		return 'premium_balance_tier' in user && 'premium_balance_expiry_date' in user && 'last_patreon_gift' in user;
	}

	async setRoboChimpUser(userID: string, user: RobochimpUser): Promise<void> {
		await this.setJsonWithTTL(
			RedisKeys.RoboChimpUser(BigInt(userID)),
			user,
			this.jitterTTL(ROBOCHIMP_USER_CACHE_TTL_SECONDS, 0.1)
		);
	}

	async getRoboChimpUser(userId: string, forceRefresh = false): Promise<RobochimpUser> {
		const key = RedisKeys.RoboChimpUser(BigInt(userId));
		if (!forceRefresh) {
			const cachedUser = await this.getJson<RobochimpUser>(key);
			if (cachedUser && this.isCompleteRoboChimpUser(cachedUser))
				return this.deserializeRoboChimpUser(cachedUser);
		}

		const user = await roboChimpClient.user.upsert({
			where: {
				id: BigInt(userId)
			},
			create: {
				id: BigInt(userId)
			},
			update: {}
		});
		await this.setRoboChimpUser(userId, user);
		return user;
	}

	async setPerkTier(userId: string, tier: number): Promise<void> {
		const ttlSeconds = TTL.Hour * 2 + Math.floor(Math.random() * TTL.Hour);
		await this.setString(RedisKeys.Global.PerkTier(userId), tier.toString(), ttlSeconds);
	}

	async getPerkTier(userId: string): Promise<number | null> {
		const cached = await this.getString(RedisKeys.Global.PerkTier(userId));
		if (cached === null) return null;
		const tier = Number(cached);
		return Number.isInteger(tier) ? tier : null;
	}

	async resetPerkTier(userId: string): Promise<void> {
		await this.client.del(RedisKeys.Global.PerkTier(userId));
	}

	async createDiscoRave(userId: string, raveId: string): Promise<void> {
		await this.client.set(`bso:${userId}:${raveId}`, '1', 'EX', TTL.Hour);
	}

	async consumeDiscoRave(userId: string, raveId: string): Promise<boolean> {
		return (await this.client.del(`bso:${userId}:${raveId}`)) === 1;
	}

	async deleteDiscoRave(userId: string, raveId: string): Promise<void> {
		await this.client.del(`bso:${userId}:${raveId}`);
	}

	// Users
	async getUserLockStatus(userId: string): Promise<LockStatus> {
		const status = await this.getString(BotKeys.User.LockStatus(userId));
		return (status as LockStatus | null) ?? 'unlocked';
	}

	async setUserLockStatus(userId: string, newStatus: LockStatus): Promise<void> {
		const current = await this.getUserLockStatus(userId);
		if (current === newStatus) {
			throw new Error(`User is already ${newStatus}`);
		}
		await this.setString(BotKeys.User.LockStatus(userId), newStatus, 25);
	}

	private async getExpiringString(fullKey: string): Promise<string | null> {
		const ttl = await this.client.pttl(fullKey);
		if (ttl === -2) {
			return null;
		}
		if (ttl === -1) {
			const delaySeconds = Math.floor(Math.random() * TTL.Hour);
			if (delaySeconds <= TTL.Minute) {
				await this.client.del(fullKey);
				return null;
			}
			await this.client.pexpire(fullKey, delaySeconds * 1000);
		}
		return this.client.get(fullKey);
	}

	private async setExpiringString(fullKey: string, value: string): Promise<void> {
		const jitterSeconds = Math.floor(Math.random() * TTL.Hour * 2) - TTL.Hour;
		await this.setString(fullKey, value, TTL.Day + jitterSeconds);
	}

	private expiringDayTTL(): number {
		const jitterSeconds = Math.floor(Math.random() * TTL.Hour * 2) - TTL.Hour;
		return TTL.Day + jitterSeconds;
	}

	private jitterTTL(baseSeconds: number, percent: number): number {
		const jitterSeconds = Math.floor(baseSeconds * percent);
		return baseSeconds + Math.floor(Math.random() * (jitterSeconds * 2 + 1)) - jitterSeconds;
	}

	async updateUsername(userId: string, username: string): Promise<boolean> {
		const cached = await this.getExpiringString(RedisKeys.Discord.Username(userId));
		if (cached) return false;

		username = cleanUsername(username);
		if (!username) return false;

		const successfulUpdate = await this.prismaUpdateUsername(userId, username);

		await this.setUsername(userId, username);
		return successfulUpdate;
	}

	private async prismaUpdateUsername(userId: string, username: string) {
		const user = await prisma.user.upsert({
			where: {
				id: userId
			},
			create: {
				id: userId,
				username: username ?? undefined
			},
			update: username
				? {
						username
					}
				: {},
			select: {
				username: true
			}
		});
		return user?.username === username;
	}

	async getUsername(userId: string): Promise<string> {
		if (!isValidDiscordSnowflake(userId)) {
			throw new Error(`Invalid userID: ${userId}`);
		}

		const cached = await this.getExpiringString(RedisKeys.Discord.Username(userId));
		if (cached) return cached;

		let username: string | null = null;
		const djsUser = await globalClient.fetchUser(userId).catch(() => null);
		if (djsUser?.username) {
			username = cleanUsername(djsUser.username);
		}

		const user = await prisma.user.upsert({
			where: {
				id: userId
			},
			create: {
				id: userId,
				username: username ?? undefined
			},
			update: username
				? {
						username
					}
				: {},
			select: {
				username: true
			}
		});

		if (!user.username) return 'Unknown';

		await this.setUsername(userId, user.username);
		return user.username;
	}

	async setUsername(userId: string, username: string): Promise<void> {
		await this.setExpiringString(RedisKeys.Discord.Username(userId), username);
	}

	async resetUsername(userId: string) {
		await this.client.del(RedisKeys.Discord.Username(userId));
		await this.client.del(BotKeys.User.BadgedUsername(userId));
	}

	async _getBadgedUsernameRaw(userId: string): Promise<string | null> {
		return this.getExpiringString(BotKeys.User.BadgedUsername(userId));
	}

	async setBadgedUsername(userId: string, username: string): Promise<void> {
		await this.setExpiringString(BotKeys.User.BadgedUsername(userId), username);
	}

	async getBadgedUsername(userId: string): Promise<string> {
		if (!isValidDiscordSnowflake(userId)) {
			throw new Error(`Invalid userID: ${userId}`);
		}
		const key = BotKeys.User.BadgedUsername(userId);
		const cached = await this.getExpiringString(key);
		if (cached) return cached;

		const username = await this.getUsername(userId);
		const user = await prisma.user.findUnique({
			where: {
				id: userId
			},
			select: {
				badges: true,
				bitfield: true,
				minion_ironman: true
			}
		});
		const badgesString = user
			? makeBadgeString(user.badges, user.minion_ironman, user.bitfield.includes(BitField.OriginalCyrSupporter))
			: '';
		const badgedUsername = `${badgesString} ${username}`.trim();
		if (username !== 'Unknown') {
			await this.setExpiringString(key, badgedUsername);
		}
		return badgedUsername;
	}

	async getBadgedUsernames(userIds: string[]): Promise<string[]> {
		return Promise.all(userIds.map(id => this.getBadgedUsername(id)));
	}

	public async fullKeyRatelimitCheck({
		key: fullKey,
		windowSeconds,
		max
	}: {
		key: string;
		windowSeconds: number;
		max: number;
	}): Promise<{ success: true } | { success: false; timeRemainingMs: number }> {
		const count = await this.client.incr(fullKey);

		if (count === 1) await this.client.expire(fullKey, windowSeconds);

		if (count <= max) return { success: true };

		let ttl = await this.client.pttl(fullKey);
		if (ttl < 0) {
			// no expiry for some reason; enforce one
			await this.client.pexpire(fullKey, windowSeconds * 1000);
			ttl = windowSeconds * 1000;
		}

		return { success: false, timeRemainingMs: ttl };
	}

	public async tryRatelimit(
		userId: string,
		type: RatelimitType
	): Promise<{ success: true } | { success: false; timeRemainingMs: number }> {
		const cfg = RATELIMITS[type];
		const key = BotKeys.User.Ratelimit(type, userId);
		return this.fullKeyRatelimitCheck({
			key,
			windowSeconds: cfg.windowSeconds,
			max: cfg.max
		});
	}

	public async getRatelimitTTL(userId: string, type: RatelimitType): Promise<number> {
		const ttl = await this.client.ttl(BotKeys.User.Ratelimit(type, userId));
		return ttl < 0 ? 0 : ttl;
	}

	public async resetRatelimit(userId: string, type: RatelimitType): Promise<void> {
		await this.client.del(BotKeys.User.Ratelimit(type, userId));
	}

	// Client
	async getDisabledCommands(): Promise<string[]> {
		const res = (await this.getJson<string[]>(BotKeys.DisabledCommands)) ?? [];
		return res;
	}

	async setDisabledCommands(paths: string[]): Promise<void> {
		await this.setJson(BotKeys.DisabledCommands, paths);
	}

	async setCommandDisabled(path: string, disabled: boolean): Promise<boolean> {
		if (this.client instanceof MockedRedis) {
			return this.disabledCommandsMutex.runExclusive(async () => {
				const paths = await this.getDisabledCommands();
				if (paths.includes(path) === disabled) return false;
				await this.setJson(
					BotKeys.DisabledCommands,
					disabled ? [...paths, path] : paths.filter(p => p !== path)
				);
				return true;
			});
		}

		const changed = await this.client.eval(
			`local paths = cjson.decode(redis.call('GET', KEYS[1]) or '[]')
			local path = ARGV[1]
			local disable = ARGV[2] == '1'
			local found = false
			for i = #paths, 1, -1 do
				if paths[i] == path then
					found = true
					if not disable then table.remove(paths, i) end
				end
			end
			if found == disable then return 0 end
			if disable then table.insert(paths, path) end
			redis.call('SET', KEYS[1], #paths == 0 and '[]' or cjson.encode(paths))
			return 1`,
			1,
			BotKeys.DisabledCommands,
			path,
			disabled ? '1' : '0'
		);
		return changed === 1;
	}

	async getExtraSettings({ forceRefresh = false }: { forceRefresh?: boolean } = {}): Promise<IExtraSettings> {
		if (!forceRefresh) {
			const cached = await this.getJson(BotKeys.Global.ExtraClientSettings);
			if (cached) return ZExtraSettings.parse(cached);
		}

		const [clientSettings] = await prisma.$queryRaw<{ extra_settings: unknown }[]>`
			SELECT extra_settings
			FROM "clientStorage"
			WHERE id = ${globalConfig.clientID}
		`;
		const settings = ZExtraSettings.parse(clientSettings?.extra_settings ?? {});
		await this.setExtraSettings(settings);
		return settings;
	}

	async setExtraSettings(value: IExtraSettings): Promise<void> {
		await this.setJsonWithTTL(BotKeys.Global.ExtraClientSettings, value, TTL.Hour);
	}

	async refreshExtraSettingsCache(): Promise<IExtraSettings> {
		await this.resetExtraSettings();
		return this.getExtraSettings({ forceRefresh: true });
	}

	async resetExtraSettings(): Promise<void> {
		await this.client.del(BotKeys.Global.ExtraClientSettings);
	}

	async getStaffGrantsSchedule({ forceRefresh = false }: { forceRefresh?: boolean } = {}): Promise<StaffGrants> {
		if (!forceRefresh) {
			const cached = await this.getJson(BotKeys.Global.StaffGrantsSchedule);
			if (cached) return ZStaffGrants.parse(cached);
		}

		const [clientSettings] = await prisma.$queryRaw<{ staff_bestow_limits: unknown }[]>`
			SELECT staff_bestow_limits
			FROM "clientStorage"
			WHERE id = ${globalConfig.clientID}
		`;
		const schedule = ZStaffGrants.parse(clientSettings?.staff_bestow_limits ?? {});
		await this.setStaffGrantsSchedule(schedule);
		return schedule;
	}

	async setStaffGrantsSchedule(value: StaffGrants): Promise<void> {
		await this.setJsonWithTTL(BotKeys.Global.StaffGrantsSchedule, value, this.jitterTTL(TTL.Hour, 0.1));
	}

	async refreshStaffGrants(): Promise<StaffGrants> {
		await this.resetStaffGrants();
		return this.getStaffGrantsSchedule({ forceRefresh: true });
	}

	async resetStaffGrants(): Promise<void> {
		await this.client.del(BotKeys.Global.StaffGrantsSchedule);
	}

	async isUserBlacklisted(id: string): Promise<boolean> {
		return (await this.client.sismember(RedisKeys.BlacklistedUsers, id)) === 1;
	}

	async isGuildBlacklisted(id: string): Promise<boolean> {
		return (await this.client.sismember(RedisKeys.BlacklistedGuilds, id)) === 1;
	}

	async getAllBlacklistedUsers(): Promise<Set<string>> {
		return new Set(await this.client.smembers(RedisKeys.BlacklistedUsers));
	}

	// Webhooks
	async clearWebhook(channelId: string): Promise<void> {
		await this.client.del(BotKeys.Webhook(channelId));
	}

	async setWebhook(webhook: IWebhook): Promise<void> {
		ZWebhook.parse(webhook);
		await this.setJson(BotKeys.Webhook(webhook.channel_id), webhook);
	}

	async getWebhook(channelId: string): Promise<IWebhook | null> {
		const cached = await this.getJson<IWebhook>(BotKeys.Webhook(channelId));
		if (cached) return ZWebhook.parse(cached);

		const stored = await prisma.webhook.findUnique({
			where: {
				channel_id: channelId
			}
		});
		if (!stored) return null;

		const webhook = ZWebhook.parse({
			id: stored.webhook_id,
			token: stored.webhook_token,
			channel_id: stored.channel_id
		});
		await this.setWebhook(webhook);
		return webhook;
	}

	private permissionKeysToBits(permissions: (keyof typeof PermissionFlags)[]): bigint {
		let bits = 0n;
		for (const permission of permissions) {
			bits |= PermissionFlags[permission];
		}
		return bits;
	}

	private async fetchCanCreateWebhook(channelId: string): Promise<boolean> {
		try {
			const rawChannel = await globalClient.fetchChannel(channelId);
			if (!rawChannel || !('guild_id' in rawChannel) || !rawChannel.guild_id) return false;
			if (!('permission_overwrites' in rawChannel)) return false;

			const botUserId = globalClient.application?.bot?.id ?? globalConfig.clientID;
			const member = await globalClient.fetchMember({ guildId: rawChannel.guild_id, userId: botUserId });
			const everyoneRole = await globalClient.fetchRole(rawChannel.guild_id, rawChannel.guild_id);

			let permissions =
				this.permissionKeysToBits(everyoneRole?.permissions ?? []) |
				this.permissionKeysToBits(member.roles_detailed.flatMap(role => role.permissions));
			if ((permissions & PermissionFlags.ADMINISTRATOR) === PermissionFlags.ADMINISTRATOR) return true;

			const overwrites = rawChannel.permission_overwrites ?? [];
			const applyOverwrite = (deny: string, allow: string) => {
				permissions &= ~BigInt(deny);
				permissions |= BigInt(allow);
			};

			const everyoneOverwrite = overwrites.find(
				overwrite => overwrite.type === 0 && overwrite.id === rawChannel.guild_id
			);
			if (everyoneOverwrite) applyOverwrite(everyoneOverwrite.deny, everyoneOverwrite.allow);

			let roleDeny = 0n;
			let roleAllow = 0n;
			for (const overwrite of overwrites) {
				if (overwrite.type !== 0 || !member.roles.includes(overwrite.id)) continue;
				roleDeny |= BigInt(overwrite.deny);
				roleAllow |= BigInt(overwrite.allow);
			}
			permissions &= ~roleDeny;
			permissions |= roleAllow;

			const memberOverwrite = overwrites.find(overwrite => overwrite.type === 1 && overwrite.id === botUserId);
			if (memberOverwrite) applyOverwrite(memberOverwrite.deny, memberOverwrite.allow);

			return (permissions & PermissionFlags.MANAGE_WEBHOOKS) === PermissionFlags.MANAGE_WEBHOOKS;
		} catch (err) {
			Logging.logError(err as Error);
			return false;
		}
	}

	async setWebhookPermissions(permissions: IWebhookPermissions): Promise<void> {
		ZWebhookPermissions.parse(permissions);
		await this.setJsonWithTTL(
			BotKeys.WebhookPermissions(permissions.channel_id),
			permissions,
			this.expiringDayTTL()
		);
	}

	async getWebhookPermissions(channelId: string): Promise<IWebhookPermissions> {
		const cached = await this.getJson<IWebhookPermissions>(BotKeys.WebhookPermissions(channelId));
		if (cached) return ZWebhookPermissions.parse(cached);

		const permissions = ZWebhookPermissions.parse({
			channel_id: channelId,
			can_create_webhook: await this.fetchCanCreateWebhook(channelId)
		});
		await this.setWebhookPermissions(permissions);
		return permissions;
	}

	async close() {
		await this.client.quit();
	}
}

global.Cache = new CacheManager();

declare global {
	var Cache: CacheManager;
}
