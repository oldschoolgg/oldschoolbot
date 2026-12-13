import { syncBlacklists } from '@/lib/syncBlacklists.js';
import './discord/client.js';

import { globalConfig } from '@/constants.js';
import { patreonTask } from '@/lib/patreon.js';
import { startServer } from './http/server.js';
import { initPrismaClients } from './lib/prisma.js';

process.on('uncaughtException', err => {
	console.error(err);
});

process.on('unhandledRejection', err => {
	console.error(err);
});

async function syncTop20(reTrigger: number = 0) {
	try {
		const usersToFetch: any = await roboChimpClient.$queryRaw`SELECT
  u.id
FROM "user" u
LEFT JOIN "discord_user" du
  ON du.id = u.id::text
WHERE du.id IS NULL
AND (u.osb_total_xp > 50000000 OR u.bso_total_xp > 100000000)
ORDER BY
  (COALESCE(u.osb_total_xp, 0) + COALESCE(u.bso_total_xp, 0)) DESC
LIMIT 20;
`;
		const userId = usersToFetch[0]?.id;
		if (userId) {
			const u = await globalClient.fetchUser(String(userId));
			await globalClient.upsertDiscordUser(u);
		}
	} catch (err) {
		console.error('Error fetching discord user for robochimp:', err);
	}
	if (reTrigger > 0) {
		setTimeout(async () => {
			await syncTop20(reTrigger);
		}, reTrigger);
	}
}

async function main() {
	await initPrismaClients();
	if (globalConfig.isProduction) {
		await globalClient.login();
		setInterval(
			async () => {
				try {
					await patreonTask.run();
					//
					//  const result =
					// if (result) console.log(result.join('\n'));
				} catch (err) {
					console.error('Patreon sync failed:', err);
				}
			},
			15 * 60 * 1000
		);
	}

	setTimeout(async () => {
		await syncTop20(15 * 1000);
	}, 1000 * 15);

	if (process.env.ENABLE_WEB_SERVER === '1') {
		await startServer(globalConfig.httpPort);
	}
	await syncBlacklists();
}

main();
