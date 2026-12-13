import './lib/safeglobals.js';
import './lib/user/MUser.js';
import './discord/client.js';
import './lib/cache/redis.js';

import exitHook from 'exit-hook';

import { globalConfig } from '@/lib/constants.js';
import { createDb } from '@/lib/globals.js';
import { preStartup } from '@/lib/preStartup.js';
import { initializeSlotsProvider } from '@/lib/slots-provider/provider.js';
import { syncSlotsCommands } from '@/lib/slots-provider/syncCommands.js';
import { exitCleanup } from '@/mahoji/lib/exitHandler.js';

exitHook(exitCleanup);

async function main() {
	await createDb();
	await initializeSlotsProvider();
	Logging.logDebug(`Starting up after ${process.uptime()}s`);
	await Promise.all([preStartup(), globalClient.login()]);
	if (globalConfig.isProduction) await syncSlotsCommands();
}

process.on('uncaughtException', err => {
	Logging.logError(err);
});

process.on('unhandledRejection', err => {
	Logging.logError(err as Error);
});

main().catch(error => {
	Logging.logError(error);
	process.exit(1);
});
