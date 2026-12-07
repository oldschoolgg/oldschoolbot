import '@/lib/safeglobals.js';
import '@/lib/cache/redis.js';

import '@/discord/index.js';

import { REST } from '@discordjs/rest';
import { ApplicationCommandType, Routes } from '@oldschoolgg/discord';

import { convertCommandOptionToAPIOption } from '@/discord/commands/commandOptionConversions.js';
import { globalConfig } from '@/lib/constants.js';
import { createDb } from '@/lib/globals.js';
import { initializeSlotsProvider } from '@/lib/slots-provider/provider.js';
import { allCommandsDONTIMPORT } from '@/mahoji/commands/allCommands.js';

const clientId = process.env.CLIENT_ID;
if (!clientId) throw new Error('CLIENT_ID is required.');
let exitCode = 0;
try {
	// Load the configured slots provider before reading command options so the
	// synced slash commands match the provider version used by the running bot.
	await createDb();
	await initializeSlotsProvider();

	const rest = new REST({ version: '10' }).setToken(globalConfig.botToken);
	const commands = allCommandsDONTIMPORT.map(command => ({
		type: ApplicationCommandType.ChatInput,
		name: command.name,
		description: command.description,
		options: command.options.map(convertCommandOptionToAPIOption)
	}));

	if (process.env.NODE_ENV === 'production') {
		const globalCommands = allCommandsDONTIMPORT
			.filter(command => !command.guildId)
			.map(command => commands.find(apiCommand => apiCommand.name === command.name)!);
		const guildCommands = allCommandsDONTIMPORT
			.filter(command => Boolean(command.guildId))
			.map(command => commands.find(apiCommand => apiCommand.name === command.name)!);

		await rest.put(Routes.applicationCommands(clientId), { body: globalCommands });
		await rest.put(Routes.applicationGuildCommands(clientId, globalConfig.supportServerID), {
			body: guildCommands
		});
		console.log(`Synced ${globalCommands.length} global and ${guildCommands.length} support-server commands.`);
	} else {
		const guildId = process.env.COMMAND_SYNC_GUILD_ID ?? globalConfig.supportServerID;
		await rest.put(Routes.applicationGuildCommands(clientId, guildId), { body: commands });
		console.log(`Synced ${commands.length} commands to guild ${guildId}.`);
	}
} catch (error) {
	console.error(error);
	exitCode = 1;
} finally {
	const cleanup = Promise.allSettled([
		global.Cache.close(),
		global.prisma?.$disconnect(),
		global.roboChimpClient?.$disconnect()
	]);
	await Promise.race([cleanup, new Promise(resolve => setTimeout(resolve, 5000))]);
}

await Promise.all([
	new Promise<void>(resolve => process.stdout.write('', () => resolve())),
	new Promise<void>(resolve => process.stderr.write('', () => resolve()))
]);
process.exit(exitCode);
