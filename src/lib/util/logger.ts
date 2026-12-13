import { DiscordAPIError } from '@discordjs/rest';
import SonicBoomDefault from 'sonic-boom';

const { SonicBoom } = SonicBoomDefault;

import path from 'node:path';
import { isPlainObject, UserError } from '@oldschoolgg/toolkit';

import type { SystemLogsType } from '@/prisma/clients/main/enums.js';
import { BOT_TYPE_LOWERCASE, globalConfig } from '@/lib/constants.js';

const LOG_FOLDER = globalConfig.isProduction ? '../logs/' : './logs/';

const baseSonicBoomOptions = {
	mkdir: true,
	sync: !globalConfig.isProduction,
	fsync: false
} as const;

const perfSonicBoom = new SonicBoom({
	fd: path.join(LOG_FOLDER, `${BOT_TYPE_LOWERCASE}.perf.log`),
	...baseSonicBoomOptions
});

export type PerformanceLogContext = {
	duration: number;
	text: string;
	interaction?: MInteraction;
	[key: string]: unknown;
};

function logPerf({ duration, text, interaction, ...rest }: PerformanceLogContext) {
	if (duration < globalConfig.minimumLoggedPerfDuration) return;
	const ctx = {
		...rest
	};
	perfSonicBoom.write(
		`${JSON.stringify({ ...ctx, duration: Math.trunc(duration), text, t: new Date().toISOString() })}\n`
	);
}

export const sonicBoom = new SonicBoom({
	fd: path.join(LOG_FOLDER, `${BOT_TYPE_LOWERCASE}.debug.log`),
	...baseSonicBoomOptions
});

interface LogContext {
	type?: string;
	[key: string]: unknown;
}

function logDebug(str: string, context: LogContext = {}) {
	if (process.env.TEST) return;
	const o = { ...context, m: str, t: new Date().toISOString() };
	sonicBoom.write(`${JSON.stringify(o)}\n`);
	if (!globalConfig.isProduction) {
		console.log(`${process.uptime()}s: ${str}`);
	}
}

interface AnyContextObj {
	type?: string;
	[p: string]: unknown;
}

type RichErrorLogArgs = {
	err: unknown;
	message?: string;
	stack?: string;
	interaction?: MInteraction;
	context?: AnyContextObj;
};

type ClockLogContext = {
	duration: number;
	source: string;
	context?: LogContext;
	stack?: string;
};

type NoteLogContext = {
	event: string;
	username: string;
	userId: string;
	interaction?: MInteraction;
	messageId?: string;
	data?: Record<string, unknown>;
};

async function logNote({ event, username, userId, interaction, messageId, data = {} }: NoteLogContext) {
	const priorCount = await prisma.systemLogs.count({
		where: {
			type: 'NOTE',
			AND: [{ data: { path: ['event'], equals: event } }, { data: { path: ['user_id'], equals: userId } }]
		}
	});
	const occurrence = priorCount + 1;
	const suffix = occurrence === 1 ? '1st' : occurrence === 2 ? '2nd' : occurrence === 3 ? '3rd' : `${occurrence}th`;
	const msg = `${username} (${userId}) ${event} for the ${suffix} time.`;
	const logData = {
		...data,
		event,
		occurrence,
		username,
		user_id: userId,
		guild_id: interaction?.guildId ?? null,
		channel_id: interaction?.channelId ?? null,
		message_id: messageId ?? null,
		interaction_id: interaction?.id ?? null
	};
	console.log(msg);
	return prisma.systemLogs.create({ data: { type: 'NOTE', msg, data: logData as any } });
}

function logClock({ source, duration, context, stack }: ClockLogContext) {
	console.log(`${process.uptime()}s: ${source} took ${duration}ms`);
	const ctx = {
		source,
		duration,
		...(context ?? {}),
		stack
	};

	return prisma.systemLogs
		.create({
			data: {
				type: 'CLOCK',
				msg: source,
				stack,
				data: ctx as any
			}
		})
		.catch();
}

function toError(value: unknown): Error {
	if (value instanceof Error) {
		return value;
	}

	if (typeof value === 'string') {
		return new Error(value);
	}

	try {
		return new Error(JSON.stringify(value));
	} catch {
		return new Error(String(value));
	}
}

function logError(error: Error, context?: LogContext): void;
function logError(errorMessage: string, context?: LogContext): void;
function logError(args: RichErrorLogArgs): void;
function logError(args: string | Error | RichErrorLogArgs, ctx?: LogContext): void {
	function isRichError(testVar: unknown): testVar is RichErrorLogArgs {
		return isPlainObject(testVar) && 'err' in testVar;
	}
	const interaction = isRichError(args) ? args.interaction : undefined;
	const richArgs = isRichError(args) ? args : undefined;

	const err = toError(typeof args === 'string' ? args : args instanceof Error ? args : args.err);

	if (err.message === 'SILENT_ERROR') return;

	// If DiscordAPIError #10008, that means someone deleted the message, we don't need to log this.
	if (err instanceof DiscordAPIError && err.code === 10_008) {
		return;
	}

	let context = richArgs?.context ?? {};
	if (interaction) {
		context = {
			user_id: interaction.userId,
			channel_id: interaction.channelId,
			guild_id: interaction.guildId,
			...context
		};
	}
	if (ctx) context = { ...context, ...ctx };
	const message = richArgs?.message ?? err.message;
	const stack = richArgs?.stack ?? err.stack;
	if (err instanceof UserError) {
		logDebug(message, context);
		void prisma.systemLogs
			.create({ data: { type: 'DEBUG', msg: message, data: context as any } })
			.catch(console.error);
		return;
	}
	const type: SystemLogsType = 'ERROR';

	const unknownInteraction = 'code' in err && err.code === 10062;

	if (!unknownInteraction && interaction) {
		Logging.logDebug('UserError encountered, sending message to user.', {
			error: err.message,
			user_id: interaction.userId
		});
		if (!interaction.replied) {
			void interaction.reply({ content: err.message });
		} else {
			void interaction.followUp({ content: err.message });
		}
		return;
	}

	if ('requestBody' in err) {
		const requestBody: Record<string, unknown> = {};
		if (err.requestBody.files) {
			requestBody.files = err.requestBody.files.map(file => ({ name: file.name }));
		}
		if (err.requestBody.json) {
			requestBody.json = JSON.stringify(err.requestBody.json).slice(0, 10_000);
		}
		context.requestBody = requestBody;
	}

	if (!globalConfig.isProduction) {
		console.error(err);
	}

	const rawObj: AnyContextObj = {
		message,
		stack,
		time: new Date().toISOString()
	};
	if (Object.keys(context).length > 0) {
		rawObj.info = context;
	}
	prisma.systemLogs
		.create({
			data: {
				type,
				msg: message,
				stack,
				data: rawObj as any
			}
		})
		.catch(console.error);

	console.error(JSON.stringify(rawObj));

	if (process.env.TEST) {
		throw err;
	}
}

const LoggingGlobal = {
	logError,
	logDebug,
	logPerf,
	logClock,
	logNote
};

declare global {
	var Logging: typeof LoggingGlobal;
}

global.Logging = LoggingGlobal;
