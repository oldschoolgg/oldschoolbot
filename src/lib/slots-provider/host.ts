import { resolve } from 'node:path';
import { type ButtonMInteraction, collectSingleInteraction } from '@oldschoolgg/discord';
import { Emoji, gaussianRandom, PerkTier } from '@oldschoolgg/toolkit';
import { MathRNG } from 'node-rng';
import { Items, toKMB } from 'oldschooljs';
import { Canvas } from 'skia-canvas';

import type { Prisma } from '@/prisma/main.js';
import { mentionCommand } from '@/discord/utils.js';
import { OSRSCanvas } from '@/lib/canvas/OSRSCanvas.js';
import { BitField, globalConfig } from '@/lib/constants.js';
import { mahojiParseNumber } from '@/mahoji/mahojiSettings.js';

export function slotsDatabase(client: Pick<Prisma.TransactionClient, '$queryRaw' | '$executeRaw'>) {
	return {
		query: <T>(sql: TemplateStringsArray, ...values: unknown[]) => client.$queryRaw<T>(sql, ...values),
		execute: (sql: TemplateStringsArray, ...values: unknown[]) => client.$executeRaw(sql, ...values)
	};
}

function slotsTransaction(tx: Prisma.TransactionClient) {
	return {
		...slotsDatabase(tx),
		async debit(userId: string, amount: bigint) {
			const { count } = await tx.user.updateMany({
				where: { id: userId, GP: { gte: amount } },
				data: { GP: { decrement: amount } }
			});
			return count === 1;
		},
		async credit(userId: string, amount: bigint) {
			await tx.user.update({ where: { id: userId }, data: { GP: { increment: amount } } });
		},
		async recordResult({
			userId,
			wager,
			payout,
			profit,
			now
		}: {
			userId: string;
			wager: bigint;
			payout: bigint;
			profit: bigint;
			now: Date;
		}) {
			await tx.clientStorage.update({
				where: { id: globalConfig.clientID },
				data: { gp_slots: { increment: profit } }
			});
			await tx.userStats.upsert({
				where: { user_id: BigInt(userId) },
				create: { user_id: BigInt(userId), gp_slots: profit },
				update: { gp_slots: { increment: profit } }
			});
			const { id } = await tx.gamble.create({
				data: {
					user_id: userId,
					game: 'slots',
					bet_amount: wager,
					payout_amount: payout,
					won: payout > 0n,
					profit_loss: profit,
					settled_at: now
				},
				select: { id: true }
			});
			return id;
		}
	};
}

export function createSlotsHost() {
	return {
		...slotsDatabase(prisma),
		clientId: globalConfig.clientID,
		cacheDirectory: resolve('icon_cache', 'slot-paytables'),
		tiers: { skip: PerkTier.Two, movie: PerkTier.Four },
		transaction: <T>(work: (tx: ReturnType<typeof slotsTransaction>) => Promise<T>) =>
			prisma.$transaction(tx => work(slotsTransaction(tx))),
		getItem: (name: string) => Items.getOrThrow(name),
		createCanvas: (width: number, height: number) => new Canvas(width, height),
		getIcon: (itemID: number) => OSRSCanvas.getItemImage({ itemID }),
		formatAmount: toKMB,
		parseAmount: (input: string) => mahojiParseNumber({ input, min: 1 }),
		gaussian: gaussianRandom,
		canGamble: (user: MUser) =>
			!user.isIronman &&
			!user.bitfield.includes(BitField.SelfGamblingLocked) &&
			!user.bitfield.includes(BitField.BannedFromGambling),
		shuffle: <T>(items: T[]) => MathRNG.shuffle(items),
		emoji: (name: keyof typeof Emoji) => Emoji[name],
		mentionCommand,
		collectButton: collectSingleInteraction,
		collectReplay(
			options: Parameters<typeof globalClient.createInteractionCollector>[0],
			handlers: { collect(button: ButtonMInteraction): Promise<void>; end(reason: string): Promise<void> }
		) {
			const collector = globalClient.createInteractionCollector({ ...options, maxCollected: 1 });
			collector.on('collect', handlers.collect);
			collector.once('end', (_collected, reason) => handlers.end(reason));
		},
		logError: (error: Error) => Logging.logError(error),
		logDebug: (message: string, data: Record<string, number>) => Logging.logDebug(message, data)
	};
}
