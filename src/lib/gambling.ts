import { slotsDatabase } from '@/lib/slots-provider/host.js';
import { getSlotsProvider } from '@/lib/slots-provider/provider.js';

interface CreateGambleOptions {
	userId: string;
	game: string;
	betAmount: number;
	betItemId?: number;
}

interface SettleGambleOptions {
	won: boolean;
	profitLoss: number;
	payoutAmount?: number;
	payoutItemId?: number;
}

export function createGamble({ userId, game, betAmount, betItemId }: CreateGambleOptions) {
	return prisma.gamble.create({
		data: { user_id: userId, game, bet_amount: BigInt(betAmount), bet_item_id: betItemId }
	});
}

export function settleGamble(id: number, { won, profitLoss, payoutAmount = 0, payoutItemId }: SettleGambleOptions) {
	const data = {
		won,
		profit_loss: BigInt(profitLoss),
		payout_amount: BigInt(payoutAmount),
		payout_item_id: payoutItemId,
		settled_at: new Date()
	};
	const onGambleSettled = getSlotsProvider().onGambleSettled;
	if (!onGambleSettled) return prisma.gamble.update({ where: { id }, data });

	return prisma.$transaction(async tx => {
		const changed = await tx.gamble.updateMany({ where: { id, settled_at: null }, data });
		const gamble = await tx.gamble.findUniqueOrThrow({ where: { id } });
		if (changed.count) {
			await onGambleSettled(slotsDatabase(tx), gamble.game, gamble.bet_amount, profitLoss);
		}
		return gamble;
	});
}
