import { execSync } from 'node:child_process';
import path from 'node:path';
import { isMainThread } from 'node:worker_threads';
import { dateFm } from '@oldschoolgg/discord';
import { Emoji, PerkTier, Time } from '@oldschoolgg/toolkit';
import * as dotenv from 'dotenv';
import { convertLVLtoXP } from 'oldschooljs';
import * as z from 'zod';

import { activity_type_enum } from '@/prisma/main/enums.js';
import { SkillsArray } from '@/lib/skilling/types.js';

export { PerkTier };

dotenv.config({ path: path.resolve(process.cwd(), process.env.TEST ? '.env.test' : '.env') });
type BotType = 'OSB' | 'BSO';
export const BOT_TYPE: BotType = 'OSB' as 'BSO' | 'OSB';
export const BOT_TYPE_LOWERCASE: 'bso' | 'osb' = BOT_TYPE.toLowerCase() as 'bso' | 'osb';
const isProduction = process.env.NODE_ENV === 'production';
const GENERAL_CHANNEL_ID =
	BOT_TYPE === 'OSB'
		? isProduction
			? '346304390858145792'
			: (process.env.GENERAL_CHANNEL ?? '1154056119019393035')
		: isProduction
			? '792691343284764693'
			: (process.env.GENERAL_CHANNEL ?? '1154056119019393035');
const OLDSCHOOLGG_TESTING_SERVER_ID = '940758552425955348';
const TEST_SERVER_ID = process.env.TESTING_SERVER ?? OLDSCHOOLGG_TESTING_SERVER_ID;
const TEST_SERVER_LOG_CHANNEL = process.env.TESTING_LOG_CHANNEL ?? '1042760447830536212';
export const DELETED_USER_ID = '111111111111111111';

interface ChannelConfig {
	ServerGeneral: string;
	Notifications: string;
	GrandExchange: string;
	EconomyLogs: string;
	HelpAndSupport: string;
	BotLogs: string;
	GeneralChannel: string;
}

const OSBChannelConfig: ChannelConfig = {
	ServerGeneral: '342983479501389826',
	Notifications: '469523207691436042',
	GrandExchange: '682996313209831435',
	EconomyLogs: '802029843712573510',
	HelpAndSupport: '668073484731154462',
	BotLogs: isProduction ? '1051725977320964197' : TEST_SERVER_LOG_CHANNEL,
	GeneralChannel: isProduction ? GENERAL_CHANNEL_ID : (process.env.GENERAL_CHANNEL ?? GENERAL_CHANNEL_ID)
};

const BSOChannelConfig: ChannelConfig = {
	ServerGeneral: '342983479501389826',
	Notifications: '1042760447830536212',
	GrandExchange: '738780181946171493',
	EconomyLogs: '802029843712573510',
	HelpAndSupport: '970752140324790384',
	BotLogs: isProduction ? '1051725977320964197' : TEST_SERVER_LOG_CHANNEL,
	GeneralChannel: isProduction ? GENERAL_CHANNEL_ID : (process.env.GENERAL_CHANNEL ?? GENERAL_CHANNEL_ID)
};

const TestChannelConfig: ChannelConfig = {
	ServerGeneral: TEST_SERVER_LOG_CHANNEL,
	Notifications: TEST_SERVER_LOG_CHANNEL,
	GrandExchange: TEST_SERVER_LOG_CHANNEL,
	EconomyLogs: TEST_SERVER_LOG_CHANNEL,
	HelpAndSupport: TEST_SERVER_LOG_CHANNEL,
	BotLogs: TEST_SERVER_LOG_CHANNEL,
	GeneralChannel: TEST_SERVER_LOG_CHANNEL
};

export const Channel = isProduction ? (BOT_TYPE === 'OSB' ? OSBChannelConfig : BSOChannelConfig) : TestChannelConfig;

export const Roles = {
	Booster: '665908237152813057',
	Contributor: '456181501437018112',
	Moderator: '622806157563527178',
	Patron: '679620175838183424',
	EventOrganizer: '1149907536749801542',

	// Top Roles
	OSBTopSkiller: '795266465329709076',
	OSBTopCollector: '795271210141351947',
	OSBTopSacrificer: '795933981715464192',
	OSBTopMinigamer: '832798997033779220',
	OSBTopClueHunter: '839135887467610123',
	OSBTopSlayer: '856080958247010324',
	OSBTopFarmer: '894194027363205150',
	OSBTopGlobalCL: '1072426869028294747',

	BSOMassHoster: '759572886364225558',
	BSOTopSkiller: '848966830617788427',
	BSOTopCollector: '848966773885763586',
	BSOTopSacrificer: '848966732265160775',
	BSOTopMinigamer: '867967884515770419',
	BSOTopClueHunter: '848967350120218636',
	BSOTopSlayer: '867967551819358219',
	BSOTopInventor: '992799099801833582',
	BSOTopLeagues: '1005417171112972349',
	BSOTopTamer: '1054356709222666240',
	BSOTopMysterious: '1074592096968785960',
	BSOTopGlobalCL: '848966773885763586',
	BSOTopFarmer: '894194259731828786'
};

export enum ActivityGroup {
	Skilling = 'Skilling',
	Clue = 'Clue',
	Monster = 'Monster',
	Minigame = 'Minigame'
}

export enum BitField {
	PatronTier1 = 2,
	PatronTier2 = 3,
	PatronTier3 = 4,
	PatronTier4 = 5,
	PatronTier5 = 6,
	Moderator = 7,
	Contributor = 8,
	BypassAgeRestriction = 9,
	HasHosidiusWallkit = 10,
	HasPermanentEventBackgrounds = 11,
	HasPermanentTierOne = 12,
	DisabledRandomEvents = 13,
	PermanentIronman = 14,
	AlwaysSmallBank = 15,
	HasDexScroll = 16,
	HasArcaneScroll = 17,
	HasTornPrayerScroll = 18,
	HasSlepeyTablet = 20,
	PatronTier6 = 21,
	DisableBirdhouseRunButton = 22,
	DisableAshSanctifier = 23,
	BothBotsMaxedFreeTierOnePerks = 24,
	HasBloodbarkScroll = 25,
	DisableAutoFarmContractButton = 26,
	DisableGrandExchangeDMs = 27,
	HadAllSlayerUnlocks = 28,
	HasSwampbarkScroll = 29,
	HasSaradominsLight = 30,

	UsedScarredTablet = 31,
	UsedSirenicTablet = 32,
	UsedStrangledTablet = 33,
	UsedFrozenTablet = 34,
	CleanHerbsFarming = 35,
	SelfGamblingLocked = 36,
	DisabledFarmingReminders = 37,
	DisableClueButtons = 38,
	DisableAutoSlayButton = 39,
	DisableHighPeakTimeWarning = 40,
	DisableOpenableNames = 41,
	ShowDetailedInfo = 42,
	DisableTearsOfGuthixButton = 43,
	DisableDailyButton = 44,

	HasDeadeyeScroll = 45,
	HasMysticVigourScroll = 46,
	AllowPublicAPIDataRetrieval = 47,
	ToggleAutoRummage = 48,
	DisableDynamicTimestamp = 49,
	WikiContributor = 50,
	UnlimitedGiveaways = 51,
	ServerSupport = 52,
	DisabledPassiveImplings = 53,
	DisableAutoFarmButton = 54,
	DisableBankWeights = 55,
	DisableBankFavorites = 56,
	UnlimitedOpenUntil = 57,
	Boring = 58,
	HasRiteOfVileTransference = 59,
	DisableRiteOfVileTransference = 60,
	CompostWarning = 61,
	// 62 was used for Beaver pet recolors.

	OriginalCyrSupporter = 199,
	BannedFromGambling = 237
}

export interface IBitFieldData {
	name: string;
	/**
	 * Users can never 'choose' to get this, even in testing.
	 */
	protected: boolean;
	userConfigurable: boolean;
}

export const BitFieldData: Record<BitField, IBitFieldData> = {
	[BitField.Moderator]: { name: 'Moderator', protected: true, userConfigurable: false },
	[BitField.Contributor]: { name: 'Contributor', protected: true, userConfigurable: false },
	[BitField.HasPermanentTierOne]: { name: 'Permanent Tier 1', protected: true, userConfigurable: false },
	[BitField.PatronTier1]: { name: 'Tier 1 Patron', protected: false, userConfigurable: false },
	[BitField.PatronTier2]: { name: 'Tier 2 Patron', protected: false, userConfigurable: false },
	[BitField.PatronTier3]: { name: 'Tier 3 Patron', protected: false, userConfigurable: false },
	[BitField.PatronTier4]: { name: 'Tier 4 Patron', protected: false, userConfigurable: false },
	[BitField.PatronTier5]: { name: 'Tier 5 Patron', protected: false, userConfigurable: false },
	[BitField.PatronTier6]: { name: 'Tier 6 Patron', protected: false, userConfigurable: false },

	[BitField.HasHosidiusWallkit]: { name: 'Hosidius Wall Kit Unlocked', protected: false, userConfigurable: false },
	[BitField.HasDexScroll]: { name: 'Dexterous Scroll Used', protected: false, userConfigurable: false },
	[BitField.HasArcaneScroll]: { name: 'Arcane Scroll Used', protected: false, userConfigurable: false },
	[BitField.HasTornPrayerScroll]: { name: 'Torn Prayer Scroll Used', protected: false, userConfigurable: false },
	[BitField.HasSlepeyTablet]: { name: 'Slepey Tablet Used', protected: false, userConfigurable: false },
	[BitField.HasBloodbarkScroll]: { name: 'Runescroll of bloodbark Used', protected: false, userConfigurable: false },
	[BitField.HasSwampbarkScroll]: { name: 'Runescroll of swampbark Used', protected: false, userConfigurable: false },
	[BitField.HasSaradominsLight]: { name: "Saradomin's light Used", protected: false, userConfigurable: false },
	[BitField.HadAllSlayerUnlocks]: { name: 'Had All Slayer Unlocks', protected: false, userConfigurable: false },
	[BitField.UsedScarredTablet]: { name: 'Used Scarred Tablet', protected: false, userConfigurable: false },
	[BitField.UsedFrozenTablet]: { name: 'Used Frozen Tablet', protected: false, userConfigurable: false },
	[BitField.UsedSirenicTablet]: { name: 'Used Sirenic Tablet', protected: false, userConfigurable: false },
	[BitField.UsedStrangledTablet]: { name: 'Used Strangled Tablet', protected: false, userConfigurable: false },
	[BitField.SelfGamblingLocked]: { name: 'Self Gambling Lock', protected: false, userConfigurable: true },
	[BitField.BannedFromGambling]: { name: 'Banned from Gambling', protected: false, userConfigurable: false },
	[BitField.OriginalCyrSupporter]: { name: "One of Cyr's first Patrons", protected: true, userConfigurable: false },

	[BitField.BypassAgeRestriction]: { name: 'Bypassed Age Restriction', protected: false, userConfigurable: false },
	[BitField.HasPermanentEventBackgrounds]: {
		name: 'Permanent Event Backgrounds',
		protected: true,
		userConfigurable: false
	},
	[BitField.PermanentIronman]: { name: 'Permanent Ironman', protected: false, userConfigurable: false },
	[BitField.BothBotsMaxedFreeTierOnePerks]: {
		name: 'Free T1 Perks for Maxed in OSB/BSO',
		protected: true,
		userConfigurable: false
	},
	[BitField.DisableBankWeights]: { name: 'Disable Bank Weight Sorting', protected: false, userConfigurable: true },
	[BitField.DisableBankFavorites]: {
		name: 'Disable Bank Favorite Sort Priority',
		protected: false,
		userConfigurable: true
	},
	[BitField.UnlimitedOpenUntil]: {
		name: 'OpenUntil unlimited by default (P)',
		protected: false,
		userConfigurable: true
	},

	[BitField.AlwaysSmallBank]: { name: 'Always Use Small Banks', protected: false, userConfigurable: true },
	[BitField.DisabledRandomEvents]: { name: 'Disabled Random Events', protected: false, userConfigurable: true },
	[BitField.DisableBirdhouseRunButton]: {
		name: 'Disable Birdhouse Run Button',
		protected: false,
		userConfigurable: true
	},
	[BitField.DisableAshSanctifier]: { name: 'Disable Ash Sanctifier', protected: false, userConfigurable: true },
	[BitField.DisableAutoFarmContractButton]: {
		name: 'Disable Auto Farm Contract Button',
		protected: false,
		userConfigurable: true
	},
	[BitField.DisableGrandExchangeDMs]: {
		name: 'Disable Grand Exchange DMs',
		protected: false,
		userConfigurable: true
	},
	[BitField.CleanHerbsFarming]: {
		name: 'Clean herbs during farm runs',
		protected: false,
		userConfigurable: true
	},
	[BitField.DisabledFarmingReminders]: {
		name: 'Disable Farming Reminders',
		protected: false,
		userConfigurable: true
	},
	[BitField.DisableClueButtons]: {
		name: 'Disable Clue Buttons',
		protected: false,
		userConfigurable: true
	},
	[BitField.DisableAutoSlayButton]: {
		name: 'Disable Auto Slay Button',
		protected: false,
		userConfigurable: true
	},
	[BitField.DisableAutoFarmButton]: {
		name: 'Disable Auto Farm Button',
		protected: false,
		userConfigurable: true
	},
	[BitField.CompostWarning]: {
		name: 'Compost Warning',
		protected: false,
		userConfigurable: true
	},
	[BitField.DisableHighPeakTimeWarning]: {
		name: 'Disable Wilderness High Peak Time Warning',
		protected: false,
		userConfigurable: true
	},
	[BitField.DisableOpenableNames]: {
		name: 'Disable Names On Open',
		protected: false,
		userConfigurable: true
	},
	[BitField.ShowDetailedInfo]: {
		name: 'Show Detailed Info',
		protected: false,
		userConfigurable: true
	},
	[BitField.DisableTearsOfGuthixButton]: {
		name: 'Disable Tears of Guthix Trip Button',
		protected: false,
		userConfigurable: true
	},
	[BitField.DisableDailyButton]: {
		name: 'Disable Minion Daily Button',
		protected: false,
		userConfigurable: true
	},
	[BitField.AllowPublicAPIDataRetrieval]: {
		name: 'Allow Public API Data Retrieval',
		protected: false,
		userConfigurable: true
	},
	[BitField.DisableDynamicTimestamp]: {
		name: 'Disable Dynamic Minion Return Time',
		protected: false,
		userConfigurable: true
	},
	[BitField.DisabledPassiveImplings]: {
		name: 'Disabled Passive Implings',
		protected: false,
		userConfigurable: true
	},

	[BitField.HasDeadeyeScroll]: { name: 'Deadeye Scroll Used', protected: false, userConfigurable: false },
	[BitField.HasMysticVigourScroll]: { name: 'Mystic Vigour Scroll Used', protected: false, userConfigurable: false },
	[BitField.HasRiteOfVileTransference]: {
		name: 'Rite of vile transference Used',
		protected: false,
		userConfigurable: false
	},
	[BitField.DisableRiteOfVileTransference]: {
		name: 'Disable Rite of vile transference boost',
		protected: false,
		userConfigurable: true
	},
	[BitField.ToggleAutoRummage]: { name: 'Auto Rummage Vale Offerings', protected: false, userConfigurable: true },
	[BitField.WikiContributor]: { name: 'Wiki Contributor', protected: true, userConfigurable: false },
	[BitField.UnlimitedGiveaways]: { name: 'Unlimited Giveaways', protected: false, userConfigurable: false },
	[BitField.ServerSupport]: { name: 'Server Support', protected: true, userConfigurable: false },
	[BitField.Boring]: { name: 'Boring', protected: true, userConfigurable: false }
} as const;

export const BadgesEnum = {
	Developer: 0,
	Booster: 1,
	LimitedPatron: 2,
	Patron: 3,
	Moderator: 4,
	GreenGem: 5,
	Bug: 6,
	GoldenTrophy: 7,
	TopSacrifice: 8,
	TopSkiller: 9,
	TopCollector: 10,
	TopMinigame: 11,
	SotWTrophy: 12,
	Slayer: 13,
	TopGiveawayer: 14,
	Farmer: 15,
	Hacktoberfest: 16
} as const;

export const badges: { [key: number]: string } = {
	[BadgesEnum.Developer]: Emoji.Spanner,
	[BadgesEnum.Booster]: Emoji.PinkGem,
	[BadgesEnum.LimitedPatron]: Emoji.Crab,
	[BadgesEnum.Patron]: Emoji.BigOrangeGem,
	[BadgesEnum.Moderator]: Emoji.Hammer,
	[BadgesEnum.GreenGem]: Emoji.GreenGem,
	[BadgesEnum.Bug]: Emoji.Bug,
	[BadgesEnum.GoldenTrophy]: Emoji.Trophy,
	[BadgesEnum.TopSacrifice]: Emoji.Incinerator,
	[BadgesEnum.TopSkiller]: Emoji.Skiller,
	[BadgesEnum.TopCollector]: Emoji.CollectionLog,
	[BadgesEnum.TopMinigame]: Emoji.MinigameIcon,
	[BadgesEnum.SotWTrophy]: Emoji.SOTWTrophy,
	[BadgesEnum.Slayer]: Emoji.Slayer,
	[BadgesEnum.TopGiveawayer]: Emoji.SantaHat,
	[BadgesEnum.Farmer]: Emoji.Farming,
	[BadgesEnum.Hacktoberfest]: '<:hacktoberfest:1304259875634942082>'
};

export const MAX_XP = BOT_TYPE === 'OSB' ? 200_000_000 : 5_000_000_000;
export const MAX_LEVEL = BOT_TYPE === 'OSB' ? 99 : 120;
export const MAX_LEVEL_XP = convertLVLtoXP(MAX_LEVEL);
export const MAX_TOTAL_LEVEL = SkillsArray.length * MAX_LEVEL;
export const SILENT_ERROR = 'SILENT_ERROR';

export const PATRON_ONLY_GEAR_SETUP =
	'Sorry - but the `other` gear setup is only available for Tier 3 Patrons (and higher) to use.';

export const NMZ_STRATEGY = ['experience', 'points'] as const;
export type NMZStrategy = (typeof NMZ_STRATEGY)[number];

export const busyImmuneCommands = ['admin', 'rp'];

const globalConfigSchema = z.object({
	clientID: z.string().min(10).max(25),
	botToken: z.string().min(1),
	isCI: z.coerce.boolean().default(false),
	isProduction: z.boolean(),
	timeZone: z.literal('UTC'),
	adminUserIDs: z.array(z.string()).default(['425134194436341760', '157797566833098752']),
	maxingMessage: z.string().default('Congratulations on maxing!'),
	moderatorLogsChannels: z.string().default(''),
	supportServerID: z.string(),
	minimumLoggedPerfDuration: z.number().default(400),
	guildIdsToCache: z.array(z.string())
});

if (!process.env.BOT_TOKEN && !process.env.CI) {
	throw new Error(
		`You need to specify the BOT_TOKEN environment variable, copy your bot token from your config.ts and put it in the ".env" file like so:\n\nBOT_TOKEN=your_token_here`
	);
}

const guildId = {
	OldschoolGG: '342983479501389826',
	TestServer: TEST_SERVER_ID
};

const emojiServers = new Set([
	'869497440947015730',
	'324127314361319427',
	'363252822369894400',
	'395236850119213067',
	'325950337271857152',
	'395236894096621568'
]);

export const globalConfig = globalConfigSchema.parse({
	clientID: process.env.CLIENT_ID,
	botToken: process.env.BOT_TOKEN,
	isCI: process.env.CI,
	isProduction,
	timeZone: process.env.TZ,

	moderatorLogsChannels: isProduction ? '830145040495411210' : GENERAL_CHANNEL_ID,
	supportServerID: isProduction ? '342983479501389826' : TEST_SERVER_ID,
	guildIdsToCache: [guildId.OldschoolGG, guildId.TestServer, TEST_SERVER_ID, ...emojiServers]
});

if ((process.env.NODE_ENV === 'production') !== globalConfig.isProduction) {
	throw new Error('The NODE_ENV and isProduction variables must match');
}

export const gitHash = process.env.TEST ? 'TESTGITHASH' : execSync('git rev-parse HEAD').toString().trim();
const gitCommitDate = process.env.TEST
	? new Date('1970-01-01T00:00:00.000Z')
	: new Date(execSync('git show -s --format=%cI HEAD').toString().trim());
const gitCommitMessage = process.env.TEST ? 'Test build' : execSync('git show -s --format=%s HEAD').toString().trim();
const gitRecentCommits = process.env.TEST
	? ['TESTGIT Test build']
	: execSync('git log --pretty=format:%h%x09%s -n 10').toString().trim().split('\n').filter(Boolean);
const gitRemote = 'oldschoolgg/oldschoolbot';

const GIT_BRANCH = BOT_TYPE === 'BSO' ? 'bso' : 'master';
const GIT_REMOTE_BRANCH = `origin/${GIT_BRANCH}`;

function execGitOrNull(command: string): string | null {
	try {
		return execSync(command, { stdio: ['ignore', 'pipe', 'ignore'] })
			.toString()
			.trim();
	} catch {
		return null;
	}
}

export function formatGitSyncStatus(behind: number, ahead: number, remoteBranch: string): string {
	if (behind === 0 && ahead === 0) return `Up to date with \`${remoteBranch}\``;
	if (behind > 0 && ahead === 0) return `Behind \`${remoteBranch}\` by ${behind} commit${behind === 1 ? '' : 's'}`;
	if (behind === 0 && ahead > 0) return `Ahead of \`${remoteBranch}\` by ${ahead} commit${ahead === 1 ? '' : 's'}`;
	return `Diverged from \`${remoteBranch}\` (ahead ${ahead}, behind ${behind})`;
}

export function getGitSyncStatus() {
	if (process.env.TEST) return 'Testing build';
	const behindRaw = execGitOrNull(`git rev-list --count HEAD..${GIT_REMOTE_BRANCH}`);
	const aheadRaw = execGitOrNull(`git rev-list --count ${GIT_REMOTE_BRANCH}..HEAD`);
	if (behindRaw === null || aheadRaw === null) return `Sync status unavailable for \`${GIT_REMOTE_BRANCH}\``;
	const behind = Number.parseInt(behindRaw, 10);
	const ahead = Number.parseInt(aheadRaw, 10);
	if (Number.isNaN(behind) || Number.isNaN(ahead)) return `Sync status unavailable for \`${GIT_REMOTE_BRANCH}\``;
	return formatGitSyncStatus(behind, ahead, GIT_REMOTE_BRANCH);
}

export const META_CONSTANTS = {
	GIT_HASH: gitHash,
	GIT_COMMIT_DATE: gitCommitDate,
	GIT_COMMIT_MESSAGE: gitCommitMessage,
	GIT_RECENT_COMMITS: gitRecentCommits,
	GITHUB_URL: `https://github.com/${gitRemote}/commit/${gitHash}`,
	GITHUB_COMMITS_URL: `https://github.com/${gitRemote}/commits/${GIT_BRANCH}`,
	STARTUP_DATE: new Date(),
	GIT_DIFF_URL: `https://github.com/${gitRemote}/compare/${gitHash}...${GIT_BRANCH}`,
	RENDERED_STR: ''
};
META_CONSTANTS.RENDERED_STR = `**Date/Time:** ${dateFm(META_CONSTANTS.STARTUP_DATE)}
**Git Hash:** ${META_CONSTANTS.GIT_HASH.slice(0, 7)}
**Commit:** <${META_CONSTANTS.GITHUB_URL}>
**Code Difference:** <${META_CONSTANTS.GIT_DIFF_URL}>`;

export const masteryKey = BOT_TYPE === 'OSB' ? 'osb_mastery' : 'bso_mastery';

export const patronFeatures = {
	ShowEnteredInGiveawayList: {
		tier: PerkTier.Four
	},
	UnlimitedGiveaways: {
		tier: PerkTier.Four
	}
};

export const BSO_MAX_TOTAL_LEVEL = 3120;

if (!process.env.TEST && isMainThread) {
	console.log(
		`Starting... Git[${gitHash}] ClientID[${globalConfig.clientID}] Production[${globalConfig.isProduction}]`
	);
}

export const MAX_CLUES_DROPPED = 100;

export const PVM_METHODS = ['barrage', 'cannon', 'burst', 'chinning', 'none'] as const;
export type PvMMethod = (typeof PVM_METHODS)[number];

export const DEPRECATED_ACTIVITY_TYPES: activity_type_enum[] = [
	activity_type_enum.BirthdayEvent,
	activity_type_enum.Easter,
	activity_type_enum.HalloweenEvent,
	activity_type_enum.BlastFurnace, // During the slash command migration this moved to under the smelting activity
	activity_type_enum.Revenants, // This is now under monsterActivity
	activity_type_enum.KourendFavour // Kourend favor activity was removed
];

export const CONSTANTS = {
	DAILY_COOLDOWN: BOT_TYPE === 'BSO' ? Time.Hour * 4 : Time.Hour * 12,
	TEARS_OF_GUTHIX_CD: Time.Day * 7
};
