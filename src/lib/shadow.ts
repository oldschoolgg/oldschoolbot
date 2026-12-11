import { ButtonBuilder, ButtonStyle } from '@oldschoolgg/discord';

export interface ShadowSession {
	staffId: string;
	targetId: string;
	covert: boolean;
	staffPermissions: boolean;
}

export const shadowSessions = new Map<string, ShadowSession>();

export function canShadow(staff: MUser, target: MUser): boolean {
	if (staff.id === target.id) return false;
	if (staff.isAdmin) return true;
	if (target.isAdmin || target.isGameHacker) return false;
	if (staff.isGameHacker) return true;
	return staff.isMod && !target.isMod;
}

export async function sendShadowNotice(interaction: OSInteraction, session: ShadowSession): Promise<void> {
	const staffName = await Cache.getUsername(session.staffId);
	const targetName = await Cache.getUsername(session.targetId);
	const notice = {
		content: `${staffName} is shadowing ${targetName} (<@${session.targetId}>)`,
		components: [
			new ButtonBuilder()
				.setCustomId(`UNSHADOW_${session.staffId}`)
				.setLabel('Unshadow')
				.setStyle(ButtonStyle.Secondary)
		],
		ephemeral: session.covert,
		allowedMentions: { parse: [], users: [], roles: [] }
	};
	if (interaction.replied || interaction.deferred) await interaction.followUp(notice);
	else await interaction.reply(notice);
}
