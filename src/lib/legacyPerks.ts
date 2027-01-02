import { type BaseSendableMessage, ButtonBuilder, ButtonStyle } from '@oldschoolgg/discord';
import { LEGACY_EXTENSION_DURATION, LEGACY_EXTENSION_LIMIT, premiumPerkTier, Time } from '@oldschoolgg/toolkit';

import { getExpiredLegacyTier } from '@/lib/perkTiers.js';
import { loadRoboChimpGroup } from '@/lib/roboChimp.js';

const PATREON_URL = 'https://www.patreon.com/oldschoolbot';
export const LEGACY_EXTENSION_BUTTON = 'PERK_EXTEND_';

function freeWeeks(count: number) {
	return `${count} free ${count === 1 ? 'week' : 'weeks'}`;
}

/** The notice for someone whose old free perks are switched off, or null if they aren't missing anything. */
export function legacyExtensionMessage(userID: string, legacyTier: number, used: number): BaseSendableMessage {
	const tierName = `Tier ${legacyTier - 1}`;
	const left = LEGACY_EXTENSION_LIMIT - used;
	if (left <= 0) {
		return {
			content: `⌛ Your free **${tierName}** perks have expired, and your free weeks are all used up. To keep them, join us on Patreon: <${PATREON_URL}>`
		};
	}
	return {
		content: `⌛ Your free **${tierName}** perks have expired. Fancy a week on the house? You've got ${freeWeeks(left)} left.`,
		components: [
			new ButtonBuilder()
				.setCustomId(`${LEGACY_EXTENSION_BUTTON}${userID}_${used}`)
				.setLabel('Extend for 1 week')
				.setEmoji({ name: '⌛' })
				.setStyle(ButtonStyle.Primary)
		]
	};
}

async function missingLegacyTier(user: MUser): Promise<number | null> {
	const legacyTier = getExpiredLegacyTier(user);
	if (!legacyTier || (await user.fetchPerkTier()) >= legacyTier) return null;
	return legacyTier;
}

/** Sends the notice privately after a command, at most once a day (once a month after the last free week). */
export async function offerLegacyExtension(interaction: OSInteraction): Promise<void> {
	const { user } = interaction;
	const legacyTier = await missingLegacyTier(user);
	if (!legacyTier) return;
	const { legacy_extensions_used: used } = await Cache.getRoboChimpUser(user.id);
	const quietFor = used >= LEGACY_EXTENSION_LIMIT ? Time.Day * 30 : Time.Day;
	if (!(await Cache.takePerkNotice(user.id, quietFor / Time.Second))) return;
	await interaction.followUp({ ...legacyExtensionMessage(user.id, legacyTier, used), ephemeral: true });
}

/**
 * Grants one free week. `expectedUsed` comes from the button, so a double click or an old
 * button can't take a second week.
 */
export async function claimLegacyExtension(user: MUser, expectedUsed: number): Promise<string> {
	await Cache.getRoboChimpUser(user.id, true);
	await user.fetchPerkTier({ forceNoCache: true });
	const legacyTier = await missingLegacyTier(user);
	if (!legacyTier) return "You've already got those perks. Save your free week for later!";

	const id = BigInt(user.id);
	const tier = legacyTier - 1;
	const seconds = LEGACY_EXTENSION_DURATION / Time.Second;
	const { user_group_id: groupID } = await roboChimpClient.user.findUniqueOrThrow({
		where: { id },
		select: { user_group_id: true }
	});
	const lockKey = `legacy_perk_extension:${groupID ?? id}`;
	const result = await roboChimpClient.$transaction(async tx => {
		// One claim at a time per person, so linked accounts can't race each other past the limit.
		await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended(${lockKey}, 0))`;
		const account = await tx.user.findUniqueOrThrow({ where: { id }, select: { user_group_id: true } });
		const where = account.user_group_id ? { user_group_id: account.user_group_id } : { id };
		const group = await tx.user.findMany({
			where,
			select: { id: true, legacy_extensions_used: true, premium_time: true }
		});
		const used = Math.max(...group.map(member => member.legacy_extensions_used));
		if (used !== expectedUsed || used >= LEGACY_EXTENSION_LIMIT) return null;
		const alreadyActive = group
			.flatMap(member => member.premium_time)
			.some(row => row.expires_at > new Date() && premiumPerkTier(row.tier, row.is_cyr) >= legacyTier);
		if (alreadyActive) return null;

		await tx.user.updateMany({ where, data: { legacy_extensions_used: used + 1 } });
		const [row] = await tx.$queryRaw<{ expires_at: Date }[]>`
			INSERT INTO premium_time AS p (user_id, tier, is_cyr, expires_at)
			VALUES (${id}, ${tier}::smallint, FALSE, now() + make_interval(secs => ${seconds}::double precision))
			ON CONFLICT (user_id, tier, is_cyr)
			DO UPDATE SET expires_at = GREATEST(p.expires_at, now()) + make_interval(secs => ${seconds}::double precision)
			RETURNING expires_at`;
		return { expiresAt: row.expires_at, left: LEGACY_EXTENSION_LIMIT - used - 1, group: group.map(m => m.id) };
	});

	if (!result) return 'That button has already had its turn!';

	const users = await loadRoboChimpGroup({
		id,
		user_group_id: (await Cache.getRoboChimpUser(user.id)).user_group_id
	});
	await Promise.all(
		users.map(async member => {
			await Cache.resetPerkTier(member.id.toString());
			await Cache.getRoboChimpUser(member.id.toString(), true);
		})
	);
	await user.fetchPerkTier({ forceNoCache: true });

	const until = `<t:${Math.floor(result.expiresAt.getTime() / 1000)}:f>`;
	const next =
		result.left > 0
			? `You have ${freeWeeks(result.left)} left after this one.`
			: `That was your last free week, so enjoy it! After that, you can keep your perks on Patreon: <${PATREON_URL}>`;
	return `✨ Your **Tier ${tier}** perks are back until ${until}. ${next}`;
}
