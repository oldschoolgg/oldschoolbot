import { giveBox, spawnBoxCommand, spawnLampCommand } from '@/lib/bso/commands/spawnBoxLampCommand.js';
import { addToDoubleLootTimer, hasUsedDoubleLootThisMonth } from '@/lib/bso/doubleLoot.js';
import { keyCrates } from '@/lib/bso/keyCrates.js';
import { checkEntitlements } from '@/lib/bso/util/entitlementChecker.js';
import { findGroupOfUser } from '@/lib/bso/util/findGroupOfUser.js';
import { repairBrokenItemsFromUser } from '@/lib/bso/util/repairBrokenItems.js';

import { EmbedBuilder, type SpecialResponse, userMention } from '@oldschoolgg/discord';
import {
	formatDuration,
	isValidHexColor,
	PerkTier,
	RoboChimpBit,
	stringMatches,
	stringSearch,
	Time
} from '@oldschoolgg/toolkit';
import { Bank, type Item, type ItemBank, ItemGroups, Items, resolveItems, ToBUniqueTable } from 'oldschooljs';

import type { Activity } from '@/prisma/main.js';
import { Prisma } from '@/prisma/main.js';
import { cachedAutocomplete } from '@/discord/autocompleteCache.js';
import { choicesOf, itemArr, itemOption, monsterOption, skillOption } from '@/discord/index.js';
import { ClueTiers } from '@/lib/clues/clueTiers.js';
import { allStashUnitsFlat } from '@/lib/clues/stashUnits.js';
import { allCLItemsFiltered, allDroppedItems } from '@/lib/data/Collections.js';
import { gnomeRestaurantCL, guardiansOfTheRiftCL, shadesOfMorttonCL } from '@/lib/data/CollectionsExport.js';
import pets from '@/lib/data/pets.js';
import { doMenuWrapper } from '@/lib/menuWrapper.js';
import killableMonsters, { effectiveMonsters, NightmareMonster } from '@/lib/minions/data/killableMonsters/index.js';
import { allOpenables, type UnifiedOpenable } from '@/lib/openables.js';
import type { MinigameName } from '@/lib/settings/minigames.js';
import { Minigames } from '@/lib/settings/minigames.js';
import { Skills } from '@/lib/skilling/skills/index.js';
import { isGroupActivity, isNexActivity, isRaidsActivity, isTOBOrTOAActivity } from '@/lib/util/activityTypeCheck.js';
import { LEADERBOARD_OVERFETCH } from '@/lib/util/leaderboardEligibility.js';
import { makeBankImage } from '@/lib/util/makeBankImage.js';
import { asyncGzip, parseStaticTimeInterval, patronMsg, staticTimeIntervals } from '@/lib/util/smallUtils.js';
import {
	getParsedStashUnits,
	stashUnitBuildAllCommand,
	stashUnitFillAllCommand,
	stashUnitUnfillCommand,
	stashUnitViewCommand
} from '@/mahoji/lib/abstracted_commands/stashUnitsCommand.js';
import { dataPoints, statsCommand } from '@/mahoji/lib/abstracted_commands/statCommand.js';

const skillsVals = Object.values(Skills);

function dateDiff(first: number, second: number) {
	return Math.round((second - first) / (1000 * 60 * 60 * 24));
}

const whereInMassClause = (id: string) =>
	`OR (group_activity = true AND data::jsonb ? 'users' AND data->>'users'::text LIKE '%${id}%')`;

async function activityExport(user: MUser): CommandResponse {
	const allActivities = await prisma.$queryRawUnsafe<
		Activity[]
	>(`SELECT floor(date_part('epoch', start_date)) AS start_date, floor(date_part('epoch', finish_date)) AS finish_date, duration, type, data
FROM activity
WHERE user_id = '${user.id}'
OR (group_activity = true AND data::jsonb ? 'users' AND data->>'users'::text LIKE '%${user.id}%');`);
	let res = ['Start', 'Finish', 'Duration', 'Type', 'Data'].join('\t');
	for (const { start_date, finish_date, duration, type, data } of allActivities) {
		res += `\n${start_date}\t${finish_date}\t${duration}\t${type}\t${JSON.stringify(data)}`;
	}
	const buffer = Buffer.from(res, 'utf-8');
	const zipped = await asyncGzip(buffer);

	return {
		files: [{ name: 'activity-export.txt.gz', buffer: zipped }]
	};
}

async function minionStats(user: MUser) {
	const { id } = user;
	const [[totalActivities], [firstActivity], countsPerActivity, [_totalDuration]] = await Promise.all([
		prisma.$queryRawUnsafe<{ count: bigint }[]>(`SELECT count(id)
FROM activity
WHERE user_id = ${id}
${whereInMassClause(id)};`),
		prisma.$queryRawUnsafe<{ id: string; start_date: Date; type: string }[]>(`SELECT id, start_date, type
FROM activity
WHERE user_id = ${id}
ORDER BY id ASC
LIMIT 1;`),
		prisma.$queryRawUnsafe<{ type: string; qty: bigint }[]>(`
SELECT type, count(type) as qty
FROM activity
WHERE user_id = ${id}
${whereInMassClause(id)}
GROUP BY type
ORDER BY qty DESC
LIMIT 15;`),
		prisma.$queryRawUnsafe<{ sum: bigint }[]>(`
SELECT sum(duration)
FROM activity
WHERE user_id = ${id}
${whereInMassClause(id)};`)
	]);

	const totalDuration = Number(_totalDuration.sum);
	const firstActivityDate = new Date(firstActivity.start_date);

	const diff = dateDiff(firstActivityDate.getTime(), Date.now());
	const perDay = totalDuration / diff;

	return `**Total Activities:** ${totalActivities.count}
**Common Activities:** ${countsPerActivity
		.slice(0, 3)
		.map(i => `${i.qty}x ${i.type}`)
		.join(', ')}
**Total Minion Activity:** ${formatDuration(totalDuration)}
**First Activity:** ${firstActivity.type} ${firstActivityDate.toLocaleDateString('en-CA')}
**Average Per Day:** ${formatDuration(perDay)}
`;
}

async function clueGains(interval: string, tier?: string, ironmanOnly?: boolean) {
	if (!parseStaticTimeInterval(interval)) {
		return 'Invalid time interval.';
	}

	let tierFilter = '';
	let title = '';

	if (tier) {
		const clueTier = ClueTiers.find(t => t.name.toLowerCase() === tier.toLowerCase());
		if (!clueTier) return 'Invalid clue scroll tier.';
		const tierId = clueTier.id;
		tierFilter = `AND (a."data"->>'ci')::int = ${tierId}`;
		title = `Highest ${clueTier.name} clue scroll completions in the past ${interval}`;
	} else {
		title = `Highest All clue scroll completions in the past ${interval}`;
	}

	const query = `SELECT a.user_id::text, SUM((a."data"->>'q')::int) AS qty, MAX(a.finish_date) AS lastDate
	  FROM activity a
	  JOIN users u ON a.user_id::text = u.id
	  WHERE a.type = 'ClueCompletion'
	  AND a.finish_date >= now() - interval '1 ${interval}' AND a.completed = true
	  ${ironmanOnly ? ' AND u."minion.ironman" = true' : ''}
	  ${tierFilter}
	  GROUP BY a.user_id
	  ORDER BY qty DESC, lastDate ASC
	  LIMIT 10`;

	const res = await prisma.$queryRawUnsafe<{ user_id: string; qty: number }[]>(query);

	if (res.length === 0) {
		return 'No results found.';
	}

	let place = 0;
	const embed = new EmbedBuilder()
		.setTitle(title)
		.setDescription(
			(
				await Promise.all(
					res.map(
						async i =>
							`${++place}. **${await Cache.getBadgedUsername(i.user_id)}**: ${Number(i.qty).toLocaleString()}`
					)
				)
			).join('\n')
		);

	return { embeds: [embed] };
}

interface XPRecord {
	user: string;
	total_xp: number;
	lastDate: string;
}

async function executeXPGainsQuery(
	intervalValue: string,
	skillId: string | undefined,
	ironmanOnly: boolean
): Promise<XPRecord[]> {
	const query = `
        SELECT
            x.user_id::text AS user,
            sum(x.xp) AS total_xp,
            max(x.date) AS lastDate
        FROM
            xp_gains AS x
        INNER JOIN
            users AS u ON u.id = x.user_id::text
        WHERE
            x.date > now() - INTERVAL '1 ${intervalValue}'
            ${skillId ? `AND x.skill = '${skillId}'` : ''}
            ${ironmanOnly ? ' AND u."minion.ironman" = true' : ''}
        GROUP BY
            x.user_id
        ORDER BY
            total_xp DESC,
            lastDate ASC
        LIMIT 10;
    `;

	const result = await prisma.$queryRawUnsafe<XPRecord[]>(query);
	return result;
}

async function xpGains(interval: string, skill?: string, ironmanOnly?: boolean) {
	if (!parseStaticTimeInterval(interval)) {
		return 'Invalid time interval.';
	}

	const skillObj = skill
		? skillsVals.find(_skill => _skill.aliases.some(name => stringMatches(name, skill)))
		: undefined;

	const xpRecords = await executeXPGainsQuery(interval, skillObj?.id, Boolean(ironmanOnly));

	if (xpRecords.length === 0) {
		return 'No results found.';
	}

	let place = 0;
	const embed = new EmbedBuilder()
		.setTitle(`Highest ${skillObj ? skillObj.name : 'Overall'} XP Gains in the past ${interval}`)
		.setDescription(
			(
				await Promise.all(
					xpRecords.map(
						async record =>
							`${++place}. **${await Cache.getBadgedUsername(record.user)}**: ${Number(record.total_xp).toLocaleString()} XP`
					)
				)
			).join('\n')
		);

	return { embeds: [embed] };
}

export async function kcGains(interval: string, monsterName: string, ironmanOnly?: boolean): CommandResponse {
	if (!parseStaticTimeInterval(interval)) {
		return 'Invalid time interval.';
	}

	const monster = effectiveMonsters.find(
		k => stringMatches(k.name, monsterName) || k.aliases.some(a => stringMatches(a, monsterName))
	);

	if (!monster) {
		return 'Invalid monster.';
	}

	const queryActivityType = killableMonsters.some(k => k.name === monster.name)
		? `'MonsterKilling' AND (a."data"->>'mi')::int = ${monster.id}`
		: `'${monster.name.replace(/\s+/g, '')}'`;

	const query = `
    SELECT a.user_id::text, SUM(COALESCE((a."data"->>'q')::int, (a."data"->>'quantity')::int, (a."data"->>'qty')::int)) AS qty, MAX(a.finish_date) AS lastDate
    FROM activity a
    JOIN users u ON a.user_id::text = u.id
    WHERE a.type = ${queryActivityType}
    AND a.finish_date >= now() - interval '1 ${interval}'
    AND a.completed = true
    ${ironmanOnly ? ' AND u."minion.ironman" = true' : ''}
    GROUP BY a.user_id
    ORDER BY qty DESC, lastDate ASC
    LIMIT 10`;

	const res = await prisma.$queryRawUnsafe<{ user_id: string; qty: number }[]>(query);

	if (res.length === 0) {
		return 'No results found.';
	}

	let place = 0;
	const embed = new EmbedBuilder()
		.setTitle(`Highest ${monster.name} KC gains in the past ${interval}`)
		.setDescription(
			(
				await Promise.all(
					res.map(
						async i =>
							`${++place}. **${await Cache.getBadgedUsername(i.user_id)}**: ${Number(i.qty).toLocaleString()}`
					)
				)
			).join('\n')
		);

	return { embeds: [embed] };
}

interface DrystreakMinigame {
	name: string;
	key: MinigameName;
	items: number[];
}

const dryStreakMinigames: DrystreakMinigame[] = [
	{
		name: 'Theatre of Blood (ToB)',
		key: 'tob',
		items: ToBUniqueTable.allItems
	},
	{
		name: 'Fishing Trawler',
		key: 'fishing_trawler',
		items: ItemGroups.anglerOutfit
	},
	{
		name: 'Gnome Restaurant',
		key: 'gnome_restaurant',
		items: gnomeRestaurantCL
	},
	{
		name: 'Gauntlet',
		key: 'gauntlet',
		items: resolveItems(['Crystal weapon seed', 'Crystal armour seed', 'Enhanced crystal weapon seed', 'Youngllef'])
	},
	{
		name: 'Inferno',
		key: 'inferno',
		items: resolveItems(['Jal-nib-rek'])
	},
	{
		name: 'Wintertodt',
		key: 'wintertodt',
		items: resolveItems(['Tome of fire', 'Phoenix', 'Bruma torch', 'Warm gloves', 'Wintertoad'])
	},
	{
		name: 'Tombs of Amascut',
		key: 'tombs_of_amascut',
		items: ItemGroups.toaCL
	},
	{
		name: 'Shades of Morton',
		key: 'shades_of_morton',
		items: shadesOfMorttonCL
	},
	{
		name: 'Baxtorian Bathhouses',
		key: 'bax_baths',
		items: resolveItems(['Inferno adze', 'Flame gloves', 'Ring of fire', 'Phoenix eggling'])
	},
	{
		name: 'Monkey Rumble',
		key: 'monkey_rumble',
		items: resolveItems([
			'Monkey egg',
			'Marimbo statue',
			'Monkey dye',
			'Banana enchantment scroll',
			'Rumble token',
			'Big banana',
			'Monkey crate'
		])
	}
];

interface DrystreakEntity {
	name: string;
	items: number[];
	run: (args: {
		item: Item;
		ironmanOnly: boolean;
		interaction: MInteraction;
	}) => Promise<
		string | CommandResponse | SpecialResponse.PaginatedMessageResponse | { id: string; val: number | string }[]
	>;
	format: (num: number | string) => string;
}

function convertOpenableToDryStreakEntity(openable: UnifiedOpenable): DrystreakEntity {
	return {
		name: openable.name,
		items: openable.allItems,
		run: async ({ item, ironmanOnly }) => {
			const result = await prisma.$queryRawUnsafe<
				{ id: string; val: number }[]
			>(`SELECT id, ("openable_scores"->>'${openable.id}')::int AS val
FROM users
INNER JOIN "user_stats" ON "user_stats"."user_id"::text = "users"."id"
WHERE "collectionLogBank"->>'${item.id}' IS NULL
AND "openable_scores"->>'${openable.id}' IS NOT NULL
${ironmanOnly ? 'AND "minion.ironman" = true' : ''}
ORDER BY ("openable_scores"->>'${openable.id}')::int DESC
LIMIT 10;`);
			return result;
		},
		format: val => `${val.toLocaleString()} ${openable.name}`
	};
}

export const dryStreakEntities: DrystreakEntity[] = [
	{
		name: 'Halloween Mini-Minigames',
		items: resolveItems([
			'Spooky gear frame unlock',
			'Kuro',
			'Spooky cat ears',
			'Pumpkinpole',
			'Gastly ghost cape',
			'Spooky box'
		]),
		run: async ({ item, ironmanOnly }) => {
			const result = await prisma.$queryRawUnsafe<
				{ id: string; val: number }[]
			>(`SELECT user_id::text AS id, COUNT(1) as val
FROM activity WHERE
user_id IN (SELECT id::bigint FROM users WHERE "collectionLogBank"->'${item.id}' IS NULL
${ironmanOnly ? ' AND "minion.ironman" = TRUE' : ''})
AND type = 'HalloweenMiniMinigame' GROUP BY user_id
ORDER BY val DESC LIMIT 10`);
			return result;
		},
		format: num => `${num} Mini-Minigames`
	},
	{
		name: 'Baby chinchompa',
		items: resolveItems(['Baby chinchompa (gold)']),
		run: ({ item, ironmanOnly }) => {
			const petId = item.id.toString();
			return prisma.$queryRaw<{ id: string; val: number }[]>`
				SELECT users.id, (metamorph_tracking->>${petId}::text)::int AS val
				FROM user_stats
				INNER JOIN users ON users.id = user_stats.user_id::text
				WHERE (metamorph_tracking->>${petId}::text)::int > 0
					AND COALESCE((users."collectionLogBank"->>${petId}::text)::int, 0) = 0
					${ironmanOnly ? Prisma.sql`AND "minion.ironman" = true` : Prisma.empty}
				ORDER BY val DESC, user_stats.user_id
				LIMIT 10
			`;
		},
		format: num => `${num.toLocaleString()} rolls`
	},
	{
		name: 'Gold Chinchompa',
		items: resolveItems(['Baby chinchompa (gold)']),
		run: async ({ item, ironmanOnly, interaction }) => {
			const petId = item.id.toString();
			const limit = 50;
			const users = await prisma.$queryRaw<{ id: string; score: number }[]>`
				SELECT users.id, (metamorph_tracking->>${petId}::text)::int AS score
				FROM user_stats
				INNER JOIN users ON users.id = user_stats.user_id::text
				WHERE (metamorph_tracking->>${petId}::text)::int > 0
					AND (users."collectionLogBank"->>${petId}::text)::int > 0
					${ironmanOnly ? Prisma.sql`AND "minion.ironman" = true` : Prisma.empty}
				ORDER BY score DESC, user_stats.user_id
				LIMIT ${limit * LEADERBOARD_OVERFETCH}
			`;
			return doMenuWrapper({
				limit,
				interaction,
				ironmanOnly,
				users,
				title: `${item.name} Metamorph Leaderboard`,
				formatter: score => `${score.toLocaleString()} rolls`
			});
		},
		format: num => `${num.toLocaleString()} rolls`
	},
	{
		name: 'Herbiboar',
		items: resolveItems(['Herbi']),
		run: async ({ item, ironmanOnly }) => {
			const creatureId = 'Herbiboar';
			const itemId = item.id.toString();
			const result = await prisma.$queryRaw<{ id: string; val: number }[]>(Prisma.sql`
SELECT "users"."id", ("creature_scores"->>${creatureId})::int AS val
FROM users
INNER JOIN "user_stats" ON "user_stats"."user_id"::text = "users"."id"
WHERE "collectionLogBank"->>${itemId} IS NULL
AND "creature_scores"->>${creatureId} IS NOT NULL
${ironmanOnly ? Prisma.sql`AND "minion.ironman" = true` : Prisma.empty}
ORDER BY ("creature_scores"->>${creatureId})::int DESC
LIMIT 10;`);
			return result;
		},
		format: num => `${num.toLocaleString()} Catches`
	},
	{
		name: 'Chambers of Xeric (CoX)',
		items: resolveItems([
			'Dexterous prayer scroll',
			'Arcane prayer scroll',
			'Twisted buckler',
			'Dragon hunter crossbow',
			"Dinh's bulwark",
			'Ancestral hat',
			'Ancestral robe top',
			'Ancestral robe bottom',
			'Dragon claws',
			'Elder maul',
			'Kodai insignia',
			'Twisted bow',
			'Olmlet'
		]),
		run: async ({ item, ironmanOnly }) => {
			const result = await prisma.$queryRawUnsafe<
				{ id: string; points: number; raids_total_kc: number }[]
			>(`SELECT "users"."id", "user_stats".total_cox_points AS points, "minigames"."raids" + "minigames"."raids_challenge_mode" AS raids_total_kc
FROM user_stats
INNER JOIN "users" on "users"."id" = "user_stats"."user_id"::text
INNER JOIN "minigames" on "minigames"."user_id" = "user_stats"."user_id"::text
WHERE "collectionLogBank"->>'${item.id}' IS NULL
${ironmanOnly ? ' AND "minion.ironman" = true' : ''}
ORDER BY "user_stats".total_cox_points DESC
LIMIT 10;`);
			return result.map(i => ({
				id: i.id,
				val: `${i.points.toLocaleString()} points / ${i.raids_total_kc} KC`
			}));
		},
		format: num => num.toString()
	},
	{
		name: 'Nightmare',
		items: resolveItems([
			"Inquisitor's mace",
			"Inquisitor's great helm",
			"Inquisitor's hauberk",
			"Inquisitor's plateskirt",
			'Nightmare staff',
			'Eldritch orb',
			'Volatile orb',
			'Harmonised orb'
		]),
		run: async ({ item, ironmanOnly }) => {
			const result = await prisma.$queryRawUnsafe<
				{ id: string; val: number }[]
			>(`SELECT "id", ("monster_scores"->>'${NightmareMonster.id}')::int AS val
		   FROM users
		   INNER JOIN "user_stats" ON "user_stats"."user_id"::text = "users"."id"
		   WHERE "collectionLogBank"->>'${item.id}' IS NULL
		   AND "monster_scores"->>'${NightmareMonster.id}' IS NOT NULL
		   ${ironmanOnly ? 'AND "minion.ironman" = true' : ''}
		   ORDER BY ("monster_scores"->>'${NightmareMonster.id}')::int DESC
		   LIMIT 10;`);
			return result;
		},

		format: num => `${num.toLocaleString()} KC`
	},
	{
		name: 'Barbarian Assault (Pet penance queen)',
		items: resolveItems(['Pet penance queen']),
		run: async ({ item, ironmanOnly }) => {
			const result = await prisma.$queryRawUnsafe<{ id: string; val: number }[]>(`SELECT "id", high_gambles AS val
				   FROM users
				   INNER JOIN "user_stats" ON "user_stats"."user_id"::text = "users"."id"
				   WHERE "collectionLogBank"->>'${item.id}' IS NULL
				   AND high_gambles > 0
				   ${ironmanOnly ? 'AND "minion.ironman" = true' : ''}
				   ORDER BY high_gambles DESC
				   LIMIT 10;`);
			return result;
		},
		format: num => `${num.toLocaleString()} Gambles`
	},
	{
		name: 'Guardians of the Rift',
		items: guardiansOfTheRiftCL,
		run: async ({ item, ironmanOnly }) => {
			const result = await prisma.$queryRawUnsafe<
				{ id: string; val: number }[]
			>(`SELECT users.id, gotr_rift_searches AS val
            FROM users
            INNER JOIN "user_stats" "userstats" on "userstats"."user_id"::text = "users"."id"
            WHERE "collectionLogBank"->>'${item.id}' IS NULL
            ${ironmanOnly ? ' AND "minion.ironman" = true' : ''}
            ORDER BY gotr_rift_searches DESC
            LIMIT 10;`);
			return result;
		},
		format: num => `${num.toLocaleString()} Rift Searches`
	},
	{
		name: 'Evil Chicken Outfit',
		items: ItemGroups.evilChickenOutfit,
		run: async ({ item, ironmanOnly }) => {
			const result = await prisma.$queryRawUnsafe<{ id: string; val: number }[]>(`
            SELECT *
			FROM
			(
			SELECT users.id::text
            , COALESCE(SUM((bird_eggs_offered_bank->>'5076')::int),0)
                + COALESCE(SUM((bird_eggs_offered_bank->>'5077')::int),0)
                + COALESCE(SUM((bird_eggs_offered_bank->>'5078')::int),0) AS val
            FROM users
            INNER JOIN "user_stats" "userstats" on "userstats"."user_id"::text = "users"."id"
            WHERE "collectionLogBank"->>'${item.id}' IS NULL
            ${ironmanOnly ? ' AND "minion.ironman" = true' : ''}
            GROUP BY users.id
            ORDER BY val DESC
            LIMIT 10
			)
			AS eggs
			WHERE eggs.val > 0;`);
			return result;
		},
		format: num => `${num.toLocaleString()} Bird Eggs Offered`
	},
	{
		name: 'Random Events',
		items: resolveItems(['Stale baguette']),
		run: async ({ ironmanOnly }) => {
			const result = await prisma.$queryRawUnsafe<
				{ id: string; mbox_opens: number; baguettes_received: number }[]
			>(`SELECT id, (openable_scores->>'6199')::int AS mbox_opens, ("collectionLogBank"->>'6961')::int AS baguettes_received,

(openable_scores->>'6199')::int + (("collectionLogBank"->>'6961')::int * 4) AS factor

FROM users
INNER JOIN "user_stats" ON "user_stats"."user_id"::text = "users"."id"
WHERE "collectionLogBank"->>'6199' IS NOT NULL
AND "collectionLogBank"->>'6961' IS NOT NULL
AND "collectionLogBank"->>'20590' IS NULL
AND openable_scores->>'6199' IS NOT NULL
AND (openable_scores->>'6199')::int > 3
${ironmanOnly ? 'AND "minion.ironman" = true' : ''}
ORDER BY factor DESC
LIMIT 10;`);
			return result.map(i => ({
				id: i.id,
				val: `${i.mbox_opens} Mystery box Opens, ${i.baguettes_received} Baguettes`
			}));
		},
		format: num => `${num.toLocaleString()}`
	},
	{
		name: 'Superior Slayer Creatures',
		items: resolveItems(['Imbued heart', 'Eternal gem']),
		run: async ({ ironmanOnly, item }) => {
			const result = await prisma.$queryRawUnsafe<
				{ id: string; slayer_superior_count: number }[]
			>(`SELECT id, slayer_superior_count
FROM users
INNER JOIN "user_stats" ON "user_stats"."user_id"::text = "users"."id"
WHERE "collectionLogBank"->>'${item.id}' IS NULL
${ironmanOnly ? 'AND "minion.ironman" = true' : ''}
ORDER BY slayer_superior_count DESC
LIMIT 10;`);
			return result.map(i => ({
				id: i.id,
				val: `${i.slayer_superior_count} Superiors Slayed`
			}));
		},
		format: num => `${num.toLocaleString()}`
	}
];
for (const minigame of dryStreakMinigames) {
	dryStreakEntities.push({
		name: minigame.name,
		items: minigame.items,
		run: async ({ item, ironmanOnly }) => {
			const minigameObj = Minigames.find(i => i.column === minigame.key)!;
			const result = await prisma.$queryRawUnsafe<{ id: string; val: number }[]>(`SELECT users.id, "minigame"."${
				minigameObj.column
			}" AS val
FROM users
INNER JOIN "minigames" "minigame" on "minigame"."user_id" = "users"."id"::text
WHERE "collectionLogBank"->>'${item.id}' IS NULL
${ironmanOnly ? ' AND "minion.ironman" = true' : ''}
ORDER BY "minigame"."${minigameObj.column}" DESC
LIMIT 10;`);
			return result;
		},
		format: num => `${num.toLocaleString()} KC`
	});
}

for (const crate of keyCrates) {
	dryStreakEntities.push({
		name: crate.item.name,
		items: crate.table.allItems,
		run: async ({ item, ironmanOnly }) => {
			const result = await prisma.$queryRawUnsafe<{ id: string; val: number }[]>(`
SELECT user_id::text AS id, (openable_scores->>'${crate.item.id}')::int AS val
FROM user_stats
INNER JOIN "users" ON users.id = user_stats.user_id::text
WHERE (openable_scores->>'${crate.item.id}')::int > 0
AND "collectionLogBank"->>'${item.id}' IS NULL
${ironmanOnly ? ' AND "minion.ironman" = true' : ''}
ORDER BY val DESC
LIMIT 5;
`);
			return result;
		},
		format: num => `${num.toLocaleString()} Opens`
	});
}

const names = new Set();
for (const openable of allOpenables) {
	if (openable.allItems.length > 0 && !names.has(openable.name)) {
		dryStreakEntities.push(convertOpenableToDryStreakEntity(openable));
		names.add(openable.name);
	}
}

function findDryStreakEntity(sourceName: string) {
	return dryStreakEntities.find(
		e =>
			stringMatches(e.name, sourceName) ||
			allOpenables.some(o => o.name === e.name && o.aliases.some(alias => stringMatches(alias, sourceName)))
	);
}

async function dryStreakCommand(sourceName: string, itemName: string, ironmanOnly: boolean, interaction: MInteraction) {
	const item = Items.getItem(itemName);
	if (!item) return 'Invalid item.';
	const entity = findDryStreakEntity(sourceName);

	if (entity) {
		if (!entity.items.includes(item.id)) {
			return `That's not a valid item dropped for this thing, valid items are: ${entity.items
				.map(id => Items.itemNameFromId(id))
				.join(', ')}.`;
		}

		const result = await entity.run({ item, ironmanOnly, interaction });
		if (typeof result === 'string') return result;
		if (!Array.isArray(result)) return result;
		if (result.length === 0) return 'No results found.';

		return `**Dry Streaks for ${item.name} from ${entity.name}:**\n${(
			await Promise.all(
				result.map(async ({ id, val }) => `${await Cache.getBadgedUsername(id)}: ${entity.format(val || -1)}`)
			)
		).join('\n')}`;
	}

	const mon = effectiveMonsters.find(mon => mon.aliases.some(alias => stringMatches(alias, sourceName)));
	if (!mon) {
		return "That's not a valid monster or minigame.";
	}

	const ironmanPart = ironmanOnly ? 'AND "minion.ironman" = true' : '';
	const key = 'monster_scores';
	const { id } = mon;
	const query = `SELECT id, "${key}"->>'${id}' AS "KC"
				FROM users
				INNER JOIN "user_stats" ON "user_stats"."user_id"::text = "users"."id"
				WHERE "collectionLogBank"->>'${item.id}' IS NULL
						AND "${key}"->>'${id}' IS NOT NULL
						${ironmanPart}
				ORDER BY ("${key}"->>'${id}')::int DESC
				LIMIT 10;`;

	const result =
		await prisma.$queryRawUnsafe<
			{
				id: string;
				KC: string;
			}[]
		>(query);

	if (result.length === 0) return 'No results found.';

	return `**Dry Streaks for ${item.name} from ${mon.name}:**\n${(
		await Promise.all(
			result.map(
				async ({ id, KC }) =>
					`${await Cache.getBadgedUsername(id)}: ${Number.parseInt(KC, 10).toLocaleString()}`
			)
		)
	).join('\n')}`;
}

async function mostDrops(user: MUser, itemName: string, filter: string) {
	const item = Items.getItem(itemName);
	const ironmanPart =
		filter === 'Irons Only'
			? 'AND "minion.ironman" = true'
			: filter === 'Mains Only'
				? 'AND "minion.ironman" = false'
				: '';
	if (!item) return "That's not a valid item.";
	if (!allDroppedItems.includes(item.id) && !user.isMod) {
		return "You can't check this item, because it's not on any collection log.";
	}

	const query = `SELECT "id", "collectionLogBank"->>'${item.id}' AS "qty" FROM users WHERE "collectionLogBank"->>'${item.id}' IS NOT NULL ${ironmanPart} ORDER BY ("collectionLogBank"->>'${item.id}')::int DESC LIMIT 10;`;

	const result =
		await prisma.$queryRawUnsafe<
			{
				id: string;
				qty: string;
			}[]
		>(query);

	if (result.length === 0) return 'No results found.';

	return `**Most '${item.name}' received:**\n${(
		await Promise.all(
			result.map(
				async ({ id, qty }) =>
					`${result.length < 10 ? '(Anonymous)' : await Cache.getBadgedUsername(id)}: ${Number.parseInt(qty, 10).toLocaleString()}`
			)
		)
	).join('\n')}`;
}

async function checkMassesCommand(guildId: string | null) {
	if (!guildId) return 'This can only be used in a server.';
	const channelIds = await globalClient.fetchChannelsOfGuild(guildId);

	const masses = (
		await prisma.activity.findMany({
			where: {
				completed: false,
				group_activity: true,
				channel_id: { in: channelIds.map(c => BigInt(c.id)) }
			},
			orderBy: {
				finish_date: 'asc'
			}
		})
	)
		.map(_act => ActivityManager.convertStoredActivityToFlatActivity(_act))
		.filter(m => (isRaidsActivity(m) || isGroupActivity(m) || isTOBOrTOAActivity(m)) && m.users.length > 1);

	if (masses.length === 0) {
		return 'There are no active masses in this server.';
	}
	const now = Date.now();
	const massStr = masses
		.map(m => {
			const remainingTime =
				isTOBOrTOAActivity(m) || isNexActivity(m)
					? m.finishDate - m.duration + m.fakeDuration - now
					: m.finishDate - now;
			if ('users' in m) {
				return [
					remainingTime,
					`${m.type}${m.type === 'Raids' && m.challengeMode ? ' CM' : ''}: ${m.users.length} users (<#${
						m.channelId
					}> in ${formatDuration(remainingTime, true)})`
				];
			}
			return null;
		})
		.filter((m): m is [number, string] => m !== null)
		.sort((a, b) => (a![0] < b![0] ? -1 : a![0] > b![0] ? 1 : 0))
		.map(m => m![1])
		.join('\n');
	return `**Masses in this server:**
${massStr}`.slice(0, 1999);
}

function calcTime(perkTier: PerkTier) {
	for (const [bit, dur] of [
		[PerkTier.Seven, Time.Minute * 90],
		[PerkTier.Six, Time.Minute * 40],
		[PerkTier.Five, Time.Minute * 20]
	] as const) {
		if (perkTier === bit) return dur;
	}
	throw new Error('User is not a Tier 4+ Patron');
}

async function patronTriggerDoubleLoot(user: MUser) {
	const perkTier = await user.fetchPerkTier();
	if (perkTier < PerkTier.Five) {
		return 'Only T4, T5 or T6 patrons can use this command.';
	}

	const lastTime = user.user.last_patron_double_time_trigger;
	if (hasUsedDoubleLootThisMonth(lastTime)) {
		return 'This command is still on cooldown, you can use it again on the 1st of next month.';
	}

	const time = calcTime(perkTier);

	const group = await findGroupOfUser(user.id);
	await prisma.user.updateMany({
		where: {
			id: {
				in: group
			}
		},
		data: {
			last_patron_double_time_trigger: new Date()
		}
	});

	await addToDoubleLootTimer(
		time,
		`${userMention(user.id)} used their monthly Tier ${perkTier - 1} double loot time`
	);
	return `Added ${formatDuration(time)} of double loot.`;
}

async function purpleColorConfig(user: MUser, color?: string) {
	if (!(await checkEntitlements(user, [{ bitfield: RoboChimpBit.CyrTier5 }])).success) {
		return 'You need Cyr Tier 5 or higher to change this setting.';
	}
	if (color === 'reset') {
		await user.update({ bank_bg_purple_color: null });
		return 'Reset your collection log highlight color.';
	}
	if (!color) {
		return user.user.bank_bg_purple_color
			? `Your collection log highlight color is \`${user.user.bank_bg_purple_color}\`.`
			: 'Your collection log highlight color is the default purple.';
	}

	color = color.toUpperCase();
	if (!isValidHexColor(color)) {
		return "That's not a valid hex color. It needs to be 7 characters long, starting with '#', for example: #4E42F5.";
	}
	await user.update({ bank_bg_purple_color: color });
	return `Your collection log highlight color is now \`${color}\`.`;
}

async function purpleGlowConfig(user: MUser, enabled?: boolean) {
	if (!(await checkEntitlements(user, [{ bitfield: RoboChimpBit.CyrTier5 }])).success) {
		return 'You need Cyr Tier 5 or higher to change this setting.';
	}
	if (enabled === undefined) {
		return user.user.bank_bg_purple_glow
			? 'Your collection log highlight glow is enabled.'
			: 'Your collection log highlight glow is disabled.';
	}
	await user.update({ bank_bg_purple_glow: enabled || null });
	return `Your collection log highlight glow is ${enabled ? 'enabled' : 'disabled'}.`;
}

export const toolsCommand = defineCommand({
	name: 'tools',
	description: 'Various tools and miscellaneous commands.',
	options: [
		{
			name: 'patron',
			description: 'Tools that only patrons can use.',
			type: 'SubcommandGroup',
			options: [
				{
					type: 'Subcommand',
					name: 'purple_color',
					description: 'Set your new collection log item highlight color.',
					options: [
						{
							type: 'String',
							name: 'color',
							description: 'A hex color, or reset for the default purple.',
							required: false
						}
					]
				},
				{
					type: 'Subcommand',
					name: 'purple_glow',
					description: 'Toggle the glow around new collection log items.',
					options: [
						{
							type: 'Boolean',
							name: 'enabled',
							description: 'Enable or disable the glow.',
							required: false
						}
					]
				},
				{
					type: 'Subcommand',
					name: 'clue_gains',
					description: "Show's who has the highest clue scroll completions for a given time period.",
					options: [
						{
							type: 'String',
							name: 'time',
							description: 'The time period.',
							required: true,
							choices: choicesOf(staticTimeIntervals)
						},
						{
							type: 'String',
							name: 'tier',
							description: 'The tier of clue scroll.',
							required: false,
							autocomplete: async ({ value }: StringAutoComplete) => {
								return [...ClueTiers.map(i => ({ name: i.name, value: i }))]
									.filter(i => (!value ? true : i.name.toLowerCase().includes(value.toLowerCase())))
									.map(i => ({ name: i.name, value: i.name }));
							}
						},
						{
							type: 'Boolean',
							name: 'ironman',
							description: 'Only check ironmen accounts.',
							required: false
						}
					]
				},
				{
					type: 'Subcommand',
					name: 'kc_gains',
					description: "Show's who has the highest KC gains for a given time period.",
					options: [
						{
							type: 'String',
							name: 'time',
							description: 'The time period.',
							required: true,
							choices: choicesOf(['day', 'week', 'month'])
						},
						monsterOption,
						{
							type: 'Boolean',
							name: 'ironman',
							description: 'Only check ironmen accounts.',
							required: false
						}
					]
				},
				{
					type: 'Subcommand',
					name: 'xp_gains',
					description: "Show's who has the highest XP gains for a given time period.",
					options: [
						{
							type: 'String',
							name: 'time',
							description: 'The time period.',
							required: true,
							choices: choicesOf(['day', 'week', 'month'])
						},
						skillOption,
						{
							type: 'Boolean',
							name: 'ironman',
							description: 'Only check ironmen accounts.',
							required: false
						}
					]
				},
				{
					type: 'Subcommand',
					name: 'drystreak',
					description:
						'Show the longest dry streaks for a drop from a boss, minigame, clue scroll, or other source.',
					options: [
						{
							type: 'String',
							name: 'source',
							description: 'The source of the item – a monster, minigame, clue, etc.',
							required: true,
							autocomplete: async ({ value }: StringAutoComplete) => {
								return [
									...dryStreakEntities.map(i => ({ name: i.name, value: i })),
									...effectiveMonsters
								]
									.filter(i => (!value ? true : i.name.toLowerCase().includes(value.toLowerCase())))
									.map(i => ({ name: i.name, value: i.name }));
							}
						},
						{
							...itemOption(),
							required: true,
							autocomplete: async ({ value, options }: StringAutoComplete) => {
								const source = options.source ?? '';
								const entity = findDryStreakEntity(source);
								const monster = entity
									? undefined
									: killableMonsters.find(m =>
											[m.name, ...m.aliases].some(alias => stringMatches(alias, source))
										);
								const table = monster?.table;
								const drops = entity
									? new Set(entity.items)
									: table && 'allItems' in table && Array.isArray(table.allItems)
										? new Set([...table.allItems, ...(monster?.uniques ?? []).flat()])
										: undefined;
								const query = value.toLowerCase();
								return itemArr
									.filter(
										item =>
											item.key.includes(query) &&
											(entity || allCLItemsFiltered.has(item.id)) &&
											(!drops || drops.has(item.id))
									)
									.slice(0, 25)
									.map(item => ({ name: item.name, value: String(item.id) }));
							}
						},
						{
							type: 'Boolean',
							name: 'ironman',
							description: 'Only check ironmen accounts.',
							required: false
						}
					]
				},
				{
					type: 'Subcommand',
					name: 'mostdrops',
					description:
						"Show's which players have received the most drops of an item, based on their collection log.",
					options: [
						{
							...itemOption(),
							required: true
						},
						{
							type: 'String',
							name: 'filter',
							description: 'Filter by account type.',
							required: false,
							choices: choicesOf(['Both', 'Irons Only', 'Mains Only'])
						}
					]
				},
				{
					type: 'Subcommand',
					name: 'sacrificed_bank',
					description: 'Shows an image containing all your sacrificed items.'
				},
				{
					type: 'Subcommand',
					name: 'cl_bank',
					description: 'Shows a bank image containing all items in your collection log.',
					options: [
						{
							type: 'String',
							name: 'format',
							description: 'Bank Image or Json format?',
							required: false,
							choices: choicesOf(['bank', 'json'])
						}
					]
				},
				{
					type: 'Subcommand',
					name: 'minion_stats',
					description: 'Shows statistics about your minion.'
				},
				{
					type: 'Subcommand',
					name: 'give_box',
					description: 'Allows you to give a mystery box to a friend.',
					options: [
						{
							type: 'User',
							name: 'user',
							description: 'The user you want to give a box too.',
							required: true
						}
					]
				},
				{
					type: 'Subcommand',
					name: 'spawnlamp',
					description: 'Allows you to spawn a lamp.'
				},
				{
					type: 'Subcommand',
					name: 'spawnbox',
					description: 'Allows you to spawn a mystery box.'
				},
				{
					type: 'Subcommand',
					name: 'activity_export',
					description: 'Export all your activities (For advanced users).'
				},
				{
					type: 'Subcommand',
					name: 'stats',
					description: 'Check various stats.',
					options: [
						{
							type: 'String',
							name: 'stat',
							description: 'The stat you want to check',
							autocomplete: async ({ value }: StringAutoComplete) => {
								return dataPoints
									.map(i => i.name)
									.filter(i => (!value ? true : i.toLowerCase().includes(value.toLowerCase())))
									.map(i => ({
										name: i,
										value: i
									}));
							},
							required: true
						}
					]
				},
				{
					type: 'Subcommand',
					name: 'doubleloot',
					description: 'Add double loot time.'
				}
			]
		},
		{
			name: 'user',
			description: 'Various tools for yourself.',
			type: 'SubcommandGroup',
			options: [
				{
					type: 'Subcommand',
					name: 'mypets',
					description: 'See the chat pets you have.'
				},
				{
					type: 'Subcommand',
					name: 'temp_cl',
					description: 'Manage and view your temporary CL.',
					options: [
						{
							type: 'Boolean',
							name: 'reset',
							description: 'Reset your temporary CL.',
							required: false
						}
					]
				},
				{
					type: 'Subcommand',
					name: 'checkmasses',
					description: 'Check the masses going on in the server.'
				},
				{
					type: 'Subcommand',
					name: 'fixbank',
					description: 'Fix broken items in your bank/gear/etc.'
				}
			]
		},
		{
			name: 'stash_units',
			description: 'Build and fill your treasure trails S.T.A.S.H units.',
			type: 'SubcommandGroup',
			options: [
				{
					type: 'Subcommand',
					name: 'view',
					description: 'View your STASH units.',
					options: [
						{
							type: 'String',
							name: 'unit',
							description: 'The specific unit you want to view (optional).',
							required: false,
							autocomplete: async ({ value }: StringAutoComplete) => {
								return allStashUnitsFlat
									.filter(i => stringSearch(value, i.desc))
									.map(i => ({ name: i.desc, value: i.id.toString() }));
							}
						},
						{
							type: 'Boolean',
							name: 'not_filled',
							description: 'View all STASH units that you have not filled/built.',
							required: false
						}
					]
				},
				{
					type: 'Subcommand',
					name: 'build_all',
					description: 'Automatically build all the STASH units that you can.'
				},
				{
					type: 'Subcommand',
					name: 'fill_all',
					description: 'Automatically fill all the STASH units that you can.'
				},
				{
					type: 'Subcommand',
					name: 'unfill',
					description: 'Remove the items from a specific stash.',
					options: [
						{
							type: 'String',
							name: 'unit',
							description: 'The specific unit you want to unfill.',
							required: true,
							autocomplete: cachedAutocomplete({
								async load({ userId }) {
									return (await getParsedStashUnits(userId))
										.filter(
											i => i.builtUnit !== undefined && i.builtUnit.items_contained.length > 0
										)
										.map(i => i.unit);
								},
								match(candidates, { value }) {
									return candidates
										.filter(i => !value || i.desc.toLowerCase().includes(value.toLowerCase()))
										.map(i => ({ name: i.desc, value: i.id.toString() }));
								}
							})
						}
					]
				}
			]
		}
	],
	run: async ({ options, user, interaction, guildId }): CommandResponse => {
		if (options.patron) {
			const { patron } = options;

			if (patron.purple_color) return purpleColorConfig(user, patron.purple_color.color);
			if (patron.purple_glow) return purpleGlowConfig(user, patron.purple_glow.enabled);

			if (patron.clue_gains) {
				if ((await user.fetchPerkTier()) < PerkTier.Four) return patronMsg(PerkTier.Four);
				await interaction.defer();
				return clueGains(patron.clue_gains.time, patron.clue_gains.tier, Boolean(patron.clue_gains.ironman));
			}
			if (patron.kc_gains) {
				if ((await user.fetchPerkTier()) < PerkTier.Four) return patronMsg(PerkTier.Four);
				await interaction.defer();
				return kcGains(patron.kc_gains.time, patron.kc_gains.monster, Boolean(patron.kc_gains.ironman));
			}
			if (patron.xp_gains) {
				if ((await user.fetchPerkTier()) < PerkTier.Four) return patronMsg(PerkTier.Four);
				await interaction.defer();
				return xpGains(patron.xp_gains.time, patron.xp_gains.skill, patron.xp_gains.ironman);
			}
			if (patron.drystreak) {
				if ((await user.fetchPerkTier()) < PerkTier.Four) return patronMsg(PerkTier.Four);
				await interaction.defer();
				return dryStreakCommand(
					patron.drystreak.source,
					patron.drystreak.item,
					Boolean(patron.drystreak.ironman),
					interaction
				);
			}
			if (patron.mostdrops) {
				if ((await user.fetchPerkTier()) < PerkTier.Four) return patronMsg(PerkTier.Four);
				await interaction.defer();
				return mostDrops(user, patron.mostdrops.item, String(patron.mostdrops.filter));
			}
			if (patron.sacrificed_bank) {
				if ((await user.fetchPerkTier()) < PerkTier.Two) return patronMsg(PerkTier.Two);
				await interaction.defer();
				const sacBank = await user.fetchStats();
				const image = await makeBankImage({
					bank: new Bank(sacBank.sacrificed_bank as ItemBank),
					title: 'Your Sacrificed Items'
				});
				return {
					files: [image]
				};
			}
			if (patron.cl_bank) {
				if ((await user.fetchPerkTier()) < PerkTier.Two) return patronMsg(PerkTier.Two);
				const clBank = user.cl;
				if (patron.cl_bank.format === 'json') {
					const json = JSON.stringify(clBank);
					return {
						files: [{ buffer: Buffer.from(json), name: 'clbank.json' }]
					};
				}
				await interaction.defer();
				const image = await makeBankImage({
					bank: clBank,
					title: 'Your Entire Collection Log'
				});
				return {
					files: [image]
				};
			}
			if (patron.minion_stats) {
				if ((await user.fetchPerkTier()) < PerkTier.Four) return patronMsg(PerkTier.Four);
				await interaction.defer();
				return minionStats(user);
			}
			if (patron.give_box) {
				if ((await user.fetchPerkTier()) < PerkTier.Two) return patronMsg(PerkTier.Two);
				return giveBox(user, interaction, patron.give_box.user);
			}
			if (patron.activity_export) {
				if ((await user.fetchPerkTier()) < PerkTier.Four) return patronMsg(PerkTier.Four);
				await interaction.confirmation(
					'I will send a file containing ALL of your activities, intended for advanced users who want to use the data. Anyone in this channel will be able to see and download the file, are you sure you want to do this?'
				);
				return activityExport(user);
			}
			if (patron.spawnlamp) {
				return spawnLampCommand(user, interaction);
			}
			if (patron.spawnbox) return spawnBoxCommand(user, interaction);
			if (patron.stats) {
				await interaction.defer();
				return statsCommand(user, patron.stats.stat);
			}
			if (patron.doubleloot) {
				return patronTriggerDoubleLoot(user);
			}
		}
		if (options.user) {
			if (options.user.mypets) {
				await interaction.defer();
				const { pets: usersRawPets } = await prisma.user.findFirstOrThrow({
					where: { id: user.id },
					select: { pets: true }
				});
				const b = new Bank();
				for (const [pet, qty] of Object.entries(usersRawPets as ItemBank)) {
					const petObj = pets.find(i => i.id === Number(pet));
					if (!petObj) continue;
					b.add(petObj.name, qty);
				}
				return {
					files: [await makeBankImage({ bank: b, title: `Your Chat Pets (${b.length}/${pets.length})` })]
				};
			}
		}

		if (options.stash_units) {
			await interaction.defer();
			if (options.stash_units.view) {
				return stashUnitViewCommand(user, options.stash_units.view.unit, options.stash_units.view.not_filled);
			}
			if (options.stash_units.build_all) return stashUnitBuildAllCommand(user);
			if (options.stash_units.fill_all) {
				return stashUnitFillAllCommand(user);
			}
			if (options.stash_units.unfill) {
				return stashUnitUnfillCommand(user, options.stash_units.unfill.unit);
			}
		}
		if (options.user?.temp_cl) {
			if (options.user.temp_cl.reset === true) {
				await interaction.confirmation('Are you sure you want to reset your temporary CL?');
				await user.update({
					temp_cl: {},
					last_temp_cl_reset: new Date()
				});
				return 'Reset your temporary CL.';
			}
			const lastReset = await prisma.user.findUnique({
				where: {
					id: user.id
				},
				select: {
					last_temp_cl_reset: true
				}
			});

			return `You can view your temporary CL using, for example, \`/cl name:PvM type:Temp\`.
You last reset your temporary CL: ${
				lastReset?.last_temp_cl_reset
					? `<t:${Math.floor((lastReset?.last_temp_cl_reset?.getTime() ?? 1) / 1000)}>`
					: 'Never'
			}`;
		}
		if (options.user?.checkmasses) {
			await interaction.defer();
			return checkMassesCommand(guildId);
		}
		if (options.user?.fixbank) {
			await interaction.defer();
			return (await repairBrokenItemsFromUser(user))[0];
		}
		return 'Invalid command!';
	}
});
