import type { APIUser } from '@oldschoolgg/discord';
import type { IChannel, IMember } from '@oldschoolgg/schemas';
import { AsyncEventEmitter } from '@vladfrangu/async_event_emitter';
import type { RNGProvider } from 'node-rng';
import { cryptoRng } from 'node-rng/crypto';

import type { ClientStorage } from '@/prisma/main.js';
import { globalConfig } from '@/lib/constants.js';
import type { MakePartyOptions } from '@/lib/types/index.js';
import { allCommandsDONTIMPORT } from '@/mahoji/commands/allCommands.js';
import { mockMessage, mockUser } from '../integration/util.js';
import { TestLogs } from './logs.js';
import { mockedId, mockSnowflake } from './misc.js';
import { mockChannel } from './mockChannel.js';
import { mockRandomMember } from './mockMember.js';

export class TestClient extends AsyncEventEmitter<any> implements AsyncDisposable {
	public allCommands = allCommandsDONTIMPORT;
	public static activitiesProcessed = 0;
	public rng: RNGProvider = cryptoRng;
	public isReady = true;

	data: ClientStorage;
	constructor(data: ClientStorage) {
		super();
		this.data = data;
	}

	async mockUser(...args: Parameters<typeof mockUser>) {
		const user = await mockUser(...args);
		user.client = this;
		return user;
	}

	async makeParty(options: MakePartyOptions): Promise<MUser[]> {
		return [options.leader];
	}

	async reactToMsg() {
		return;
	}

	mentionCommand() {
		return '';
	}

	createInteractionCollector(options: { users?: string[] }) {
		const handlers: Record<string, (...args: any[]) => any> = {};
		const collector = {
			on: (event: string, handler: (...args: any[]) => any) => {
				handlers[event] = handler;
				if (event === 'collect') {
					queueMicrotask(async () => {
						for (const userId of options.users ?? []) {
							if (!handlers.collect) return;
							await handlers.collect({
								customId: 'TRADE_CONFIRM',
								userId,
								reply: async () => {},
								silentButtonAck: () => {}
							});
						}
					});
				}
				return collector;
			},
			stop: (reason = 'user') => {
				handlers.end?.(new Map(), reason);
			}
		};
		return collector;
	}

	async fetchUserUsername(userId: string): Promise<string> {
		return (await this.fetchUser(userId)).username;
	}

	async reset() {
		await global.prisma!.clientStorage.delete({ where: { id: this.data.id } });
		this.data = (await global.prisma!.clientStorage.create({ data: { id: this.data.id } }))!;
	}

	async sync() {
		this.data = (await global.prisma!.clientStorage.findFirst({ where: { id: this.data.id } }))!;
	}

	async fetchChannel() {
		return mockChannel(this.rng);
	}

	async fetchUser(userId: string): Promise<APIUser> {
		const user = await global.prisma!.user.findUnique({
			where: {
				id: userId
			},
			select: {
				username: true
			}
		});
		return {
			id: userId,
			username: user?.username ?? 'TestUser',
			bot: false
		} as APIUser;
	}

	async editMessage() {
		return Promise.resolve();
	}

	async channelIsSendable() {
		return this.rng.pick([true, false]);
	}

	async expectValueMatch(key: keyof ClientStorage, value: any) {
		await this.sync();
		if (this.data[key] !== value) {
			throw new Error(`Expected ${key} to be ${value} but got ${this.data[key]}`);
		}
	}

	async pickStringWithButtons(data: { options: string[]; interaction: MInteraction }) {
		const picked = this.rng.pick(data.options);
		return { choice: { id: picked }, userId: data.interaction.userId };
	}

	async fetchMessage(_messageId: string) {
		return mockMessage();
	}

	async sendMessageOrWebhook(channelId: string, message: SendableMessage) {
		return this.sendMessage(channelId, message);
	}

	async sendMessage(channelId: string, message: SendableMessage) {
		TestLogs.Debug(`Client ${this.data.id} sending message to channel ${channelId}: ${JSON.stringify(message)}`);
		return mockMessage({ userId: mockSnowflake(this.rng) });
	}

	async sendDm(userId: string, message: SendableMessage) {
		TestLogs.Debug(`Client ${this.data.id} sending dm to user ${userId}: ${JSON.stringify(message)}`);
	}

	async fetchMember({ guildId, userId }: { guildId: string; userId: string }): Promise<IMember> {
		return mockRandomMember({ guildId, userId, rng: this.rng });
	}

	async giveRole(guildId: string, userId: string, roleId: string): Promise<void> {
		TestLogs.Debug(`Client ${this.data.id} giving role ${roleId} to user ${userId} in guild ${guildId}`);
	}

	async takeRole(guildId: string, userId: string, roleId: string): Promise<void> {
		TestLogs.Debug(`Client ${this.data.id} taking role ${roleId} from user ${userId} in guild ${guildId}`);
	}

	async memberHasPermissions() {
		return this.rng.pick([true, false]);
	}

	async fetchChannelMessages() {
		return [];
	}

	async fetchChannelsOfGuild(): Promise<IChannel[]> {
		return await Promise.all(new Array(5).fill(null).map(() => mockChannel(this.rng)));
	}

	async setPresence(...args: any) {
		TestLogs.Debug(`Client ${this.data.id} setting presence: ${JSON.stringify(args)}`);
	}

	public async [Symbol.asyncDispose]() {}
}

export async function mockClient() {
	const clientId = mockedId();
	const client = await global.prisma!.clientStorage.create({
		data: {
			id: clientId
		}
	});

	globalConfig.clientID = clientId;
	process.env.CLIENT_ID = clientId;
	global.globalClient = new TestClient(client) as any;
	return global.globalClient as any as TestClient;
}
