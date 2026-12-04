import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

import { BOT_TYPE } from '@/lib/constants.js';
import { slotsCommand as slotsLegacyCommand } from '@/mahoji/lib/abstracted_commands/slotsCommand.js';
import { createSlotsHost, type slotsDatabase } from './host.js';

interface SlotsRequest {
	rng: RNGProvider;
	interaction: MInteraction;
	user: MUser;
}

type ConfigOption = CommandOption & { type: 'Subcommand'; name: `slots_${string}` };

interface SlotsProvider {
	gambleOption: CommandOption & ({ type: 'Subcommand' } | { type: 'SubcommandGroup' }) & { name: 'slots' };
	configOptions: readonly ConfigOption[];
	runGamble(request: SlotsRequest, input: unknown, canWager: boolean): CommandResponse;
	runConfig?(request: SlotsRequest, input: unknown): CommandResponse | undefined;
	handleButton?(request: SlotsRequest, id: string): CommandResponse | undefined;
	onStartup?(): Promise<void>;
	onGambleSettled?(
		tx: ReturnType<typeof slotsDatabase>,
		game: string,
		amount: bigint,
		profitLoss: number
	): Promise<void>;
}

const legacy: SlotsProvider = {
	gambleOption: {
		type: 'Subcommand',
		name: 'slots',
		description: 'Allows you play slots and risk your GP to win big.',
		options: [{ type: 'String', name: 'amount', description: 'Amount you wish to gamble.', required: false }]
	},
	configOptions: [],
	async runGamble({ rng, interaction, user }, input, canWager) {
		if (!canWager) return 'You have gambling disabled and cannot gamble!';
		return slotsLegacyCommand(rng, interaction, user, (input as { amount?: string }).amount);
	}
};

let provider = legacy;

export function getSlotsProvider(): SlotsProvider {
	return provider;
}

interface ProviderModule {
	slotsProviderVersion: number;
	createSlots(host: ReturnType<typeof createSlotsHost>): SlotsProvider;
}

export async function initializeSlotsProvider() {
	const entry = process.env.BSO_SLOTS_PROVIDER?.trim();
	if (BOT_TYPE !== 'BSO' || !entry) return;

	try {
		const { slotsProviderVersion, createSlots }: ProviderModule = await import(pathToFileURL(resolve(entry)).href);
		if (slotsProviderVersion !== 1 || typeof createSlots !== 'function') {
			throw new Error('Expected slots provider API version 1');
		}
		const configured = createSlots(createSlotsHost());
		await configured.onStartup?.();
		provider = configured;
	} catch (error) {
		throw new Error(`Could not initialize BSO_SLOTS_PROVIDER at ${entry}`, { cause: error });
	}
}
