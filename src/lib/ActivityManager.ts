import { cryptoRng } from 'node-rng/crypto';

import type { Activity, activity_type_enum } from '@/prisma/main.js';
import { invalidateAutocompleteCache } from '@/discord/autocompleteCache.js';
import { globalConfig } from '@/lib/constants.js';
import { onMinionActivityFinish } from '@/lib/events.js';
import type { OSInteraction } from '@/lib/structures/OSInteraction.js';
import { allTasks } from '@/lib/Task.js';
import type { PrismaCompatibleJsonObject } from '@/lib/types/index.js';
import type { ActivityTaskData } from '@/lib/types/minions.js';
import addSubTaskToActivityTask from '@/lib/util/addSubTaskToActivityTask.js';
import { handleTripFinish } from '@/lib/util/handleTripFinish.js';

function getActivityLogSummary(activity: Activity): string {
	if (activity.type !== 'Farming') {
		return '';
	}
	const data = activity.data as Record<string, unknown> | null;
	if (!data || typeof data !== 'object') {
		return '';
	}

	const plantsName =
		typeof data.plantsName === 'string' && data.plantsName.length > 0 ? data.plantsName : 'Unknown crop';
	const quantity = typeof data.quantity === 'number' ? data.quantity.toLocaleString() : null;

	const parts = [quantity ? `${plantsName} x${quantity}` : plantsName].filter(Boolean);

	if (parts.length === 0) {
		return '';
	}
	return `: ${parts.join(' ')}`;
}

class SActivityManager {
	private async getGuildIdForActivityError(channelId: string): Promise<string | null> {
		try {
			const channel = await Cache.getChannel(channelId);
			return channel.guild_id;
		} catch {
			return null;
		}
	}

	async cancelActivity(userID: string): Promise<void> {
		await prisma.activity.deleteMany({ where: { user_id: BigInt(userID), completed: false } });
		invalidateAutocompleteCache(userID, 'trips');
	}

	async startTrip<T extends ActivityTaskData>(tripData: Omit<T, 'finishDate' | 'id'>) {
		return addSubTaskToActivityTask(tripData);
	}

	convertStoredActivityToFlatActivity(activity: Activity, interaction?: OSInteraction): ActivityTaskData {
		const channelId = activity.channel_id?.toString() ?? interaction?.channelId?.toString() ?? null;
		if (!channelId) {
			throw new Error(`Activity ${activity.id} has no channel_id`);
		}

		return {
			...(activity.data as PrismaCompatibleJsonObject),
			type: activity.type as activity_type_enum,
			userID: activity.user_id.toString(),
			channelId,
			duration: activity.duration,
			finishDate: activity.finish_date.getTime(),
			id: activity.id
		} as ActivityTaskData;
	}

	async completeActivity(_activity: Activity): Promise<void> {
		const user = await mUserFetch(_activity.user_id.toString());
		const summary = getActivityLogSummary(_activity);
		Logging.logDebug(
			`Completing activity ${_activity.id} (${_activity.type}${summary}) for ${user.username}[${user.id}]`,
			{
				type: 'ACTIVITY',
				activity_type: _activity.type,
				data: _activity.data,
				user_id: _activity.user_id,
				username: user.username
			}
		);
		const activity = this.convertStoredActivityToFlatActivity(_activity);

		if (_activity.completed) {
			Logging.logError(new Error('Tried to complete an already completed task.'));
			return;
		}

		const task = allTasks.find(i => i.type === activity.type)!;
		if (!task && 1) {
			Logging.logError(new Error('Missing task'));
			return;
		}

		try {
			await task.run(
				{ ...activity, channelId: activity.channelId },
				{
					user,
					handleTripFinish,
					rng: cryptoRng
				}
			);
		} catch (err) {
			const date = new Date();
			Logging.logError(err as Error, {
				type: 'ACTIVITY_ERROR',
				user_id: activity.userID,
				activity_type: activity.type,
				activity_id: activity.id,
				channel_id: activity.channelId,
				guild_id: await this.getGuildIdForActivityError(activity.channelId),
				datetime: date.toISOString(),
				timestamp: date.getTime()
			});
		} finally {
			await onMinionActivityFinish(activity);
		}
	}

	async processPendingActivities(): Promise<void> {
		const activities: Activity[] = globalConfig.isProduction
			? await prisma.$queryRaw`SELECT * FROM activity WHERE completed = false AND finish_date < NOW() LIMIT 5;`
			: await prisma.$queryRaw`SELECT * FROM activity WHERE completed = false;`;

		if (activities.length > 0) {
			await prisma.activity.updateMany({
				where: {
					id: {
						in: activities.map(i => i.id)
					}
				},
				data: {
					completed: true
				}
			});
			await Promise.all(activities.map(_act => this.completeActivity(_act)));
		}
	}

	async minionIsBusy(userID: string | string): Promise<boolean> {
		const count = await prisma.activity.count({
			where: {
				OR: [
					{
						user_id: BigInt(userID)
					},
					{
						all_user_ids: {
							has: BigInt(userID)
						}
					}
				],
				completed: false
			}
		});
		return count > 0;
	}

	async anyMinionIsBusy(userIDs: (string | MUser)[]): Promise<boolean> {
		const count = await prisma.activity.count({
			where: {
				OR: [
					{
						user_id: {
							in: userIDs.map(id => (typeof id === 'string' ? BigInt(id) : BigInt(id.id)))
						}
					},
					{
						all_user_ids: {
							hasSome: userIDs.map(id => BigInt(typeof id === 'string' ? id : id.id))
						}
					}
				],
				completed: false
			}
		});
		return count > 0;
	}

	async getActivityOfUser(userID: string): Promise<ActivityTaskData | null> {
		const task = await prisma.activity.findFirst({
			where: {
				completed: false,
				OR: [
					{
						user_id: BigInt(userID)
					},
					{
						all_user_ids: {
							has: BigInt(userID)
						}
					}
				]
			}
		});
		return task ? this.convertStoredActivityToFlatActivity(task) : null;
	}
}

const ActivityManagerSingleton = new SActivityManager();

declare global {
	var ActivityManager: typeof ActivityManagerSingleton;
}

global.ActivityManager = ActivityManagerSingleton;
