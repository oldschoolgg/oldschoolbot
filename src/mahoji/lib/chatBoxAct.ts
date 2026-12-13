import { ButtonBuilder, ButtonStyle, collectSingleInteraction, SpecialResponse } from '@oldschoolgg/discord';
import { Time } from '@oldschoolgg/toolkit';

import {
	type ChatBoxTheme,
	type ChristmasHead,
	chatBoxMessage,
	isAnimationFormat,
	splitChatBoxContent
} from '@/lib/canvas/chatBoxMessage.js';

export type ChatBoxButton = { type: 'NEXT' | 'CANCEL' | 'OK'; name: string };

export interface ChatBoxScene {
	message?: string;
	animatedChatHead?: ChristmasHead;
	awardedItem?: number;
	quantity?: number;
	image?: SendableFile;
	buttons?: ChatBoxButton[];
}

export interface ChatBoxAct {
	metadata?: { theme?: ChatBoxTheme } & Record<string, unknown>;
	scenes: ChatBoxScene[];
}

export async function playAct({ interaction, user, act }: { interaction: MInteraction; user: MUser; act: ChatBoxAct }) {
	const messageIdPrefix = `CHAT_BOX_ACT_${user.id}_${Date.now()}_`;
	const interactionDeadline = Date.now() + Time.Second * 45;
	const theme = act.metadata?.theme ?? 'christmas';
	const format = isAnimationFormat(user.user.animation_format) ? user.user.animation_format : undefined;
	let messageId: string | undefined;

	for (const [sceneIndex, scene] of act.scenes.entries()) {
		const hasChatBox =
			!scene.image && (scene.message !== undefined || scene.animatedChatHead || scene.awardedItem !== undefined);
		const pages = hasChatBox
			? splitChatBoxContent(scene.message ?? '', scene.animatedChatHead, scene.awardedItem)
			: [scene.message ?? ''];
		for (const [pageIndex, page] of pages.entries()) {
			const files: SendableFile[] = [];
			if (scene.image) files.push(scene.image);
			else if (hasChatBox) {
				files.push(
					await chatBoxMessage({
						content: page,
						head: scene.animatedChatHead,
						itemID: scene.awardedItem,
						quantity: scene.quantity,
						format,
						theme
					})
				);
			}
			const pageButtons =
				pageIndex < pages.length - 1 ? [{ type: 'NEXT' as const, name: 'Continue' }] : (scene.buttons ?? []);
			const buttons = pageButtons.map((button, buttonIndex) =>
				new ButtonBuilder()
					.setCustomId(`${messageIdPrefix}${sceneIndex}_${buttonIndex}`)
					.setLabel(button.name)
					.setStyle(
						button.type === 'CANCEL'
							? ButtonStyle.Danger
							: button.type === 'OK'
								? ButtonStyle.Success
								: ButtonStyle.Primary
					)
			);
			if (!messageId) {
				const response = await interaction.replyWithResponse({
					content: hasChatBox ? '' : (scene.message ?? ''),
					files,
					components: buttons,
					withResponse: true
				});
				messageId = response?.message_id;
			} else {
				await interaction.baseEditReply({
					content: hasChatBox ? '' : (scene.message ?? ''),
					files,
					components: buttons,
					clearAttachments: true
				});
			}
			if (!messageId) return SpecialResponse.RespondedManually;
			if (!buttons.length) continue;
			const remainingTime = interactionDeadline - Date.now();
			const selected =
				remainingTime > 0
					? await collectSingleInteraction({
							interaction,
							messageId,
							channelId: interaction.channelId,
							users: [user.id],
							timeoutMs: remainingTime
						})
					: undefined;
			if (!selected) {
				await interaction.baseEditReply({ components: [] });
				return SpecialResponse.RespondedManually;
			}
			await selected.silentButtonAck();
			const buttonIndex = Number(selected.customId?.split('_').at(-1));
			if (pageIndex === pages.length - 1 && scene.buttons?.[buttonIndex]?.type === 'CANCEL') {
				await interaction.baseEditReply({ components: [] });
				return SpecialResponse.RespondedManually;
			}
		}
	}
	await interaction.baseEditReply({ components: [] });
	return SpecialResponse.RespondedManually;
}
