import { createHmac } from 'node:crypto';
import { notEmpty, PerkTier, uniqueArr } from '@oldschoolgg/toolkit';
import { RedisKeys } from '@oldschoolgg/util';
import { PatreonSources, Prisma } from '@prisma/robochimp';

import type { RUser } from '@/structures/RUser.js';
import { globalConfig } from '../constants.js';
import { allPatronBits, Bits, cyrTiers, magnaTiers, type PaidTierSource, type PatronTier, paidTiers } from '../util.js';
import type { OSBPrismaClient } from './prisma.js';
import { redis } from './redis.js';

const BadgesEnum = {
	Developer: 0,
	Booster: 1,
	LimitedPatron: 2,
	Patron: 3,
	Moderator: 4,
	GreenGem: 5,
	Bug: 6,
	GoldenTrophy: 7,
	TopSacrifice: 8,
	TopSkiller: 9,
	TopCollector: 10,
	TopMinigame: 11,
	SotWTrophy: 12,
	Slayer: 13,
	TopGiveawayer: 14,
	Farmer: 15,
	Hacktoberfest: 16
} as const;

type RobochimpUserState = {
	id: bigint;
	bits: number[];
	perk_tier: number;
	user_group_id: string | null;
	github_id: number | null;
	patreon_id: string | null;
	cyr_patreon_id: string | null;
};

type DesiredRobochimpUserState = RobochimpUserState & {
	nextBits: number[];
	nextPatreonID: string | null;
	nextCyrPatreonID: string | null;
	nextPerkTier: number;
};

type EntitledTiersByUserID = Record<string, PatronTier[]>;
type PatreonIDsByUserID = Record<string, Partial<Record<PaidTierSource, string>>>;

type PatreonUserToUpsert = {
	discordID: string;
	patreonID: string;
	source: PaidTierSource;
	hasEver: boolean;
};

const ORIGINAL_CYR_PATRON_CUTOFF_UTC = Date.UTC(2026, 8, 16);

type PatreonMember = {
	source: PaidTierSource;
	patreonID: string;
	discordID?: string;
	entitledTier: PatronTier | null;
	patronStatus: string | null;
};

type PatreonWebhookLogData = {
	rawBody: string;
	action: string | null;
	member: Pick<PatreonMember, 'source' | 'patreonID'>;
	discordID: string | null;
	messages: string[];
	isDebug?: boolean;
};

type Sponsor = {
	githubID: string;
	tier: PerkTier | null;
};

export type CampaignConfig = {
	source: PaidTierSource;
	token: string;
	campaignID: string;
	webhookSecret?: string;
	tiers: PatronTier[];
};

export const patreonEvents = [
	'members:create',
	'members:update',
	'members:delete',
	'members:pledge:create',
	'members:pledge:update',
	'members:pledge:delete'
] as const;

export type PatreonWebhookEvent = (typeof patreonEvents)[number];

function removePaidBits(bits: number[]) {
	return bits.filter(bit => !paidTiers.some(tier => tier.bit === bit));
}

function removeSourceBits(bits: number[], source: PaidTierSource) {
	return bits.filter(bit => !paidTiers.some(tier => tier.source === source && tier.bit === bit));
}

function normalizeBits({
	bits,
	paidBits,
	markHasEverBeenPatron
}: {
	bits: number[];
	paidBits: number[];
	markHasEverBeenPatron: boolean;
}) {
	const nextBits = [...removePaidBits(bits)];
	if (markHasEverBeenPatron && !nextBits.includes(Bits.HasEverBeenPatron)) {
		nextBits.push(Bits.HasEverBeenPatron);
	}
	nextBits.push(...paidBits);
	return uniqueArr(nextBits);
}

function normalizeSourceBits({
	bits,
	paidBits,
	source,
	markHasEverBeenPatron
}: {
	bits: number[];
	paidBits: number[];
	source: PaidTierSource;
	markHasEverBeenPatron: boolean;
}) {
	const nextBits = [...removeSourceBits(bits, source)];
	if (markHasEverBeenPatron && !nextBits.includes(Bits.HasEverBeenPatron)) {
		nextBits.push(Bits.HasEverBeenPatron);
	}
	nextBits.push(...paidBits);
	return uniqueArr(nextBits);
}

function getHighestTierFromBits(bits: number[]) {
	return paidTiers.filter(tier => bits.includes(tier.bit)).sort((a, b) => b.perkTier - a.perkTier)[0] ?? null;
}

function getPaidBits(bits: number[]) {
	return bits.filter(bit => allPatronBits.includes(bit));
}

function getPerkTierFromPaidBits(bits: number[]) {
	const highestPaidTier = getHighestTierFromBits(getPaidBits(bits));
	return highestPaidTier?.perkTier ?? PerkTier.Zero;
}

function getRoboChimpRolePerkTier(bits: number[]) {
	if ([Bits.Admin, Bits.Moderator, Bits.WikiContributor, Bits.Contributor].some(bit => bits.includes(bit))) {
		return PerkTier.Four;
	}
	if (bits.includes(Bits.Trusted)) {
		return PerkTier.Three;
	}
	return PerkTier.Zero;
}

function sameNumberArray(a: number[], b: number[]) {
	return a.length === b.length && a.every((value, index) => value === b[index]);
}

function addEntitlement(entitlementsByUserID: EntitledTiersByUserID, userID: string, tier: PatronTier) {
	const existing = entitlementsByUserID[userID] ?? [];
	if (!existing.some(existingTier => existingTier.bit === tier.bit)) {
		existing.push(tier);
	}
	entitlementsByUserID[userID] = existing;
}

function addPatreonID(idsByUserID: PatreonIDsByUserID, userID: string, source: PaidTierSource, patreonID: string) {
	idsByUserID[userID] = {
		...(idsByUserID[userID] ?? {}),
		[source]: patreonID
	};
}

function intArraySql(values: number[]) {
	return values.length === 0 ? Prisma.sql`ARRAY[]::integer[]` : Prisma.sql`ARRAY[${Prisma.join(values)}]::integer[]`;
}

function canGrantOriginalCyrPatronBits() {
	return Date.now() < ORIGINAL_CYR_PATRON_CUTOFF_UTC;
}

function getCyrTierConfigs(): PatronTier[] {
	const tierIDMap = new Map<number, string | undefined>([
		[0, globalConfig.cyrPatreonTier0ID],
		[1, globalConfig.cyrPatreonTier1ID],
		[2, globalConfig.cyrPatreonTier2ID],
		[3, globalConfig.cyrPatreonTier3ID],
		[4, globalConfig.cyrPatreonTier4ID],
		[5, globalConfig.cyrPatreonTier5ID],
		[6, globalConfig.cyrPatreonTier6ID],
		[7, globalConfig.cyrPatreonTier7ID]
	]);

	return cyrTiers
		.map(tier => {
			const id = tierIDMap.get(tier.number);
			return id ? { ...tier, id } : null;
		})
		.filter(notEmpty);
}

function getPatreonCampaignConfigs(creator?: 'magna' | 'cyr'): CampaignConfig[] {
	const configs: CampaignConfig[] = [];

	if (globalConfig.magnaPatreonToken && globalConfig.magnaPatreonCampaignID) {
		configs.push({
			source: 'magna',
			token: globalConfig.magnaPatreonToken,
			campaignID: globalConfig.magnaPatreonCampaignID,
			webhookSecret: globalConfig.magnaPatreonWebhookSecret,
			tiers: magnaTiers
		});
	}
	if (globalConfig.cyrPatreonToken && globalConfig.cyrPatreonCampaignID) {
		configs.push({
			source: 'cyr',
			token: globalConfig.cyrPatreonToken,
			campaignID: globalConfig.cyrPatreonCampaignID,
			webhookSecret: globalConfig.cyrPatreonWebhookSecret,
			tiers: getCyrTierConfigs()
		});
	}

	return creator ? configs.filter(c => c.source === creator) : configs;
}

export function isPatreonEvent(event: string | undefined): event is PatreonWebhookEvent {
	return patreonEvents.includes(event as PatreonWebhookEvent);
}

export function getVerifiedPatreonCampaign(body: string, signature?: string | string[]): CampaignConfig | null {
	if (!signature || Array.isArray(signature)) {
		return null;
	}

	for (const campaign of getPatreonCampaignConfigs()) {
		if (!campaign.webhookSecret) continue;
		const hmac = createHmac('md5', campaign.webhookSecret);
		hmac.update(body);
		if (signature === hmac.digest('hex')) {
			return campaign;
		}
	}

	return null;
}

function buildPatreonApiURL(campaignID: string) {
	const url = new URL(`https://patreon.com/api/oauth2/v2/campaigns/${campaignID}/members`);
	url.search = new URLSearchParams([
		['include', ['user', 'currently_entitled_tiers'].join(',')],
		[
			'fields[member]',
			[
				'pledge_relationship_start',
				'last_charge_date',
				'last_charge_status',
				'lifetime_support_cents',
				'patron_status'
			].join(',')
		],
		['fields[user]', ['social_connections'].join(',')],
		['page[count]', '1000']
	]).toString();
	return url.toString();
}

async function fetchSponsors() {
	if (!globalConfig.githubToken) return [];

	const { graphql } = await import('@octokit/graphql');
	const graphqlWithAuth = graphql.defaults({
		headers: {
			authorization: `token ${globalConfig.githubToken}`
		}
	});

	const res: any = await graphqlWithAuth(
		`
		{
			viewer {
				sponsorshipsAsMaintainer(includePrivate: true, first: 100) {
					nodes {
						privacyLevel
						tier {
							name
						}
						sponsorEntity {
							... on User {
								databaseId
							}
						}
					}
				}
			}
		}
		`
	);

	return res.viewer.sponsorshipsAsMaintainer.nodes.map((node: any) => ({
		githubID: String(node.sponsorEntity.databaseId),
		tier: parseStrToTier(node.tier.name)
	})) as Sponsor[];
}

type PatreonBlob = {
	id?: unknown;
	type?: unknown;
	attributes?: any;
	relationships?: any;
};

type PatreonPayload = {
	data?: PatreonBlob;
	included?: PatreonBlob[];
};

function parsePayload(rawBody: string): PatreonPayload {
	const data = JSON.parse(rawBody) as PatreonPayload;
	if (data.data?.type !== 'member') {
		throw new Error('Patreon webhook payload did not contain a member data object.');
	}
	return data;
}

function parseBodyForLog(rawBody: string): Prisma.InputJsonValue {
	return JSON.parse(rawBody) as Prisma.InputJsonValue;
}

function toPatreonSource(source: PaidTierSource): PatreonSources {
	return source === 'cyr' ? PatreonSources.CYR : PatreonSources.MAGNA;
}

export async function createPatreonWebhookLog({
	rawBody,
	action,
	member,
	discordID,
	messages,
	isDebug = false
}: PatreonWebhookLogData) {
	await roboChimpClient.patreonLogs.create({
		data: {
			patreon_id: member.patreonID,
			discord_id: discordID,
			action,
			body: parseBodyForLog(rawBody),
			result: messages.join('\n'),
			source: toPatreonSource(member.source),
			is_debug: isDebug
		}
	});
}

function getDiscordID(blob: PatreonBlob | undefined): string | undefined {
	const id = blob?.attributes?.social_connections?.discord?.user_id;
	return typeof id === 'string' && id.length > 0 ? id : undefined;
}

function parseMember(rawBody: string, event: PatreonWebhookEvent, config: CampaignConfig): PatreonMember {
	const data = parsePayload(rawBody);
	const member = data.data!;
	const patreonID = member.relationships?.user?.data?.id;
	if (typeof patreonID !== 'string' || patreonID.length === 0) {
		throw new Error('Patreon webhook member did not contain a user relationship ID.');
	}

	const tierMap = new Map(config.tiers.filter(tier => tier.id).map(tier => [tier.id!, tier]));
	const tiersData = member.relationships?.currently_entitled_tiers?.data ?? [];
	const entitledTier =
		Array.isArray(tiersData) && !event.endsWith(':delete')
			? (tiersData
					.map((tier: any) => tierMap.get(tier.id))
					.filter(notEmpty)
					.sort((a: PatronTier, b: PatronTier) => b.perkTier - a.perkTier)[0] ?? null)
			: null;
	const userBlob = data.included?.find(blob => blob.type === 'user' && blob.id === patreonID);

	return {
		source: config.source,
		patreonID,
		discordID: getDiscordID(userBlob),
		entitledTier,
		patronStatus: member.attributes?.patron_status ?? null
	};
}

export async function logIgnoredPatreonWebhook(rawBody: string, action: string | null, config: CampaignConfig) {
	const data = parsePayload(rawBody);
	const member = data.data!;
	const patreonID = member.relationships?.user?.data?.id;
	if (typeof patreonID !== 'string' || patreonID.length === 0) {
		throw new Error('Patreon webhook member did not contain a user relationship ID.');
	}
	const userBlob = data.included?.find(blob => blob.type === 'user' && blob.id === patreonID);
	const messages = [
		`Received ${config.source} Patreon webhook ${action ?? 'unknown'} for Patreon user ${patreonID}.`,
		`Ignoring Patreon webhook event ${action ?? 'unknown'}.`
	];
	await createPatreonWebhookLog({
		rawBody,
		action,
		member: {
			source: config.source,
			patreonID
		},
		discordID: getDiscordID(userBlob) ?? null,
		messages
	});
	return messages.join('\n');
}

async function fetchKnownUser(id: string): Promise<RUser | null> {
	const user = await roboChimpClient.user.findUnique({
		where: {
			id: BigInt(id)
		}
	});
	return user ? globalClient.fetchRUser(id) : null;
}

async function resolvePatron(member: PatreonMember): Promise<RUser | null> {
	if (member.discordID) {
		const user = await globalClient.fetchRUser(member.discordID);
		await redis.set(RedisKeys.PatreonToUserId(member.patreonID), member.discordID);
		return user;
	}

	const cachedID = await redis.get(RedisKeys.PatreonToUserId(member.patreonID));
	if (cachedID) {
		const user = await fetchKnownUser(cachedID);
		if (user) return user;
	}

	const user = await roboChimpClient.user.findFirst({
		where: member.source === 'magna' ? { patreon_id: member.patreonID } : { cyr_patreon_id: member.patreonID }
	});
	if (!user) return null;

	await redis.set(RedisKeys.PatreonToUserId(member.patreonID), user.id.toString());
	return globalClient.fetchRUser(user.id);
}

async function resolvePatronUserRow(member: PatreonMember) {
	if (member.discordID) {
		return roboChimpClient.user.findUnique({
			where: {
				id: BigInt(member.discordID)
			}
		});
	}

	const cachedID = await redis.get(RedisKeys.PatreonToUserId(member.patreonID));
	if (cachedID) {
		const user = await roboChimpClient.user.findUnique({
			where: {
				id: BigInt(cachedID)
			}
		});
		if (user) return user;
	}

	return roboChimpClient.user.findFirst({
		where: member.source === 'magna' ? { patreon_id: member.patreonID } : { cyr_patreon_id: member.patreonID }
	});
}

function patronIDField(source: PaidTierSource) {
	return source === 'magna' ? 'patreon_id' : 'cyr_patreon_id';
}

export async function handlePatreonWebhook(rawBody: string, event: PatreonWebhookEvent, config: CampaignConfig) {
	const member = parseMember(rawBody, event, config);
	const messages: string[] = [
		`Received ${member.source} Patreon webhook ${event} for Patreon user ${member.patreonID}.`
	];
	const userRow = await resolvePatronUserRow(member);
	const resolvedDiscordID = member.discordID ?? userRow?.id.toString() ?? null;
	if (member.discordID) {
		messages.push(`Found Discord ID ${member.discordID} in webhook body.`);
	} else if (userRow) {
		messages.push(`Found Discord ID ${userRow.id.toString()} from linked Patreon profile.`);
	} else {
		messages.push("Couldn't find a discord id for Patreon user, skipping");
		await createPatreonWebhookLog({ rawBody, action: event, member, discordID: null, messages });
		return messages.join('\n');
	}

	const user = await resolvePatron(member);
	if (!user) {
		messages.push("Couldn't find a discord id for Patreon user, skipping");
		console.warn(`Unable to resolve ${member.source} patron ${member.patreonID} from webhook ${event}.`);
		await createPatreonWebhookLog({ rawBody, action: event, member, discordID: resolvedDiscordID, messages });
		return messages.join('\n');
	}

	const groupIDs = await user.findGroup();
	messages.push(`Loaded user group: ${groupIDs.join(', ')}.`);
	const rows = await roboChimpClient.user.findMany({
		where: {
			id: {
				in: groupIDs.map(id => BigInt(id))
			}
		},
		select: {
			id: true,
			bits: true,
			perk_tier: true,
			patreon_id: true,
			cyr_patreon_id: true
		},
		orderBy: {
			id: 'asc'
		}
	});
	const paidBits = member.patronStatus === 'active_patron' && member.entitledTier ? [member.entitledTier.bit] : [];
	if (paidBits.length > 0 && member.entitledTier) {
		messages.push(`Adding ${member.source} tier ${member.entitledTier.number} bit ${member.entitledTier.bit}.`);
	} else {
		messages.push(
			`No active paid tier for ${member.source}; removing ${member.source} paid bits from linked user.`
		);
	}
	const targetID = user.id;
	const rowsNext = rows.map(row => {
		const nextBits =
			row.id === targetID
				? normalizeSourceBits({
						bits: row.bits,
						paidBits,
						source: member.source,
						markHasEverBeenPatron: paidBits.length > 0 || row.bits.includes(Bits.HasEverBeenPatron)
					})
				: row.bits;
		if (
			row.id === targetID &&
			canGrantOriginalCyrPatronBits() &&
			member.source === 'cyr' &&
			paidBits.length > 0 &&
			!nextBits.includes(Bits.CyrsOriginalPatrons)
		) {
			nextBits.push(Bits.CyrsOriginalPatrons);
			messages.push(`Adding Cyr original patron bit ${Bits.CyrsOriginalPatrons} to ${row.id.toString()}.`);
		}
		const removedBits = row.bits.filter(bit => !nextBits.includes(bit));
		const addedBits = nextBits.filter(bit => !row.bits.includes(bit));
		if (removedBits.length > 0)
			messages.push(`Removing bits from ${row.id.toString()}: ${removedBits.join(', ')}.`);
		if (addedBits.length > 0) messages.push(`Adding bits to ${row.id.toString()}: ${addedBits.join(', ')}.`);
		if (removedBits.length === 0 && addedBits.length === 0)
			messages.push(`No bit changes necessary for ${row.id.toString()}.`);
		return { ...row, nextBits };
	});
	const groupTier = Math.max(
		...rowsNext.map(row => Math.max(getRoboChimpRolePerkTier(row.nextBits), getPerkTierFromPaidBits(row.nextBits))),
		PerkTier.Zero
	);
	messages.push(`Setting perk tier to ${groupTier} for ${rowsNext.map(row => row.id.toString()).join(', ')}.`);
	const idField = patronIDField(member.source);
	messages.push(`Setting ${idField} to ${member.patreonID} on ${targetID.toString()}.`);

	await roboChimpClient.$transaction(
		rowsNext.map(row =>
			roboChimpClient.user.update({
				where: { id: row.id },
				data: {
					bits: row.nextBits,
					perk_tier: groupTier,
					...(row.id === targetID ? { [idField]: member.patreonID } : {})
				}
			})
		)
	);

	await redis.set(RedisKeys.PatreonToUserId(member.patreonID), user.id.toString());
	messages.push(`Cached Patreon user ${member.patreonID} -> Discord user ${user.id.toString()}.`);
	await onTierChange({
		newTier: groupTier,
		oldTier: Math.max(...rows.map(row => row.perk_tier ?? PerkTier.Zero), PerkTier.Zero),
		discordIDs: groupIDs,
		isFirstTimePatron: rows.every(row => !row.bits.includes(Bits.HasEverBeenPatron))
	});
	messages.push(`Applied tier change side effects for ${groupIDs.join(', ')}.`);

	const tierText = member.entitledTier
		? `${member.source} tier ${member.entitledTier.number}`
		: `${member.source} no paid tier`;
	messages.push(`${user.id.toString()}: ${tierText}, perk_tier ${groupTier}`);
	await createPatreonWebhookLog({ rawBody, action: event, member, discordID: resolvedDiscordID, messages });
	return messages.join('\n');
}

async function onTierChange({
	newTier,
	discordIDs
}: {
	newTier: number;
	oldTier: number;
	discordIDs: string[];
	isFirstTimePatron: boolean;
}) {
	for (const client of [osbClient, bsoClient] as OSBPrismaClient[]) {
		const users = await client.user.findMany({
			where: {
				id: {
					in: discordIDs
				}
			},
			select: {
				id: true,
				badges: true
			}
		});

		if (newTier === 0) {
			for (const user of users) {
				if (user.badges.includes(BadgesEnum.Patron) || user.badges.includes(BadgesEnum.LimitedPatron)) {
					await client.user.updateMany({
						where: {
							id: user.id
						},
						data: {
							badges: user.badges.filter(b => b !== BadgesEnum.Patron)
						}
					});
				}
			}
		} else {
			const usersToGiveBadge = users.filter(
				u => !u.badges.includes(BadgesEnum.Patron) && !u.badges.includes(BadgesEnum.LimitedPatron)
			);
			await client.user.updateMany({
				where: {
					id: {
						in: usersToGiveBadge.map(u => u.id)
					}
				},
				data: {
					badges: {
						push: BadgesEnum.Patron
					}
				}
			});
		}
	}

	await Promise.all(discordIDs.map(u => globalClient.fetchRUser(u)));
}

export function parseStrToTier(str: string) {
	switch (str) {
		case '$3 a month':
			return PerkTier.Two;
		case '$6 a month':
			return PerkTier.Three;
		case '$14 a month':
			return PerkTier.Four;
		case '$23 a month':
			return PerkTier.Five;
		case '$46 a month':
			return PerkTier.Six;
		case '$99 a month':
			return PerkTier.Seven;
		default:
			return null;
	}
}

class PatreonTask {
	private running: Promise<string[] | undefined> | undefined;
	public enabled = globalConfig.isProduction;

	private async fetchUsersToReconcile(extraUserIDs: readonly string[] = []) {
		const extraIDs = extraUserIDs.map(id => BigInt(id));
		const users = await roboChimpClient.user.findMany({
			where: {
				OR: [
					{ bits: { hasSome: allPatronBits } },
					{
						bits: {
							hasSome: [Bits.Admin, Bits.Moderator, Bits.WikiContributor, Bits.Contributor, Bits.Trusted]
						}
					},
					{ perk_tier: { gt: 0 } },
					...(extraIDs.length > 0 ? [{ id: { in: extraIDs } }] : [])
				]
			},
			select: {
				id: true,
				bits: true,
				perk_tier: true,
				user_group_id: true,
				github_id: true,
				patreon_id: true,
				cyr_patreon_id: true
			},
			orderBy: {
				id: 'asc'
			}
		});

		const groupIDs = uniqueArr(users.map(user => user.user_group_id).filter(notEmpty));
		if (groupIDs.length === 0) return users;

		const groupUsers = await roboChimpClient.user.findMany({
			where: {
				user_group_id: {
					in: groupIDs
				}
			},
			select: {
				id: true,
				bits: true,
				perk_tier: true,
				user_group_id: true,
				github_id: true,
				patreon_id: true,
				cyr_patreon_id: true
			},
			orderBy: {
				id: 'asc'
			}
		});

		return [...new Map([...users, ...groupUsers].map(user => [user.id.toString(), user])).values()];
	}

	private async fetchLinkedUsers() {
		return roboChimpClient.user.findMany({
			where: {
				OR: [{ patreon_id: { not: null } }, { cyr_patreon_id: { not: null } }, { github_id: { not: null } }]
			},
			select: {
				id: true,
				bits: true,
				perk_tier: true,
				user_group_id: true,
				github_id: true,
				patreon_id: true,
				cyr_patreon_id: true
			}
		});
	}

	private async fetchPatronsForCampaign(config: CampaignConfig, url?: string): Promise<PatreonMember[]> {
		const members: PatreonMember[] = [];
		const result: any = await fetch(url ?? buildPatreonApiURL(config.campaignID), {
			headers: { Authorization: `Bearer ${config.token}` }
		}).then(res => res.json());

		if (result.errors) {
			console.error(result.errors);
			throw new Error(`Failed to fetch ${config.source} patrons.`);
		}

		const tierMap = new Map(config.tiers.filter(tier => tier.id).map(tier => [tier.id!, tier]));
		for (const user of result.data) {
			const socialConnections = result.included.find((i: any) => i.id === user.relationships.user.data.id)
				?.attributes?.social_connections;
			const entitledTier =
				user.relationships.currently_entitled_tiers.data
					.map((i: any) => tierMap.get(i.id))
					.filter(notEmpty)
					.sort((a: PatronTier, b: PatronTier) => b.perkTier - a.perkTier)[0] ?? null;

			members.push({
				source: config.source,
				patreonID: user.relationships.user.data.id,
				discordID: socialConnections?.discord?.user_id,
				entitledTier,
				patronStatus: user.attributes.patron_status
			});
		}

		if (result.links?.next) {
			members.push(...(await this.fetchPatronsForCampaign(config, result.links.next)));
		}

		return members;
	}

	private async collectPaidEntitlements(
		users: RobochimpUserState[],
		messages: string[]
	): Promise<{
		entitlementsByUserID: EntitledTiersByUserID;
		patreonIDsByUserID: PatreonIDsByUserID;
		usersToUpsert: PatreonUserToUpsert[];
	}> {
		const entitlementsByUserID: EntitledTiersByUserID = {};
		const patreonIDsByUserID: PatreonIDsByUserID = {};
		const existingUserIDs = new Set(users.map(user => user.id.toString()));
		const usersByPatreonID = new Map(
			users.flatMap(user => [
				...(user.patreon_id ? [[`magna:${user.patreon_id}`, user] as const] : []),
				...(user.cyr_patreon_id ? [[`cyr:${user.cyr_patreon_id}`, user] as const] : [])
			])
		);
		const usersByGithubID = new Map(
			users.filter(user => user.github_id !== null).map(user => [String(user.github_id), user])
		);
		const usersToUpsert = new Map<string, PatreonUserToUpsert>();

		for (const campaign of getPatreonCampaignConfigs()) {
			for (const member of await this.fetchPatronsForCampaign(campaign)) {
				let discordID = member.discordID;
				if (!discordID) {
					const cachedID = await redis.get(RedisKeys.PatreonToUserId(member.patreonID));
					discordID = cachedID ?? usersByPatreonID.get(`${member.source}:${member.patreonID}`)?.id.toString();
				}
				if (!discordID) {
					messages.push(
						`Unable to resolve ${member.source} patron ${member.patreonID} to a Discord account.`
					);
					continue;
				}

				addPatreonID(patreonIDsByUserID, discordID, member.source, member.patreonID);
				await redis.set(RedisKeys.PatreonToUserId(member.patreonID), discordID);
				const hasEver = member.patronStatus === 'active_patron' && member.entitledTier !== null;

				if (!existingUserIDs.has(discordID)) {
					usersToUpsert.set(`${member.source}:${discordID}`, {
						discordID,
						patreonID: member.patreonID,
						source: member.source,
						hasEver
					});
				}

				if (!hasEver || !member.entitledTier) {
					continue;
				}

				addEntitlement(entitlementsByUserID, discordID, member.entitledTier);
			}
		}

		for (const sponsor of await fetchSponsors()) {
			if (!sponsor.tier) continue;
			const user = usersByGithubID.get(sponsor.githubID);
			if (!user) continue;
			const tier = magnaTiers.find(candidate => candidate.perkTier === sponsor.tier);
			if (!tier) continue;
			addEntitlement(entitlementsByUserID, user.id.toString(), tier);
		}

		return { entitlementsByUserID, patreonIDsByUserID, usersToUpsert: [...usersToUpsert.values()] };
	}

	private async upsertPatreonUsers(usersToUpsert: readonly PatreonUserToUpsert[]) {
		if (usersToUpsert.length === 0) return;
		const baseValues = (users: PatreonUserToUpsert[]) =>
			Prisma.join(
				users.map(
					user => Prisma.sql`(
						${BigInt(user.discordID)}::bigint,
						${intArraySql(user.hasEver ? [Bits.HasEverBeenPatron] : [])},
						${user.patreonID}::text,
						ARRAY[]::integer[],
						ARRAY[]::integer[]
					)`
				)
			);

		const magnaUsers = usersToUpsert.filter(user => user.source === 'magna');
		if (magnaUsers.length > 0) {
			const values = baseValues(magnaUsers);
			await roboChimpClient.$executeRaw`
				INSERT INTO public."user" AS existing (id, bits, patreon_id, store_bitfield, leagues_completed_tasks_ids)
				VALUES ${values}
				ON CONFLICT (id) DO UPDATE SET
					patreon_id = EXCLUDED.patreon_id,
					bits = CASE
						WHEN EXCLUDED.bits @> ARRAY[${Bits.HasEverBeenPatron}]::integer[]
							AND NOT existing.bits @> ARRAY[${Bits.HasEverBeenPatron}]::integer[] THEN existing.bits || ARRAY[${Bits.HasEverBeenPatron}]::integer[]
						ELSE existing.bits
					END
			`;
		}

		const cyrUsers = usersToUpsert.filter(user => user.source === 'cyr');
		if (cyrUsers.length > 0) {
			const values = baseValues(cyrUsers);
			await roboChimpClient.$executeRaw`
				INSERT INTO public."user" AS existing (id, bits, cyr_patreon_id, store_bitfield, leagues_completed_tasks_ids)
				VALUES ${values}
				ON CONFLICT (id) DO UPDATE SET
					cyr_patreon_id = EXCLUDED.cyr_patreon_id,
					bits = CASE
						WHEN EXCLUDED.bits @> ARRAY[${Bits.HasEverBeenPatron}]::integer[]
							AND NOT existing.bits @> ARRAY[${Bits.HasEverBeenPatron}]::integer[] THEN existing.bits || ARRAY[${Bits.HasEverBeenPatron}]::integer[]
						ELSE existing.bits
					END
			`;
		}
	}

	private async updateUsersToMatchModel(users: readonly DesiredRobochimpUserState[]) {
		if (users.length === 0) return;
		const values = Prisma.join(
			users.map(
				user => Prisma.sql`(
					${user.id}::bigint,
					${intArraySql(user.nextBits)},
					${user.nextPerkTier}::integer,
					${user.nextPatreonID}::text,
					${user.nextCyrPatreonID}::text
				)`
			)
		);

		await roboChimpClient.$executeRaw`
			UPDATE public."user" AS u
			SET
				bits = desired.bits,
				perk_tier = desired.perk_tier,
				patreon_id = desired.patreon_id,
				cyr_patreon_id = desired.cyr_patreon_id
			FROM (VALUES ${values}) AS desired(id, bits, perk_tier, patreon_id, cyr_patreon_id)
			WHERE u.id = desired.id
		`;
	}

	async fetchPatrons() {
		return (
			await Promise.all(getPatreonCampaignConfigs().map(config => this.fetchPatronsForCampaign(config)))
		).flat();
	}

	async syncGithub() {
		return this.run();
	}

	async changeTier(user: RUser, shouldHave: PatronTier | PerkTier | number) {
		const tier =
			typeof shouldHave === 'number'
				? paidTiers.find(candidate => candidate.perkTier === shouldHave && candidate.source === 'magna')
				: shouldHave;
		if (!tier) {
			throw new Error(`Invalid tier: ${shouldHave}`);
		}

		const groupIDs = await user.findGroup();
		const groupedUsers = await roboChimpClient.user.findMany({
			where: {
				id: {
					in: groupIDs.map(id => BigInt(id))
				}
			},
			select: {
				id: true,
				bits: true,
				perk_tier: true
			},
			orderBy: {
				id: 'asc'
			}
		});

		const targetUserID = user.id;
		const desiredUsers = groupedUsers.map(groupedUser => ({
			...groupedUser,
			nextBits:
				groupedUser.id === targetUserID
					? normalizeBits({
							bits: groupedUser.bits,
							paidBits: [tier.bit],
							markHasEverBeenPatron: true
						})
					: groupedUser.bits
		}));
		const groupPerkTier = Math.max(
			...desiredUsers.map(groupedUser =>
				Math.max(getRoboChimpRolePerkTier(groupedUser.nextBits), getPerkTierFromPaidBits(groupedUser.nextBits))
			),
			PerkTier.Zero
		);

		await roboChimpClient.$transaction(
			desiredUsers.map(groupedUser =>
				roboChimpClient.user.update({
					where: { id: groupedUser.id },
					data: {
						bits: groupedUser.nextBits,
						perk_tier: groupPerkTier
					}
				})
			)
		);

		await onTierChange({
			newTier: groupPerkTier,
			oldTier: Math.max(
				...groupedUsers.map(groupedUser => groupedUser.perk_tier ?? PerkTier.Zero),
				PerkTier.Zero
			),
			discordIDs: groupIDs,
			isFirstTimePatron: groupedUsers.every(groupedUser => !groupedUser.bits.includes(Bits.HasEverBeenPatron))
		});
	}

	async removePerks(user: RUser, reason: string) {
		console.log(`Removing perks from ${user.id} because ${reason}`);
		const groupIDs = await user.findGroup();
		const groupedUsers = await roboChimpClient.user.findMany({
			where: {
				id: {
					in: groupIDs.map(id => BigInt(id))
				}
			},
			select: {
				id: true,
				bits: true,
				perk_tier: true
			}
		});

		const targetUserID = user.id;
		const desiredUsers = groupedUsers.map(groupedUser => ({
			...groupedUser,
			nextBits:
				groupedUser.id === targetUserID
					? normalizeBits({
							bits: groupedUser.bits,
							paidBits: [],
							markHasEverBeenPatron: groupedUser.bits.includes(Bits.HasEverBeenPatron)
						})
					: groupedUser.bits
		}));
		const groupPerkTier = Math.max(
			...desiredUsers.map(groupedUser =>
				Math.max(getRoboChimpRolePerkTier(groupedUser.nextBits), getPerkTierFromPaidBits(groupedUser.nextBits))
			),
			PerkTier.Zero
		);

		await roboChimpClient.$transaction(
			desiredUsers.map(groupedUser =>
				roboChimpClient.user.update({
					where: { id: groupedUser.id },
					data: {
						bits: groupedUser.nextBits,
						perk_tier: groupPerkTier
					}
				})
			)
		);

		await onTierChange({
			newTier: groupPerkTier,
			oldTier: Math.max(
				...groupedUsers.map(groupedUser => groupedUser.perk_tier ?? PerkTier.Zero),
				PerkTier.Zero
			),
			discordIDs: groupIDs,
			isFirstTimePatron: false
		});
	}

	run() {
		if (!this.running) {
			this.running = this.runSync().finally(() => {
				this.running = undefined;
			});
		}
		return this.running;
	}

	private async runSync() {
		if (!globalConfig.isProduction) {
			console.log('Skipping patreon task run because not production');
			return;
		}

		const messages: string[] = [];
		const usersToReconcile = await this.fetchUsersToReconcile();
		const linkedUsers = await this.fetchLinkedUsers();
		const lookupUsers = [
			...new Map([...usersToReconcile, ...linkedUsers].map(user => [user.id.toString(), user])).values()
		];
		const { entitlementsByUserID, patreonIDsByUserID, usersToUpsert } = await this.collectPaidEntitlements(
			lookupUsers,
			messages
		);

		await this.upsertPatreonUsers(usersToUpsert);

		const entitledDiscordIDs = uniqueArr([
			...Object.keys(entitlementsByUserID),
			...Object.keys(patreonIDsByUserID)
		]);
		const roboUsers = await this.fetchUsersToReconcile(entitledDiscordIDs);
		const desiredUsers = new Map<string, DesiredRobochimpUserState>();

		// A campaign we couldn't ask about keeps whatever it granted last time.
		const checkedSources = new Set(getPatreonCampaignConfigs().map(config => config.source));

		for (const user of roboUsers) {
			const discordID = user.id.toString();
			const entitlements = entitlementsByUserID[discordID] ?? [];
			const uncheckedBits = paidTiers
				.filter(tier => !checkedSources.has(tier.source) && user.bits.includes(tier.bit))
				.map(tier => tier.bit);
			const paidBits = uniqueArr([...entitlements.map(entitlement => entitlement.bit), ...uncheckedBits]);
			const nextBits = normalizeBits({
				bits: user.bits,
				paidBits,
				markHasEverBeenPatron: paidBits.length > 0 || user.bits.includes(Bits.HasEverBeenPatron)
			});
			if (
				canGrantOriginalCyrPatronBits() &&
				entitlements.some(entitlement => entitlement.source === 'cyr') &&
				!nextBits.includes(Bits.CyrsOriginalPatrons)
			) {
				nextBits.push(Bits.CyrsOriginalPatrons);
			}
			const nextPerkTier = Math.max(getRoboChimpRolePerkTier(user.bits), getPerkTierFromPaidBits(nextBits));

			desiredUsers.set(discordID, {
				...user,
				nextBits,
				nextPatreonID: patreonIDsByUserID[discordID]?.magna ?? user.patreon_id,
				nextCyrPatreonID: patreonIDsByUserID[discordID]?.cyr ?? user.cyr_patreon_id,
				nextPerkTier
			});
		}

		// Linked accounts share their best tier, the same as the webhook does.
		const groupTiers = new Map<string, number>();
		for (const user of desiredUsers.values()) {
			if (!user.user_group_id) continue;
			const best = Math.max(groupTiers.get(user.user_group_id) ?? PerkTier.Zero, user.nextPerkTier);
			groupTiers.set(user.user_group_id, best);
		}
		for (const user of desiredUsers.values()) {
			if (user.user_group_id) user.nextPerkTier = groupTiers.get(user.user_group_id)!;
		}

		const tierChanges: Array<{
			oldTier: number;
			newTier: number;
			discordIDs: string[];
			isFirstTimePatron: boolean;
		}> = [];

		for (const user of desiredUsers.values()) {
			const oldTier = user.perk_tier ?? PerkTier.Zero;
			if (oldTier === user.nextPerkTier) continue;
			tierChanges.push({
				oldTier,
				newTier: user.nextPerkTier,
				discordIDs: [user.id.toString()],
				isFirstTimePatron: !user.bits.includes(Bits.HasEverBeenPatron)
			});
		}

		const usersToUpdate: DesiredRobochimpUserState[] = [];
		for (const user of desiredUsers.values()) {
			const discordID = user.id.toString();
			const paidBits = getPaidBits(user.nextBits);
			const highestPaidTier = getHighestTierFromBits(paidBits);
			const oldPerkTier = user.perk_tier ?? PerkTier.Zero;

			if (
				!sameNumberArray(user.nextBits, user.bits) ||
				user.nextPerkTier !== oldPerkTier ||
				user.nextPatreonID !== user.patreon_id ||
				user.nextCyrPatreonID !== user.cyr_patreon_id
			) {
				usersToUpdate.push(user);
			}

			if (paidBits.length > 0 || oldPerkTier !== user.nextPerkTier) {
				messages.push(
					`${discordID}: ${highestPaidTier ? `${highestPaidTier.source} tier ${highestPaidTier.number}` : 'no paid tier'}, perk_tier ${user.nextPerkTier}`
				);
			}
		}

		await this.updateUsersToMatchModel(usersToUpdate);

		for (const tierChange of tierChanges) {
			await onTierChange(tierChange);
		}
		await Promise.all(usersToUpdate.map(user => globalClient.fetchRUser(user.id)));

		return messages.filter(notEmpty);
	}
}

export const patreonTask = new PatreonTask();

export function verifyPatreonSecret(body: string, signature?: string | string[]): boolean {
	return getVerifiedPatreonCampaign(body, signature) !== null;
}
