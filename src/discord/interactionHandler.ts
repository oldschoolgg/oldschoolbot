import {
	type APIChatInputApplicationCommandInteraction,
	type APIInteraction,
	ApplicationCommandType,
	ComponentType,
	InteractionType
} from '@oldschoolgg/discord';
import type { IAutoCompleteInteraction, IButtonInteraction, IChatInputCommandInteraction } from '@oldschoolgg/schemas';
import { DiscordSnowflake } from '@sapphire/snowflake';

import { autoCompleteHandler } from '@/discord/autoCompleteHandler.js';
import { commandHandler } from '@/discord/commandHandler.js';
import type { OldSchoolBotClient } from '@/discord/OldSchoolBotClient.js';
import { DISCORD_USER_IDS_INSERTED_CACHE } from '@/lib/cache.js';
import { sendShadowNotice, shadowSessions } from '@/lib/shadow.js';
import { OSInteraction } from '@/lib/structures/OSInteraction.js';
import { globalButtonInteractionHandlerWrapper } from '@/lib/util/globalInteractions.js';

export async function interactionHandler(client: OldSchoolBotClient, itx: APIInteraction) {
	const guildId = itx.guild_id ?? null;
	const user = (itx.member?.user ?? itx.user)!;
	const userId = user.id;

	if (itx.type === InteractionType.ApplicationCommandAutocomplete) {
		const d: IAutoCompleteInteraction = {
			id: itx.id,
			token: itx.token,
			user_id: userId,
			created_timestamp: DiscordSnowflake.timestampFrom(itx.id),
			guild_id: guildId,
			channel_id: itx.channel?.id ?? null,
			kind: 'AutoComplete',
			command_name: itx.data.name,
			options: itx.data.options
		};
		return autoCompleteHandler(d, itx.member?.permissions);
	}

	if (!DISCORD_USER_IDS_INSERTED_CACHE.has(userId) && user) {
		void client.upsertDiscordUser(user);
	}

	if (user?.username) await Cache.updateUsername(user.id, user.username);

	const fullUser = await mUserFetch(userId);
	const isAdminCommand =
		itx.type === InteractionType.ApplicationCommand &&
		itx.data.type === ApplicationCommandType.ChatInput &&
		itx.data.name === 'admin';
	const isUnshadowButton =
		itx.type === InteractionType.MessageComponent &&
		itx.data.component_type === ComponentType.Button &&
		itx.data.custom_id.startsWith('UNSHADOW_');
	const session = isAdminCommand || isUnshadowButton ? undefined : shadowSessions.get(userId);
	const effectiveUser = session ? await mUserFetch(session.targetId) : fullUser;
	let shadowMember: OSInteraction['shadowMember'];
	if (session && !session.staffPermissions) {
		shadowMember = guildId
			? await client.fetchMember({ guildId, userId: session.targetId }).catch(() => null)
			: null;
	}
	const applyShadow = (interaction: OSInteraction) => {
		if (!session) return;
		interaction.actorUserId = userId;
		if (session.staffPermissions) interaction.shadowMember = interaction.member;
		interaction.userId = session.targetId;
		interaction.interaction.user_id = session.targetId;
		if (!session.staffPermissions) interaction.shadowMember = shadowMember;
	};

	// Button
	if (itx.type === InteractionType.MessageComponent && itx.data.component_type === ComponentType.Button) {
		const d: IButtonInteraction = {
			id: itx.id,
			token: itx.token,
			user_id: userId,
			created_timestamp: DiscordSnowflake.timestampFrom(itx.id),
			guild_id: guildId,
			channel_id: itx.channel.id,
			kind: 'Button',
			custom_id: itx.data.custom_id,
			message: {
				id: itx.message.id,
				channel_id: itx.message.channel_id,
				guild_id: guildId,
				author_id: itx.message.author.id,
				content: itx.message.content
			}
		};
		const interaction = new OSInteraction({ interaction: d, rawInteraction: itx, client, user: effectiveUser });
		applyShadow(interaction);
		if (session && (await Cache.isUserBlacklisted(session.targetId))) {
			await interaction.reply({ content: 'This user is blacklisted.', ephemeral: true });
			return;
		}
		await globalButtonInteractionHandlerWrapper(itx, interaction);
		return;
	}

	if (itx.type === InteractionType.ApplicationCommand && itx.data.type === ApplicationCommandType.ChatInput) {
		await effectiveUser.fetchPerkTier({ forceNoCache: true });
		const chatInputItx = itx as APIChatInputApplicationCommandInteraction;
		const d: IChatInputCommandInteraction = {
			id: itx.id,
			token: itx.token,
			user_id: userId,
			created_timestamp: DiscordSnowflake.timestampFrom(chatInputItx.id),
			guild_id: itx.guild_id ?? null,
			channel_id: itx.channel.id,
			kind: 'ChatInputCommand',
			command_name: itx.data.name,
			command_type: itx.data.type
		};
		const interaction = new OSInteraction({
			interaction: d,
			rawInteraction: chatInputItx,
			client,
			user: effectiveUser
		});
		applyShadow(interaction);
		try {
			if (session && (await Cache.isUserBlacklisted(session.targetId))) {
				await interaction.reply({ content: 'This user is blacklisted.', ephemeral: true });
			} else {
				await commandHandler(chatInputItx, interaction);
			}
		} finally {
			if (session) await sendShadowNotice(interaction, session).catch(err => Logging.logError(err as Error));
		}
		return;
	}
}
