import type { APIApplicationCommandOptionChoice } from '@oldschoolgg/discord';
import { Time } from '@oldschoolgg/toolkit';
import { LRUCache } from 'lru-cache';

import type { BaseAutoCompleteOptions } from './commands/commandOptions.js';

type AutocompleteContext<T extends string | number> = BaseAutoCompleteOptions & { value: T };
type LoadContext = { userId: string; getUser(): Promise<MUser> };
type Match<T extends string | number> = (
	context: AutocompleteContext<T>
) => APIApplicationCommandOptionChoice<T>[] | Promise<APIApplicationCommandOptionChoice<T>[]>;

type AutocompleteCacheGroup = 'trips';

type CachedAutocomplete<T extends string | number> = {
	prepare(context: LoadContext): Promise<Match<T>>;
	cacheGroup?: AutocompleteCacheGroup;
};

export type AutocompleteCallback<T extends string | number> =
	| ((context: AutocompleteContext<T> & { user: MUser }) => ReturnType<Match<T>>)
	| CachedAutocomplete<T>;

export function cachedAutocomplete<Candidates, T extends string | number = string>(definition: {
	cacheGroup?: AutocompleteCacheGroup;
	load(context: LoadContext): Promise<Candidates>;
	match(candidates: Candidates, context: AutocompleteContext<T>): ReturnType<Match<T>>;
}): CachedAutocomplete<T> {
	return {
		cacheGroup: definition.cacheGroup,
		async prepare(context) {
			const candidates = await definition.load(context);
			return input => definition.match(candidates, input);
		}
	};
}

type AnyMatch = (context: AutocompleteContext<never>) => ReturnType<Match<string | number>>;
type MatcherSource = {
	prepare(context: LoadContext): Promise<AnyMatch>;
	cacheGroup?: AutocompleteCacheGroup;
};
type UserCache = {
	getUser: () => Promise<MUser>;
	matchers: Map<MatcherSource, Promise<AnyMatch>>;
};

const userCaches = new LRUCache<string, UserCache>({ max: 1000, ttl: 5 * Time.Minute });

export function invalidateAutocompleteCache(userId: string, cacheGroup?: AutocompleteCacheGroup) {
	if (!cacheGroup) {
		userCaches.delete(userId);
		return;
	}

	const matchers = userCaches.peek(userId)?.matchers;
	if (!matchers) return;
	for (const source of matchers.keys()) {
		if (source.cacheGroup === cacheGroup) matchers.delete(source);
	}
}

export function getAutocompleteMatcher(userId: string, source: MatcherSource) {
	let cache = userCaches.get(userId);
	if (!cache) {
		let user: Promise<MUser> | undefined;
		cache = {
			getUser: () =>
				(user ??= mUserFetch(userId).catch(error => {
					user = undefined;
					throw error;
				})),
			matchers: new Map()
		};
		userCaches.set(userId, cache);
	}

	const { matchers, getUser } = cache;
	let pending = matchers.get(source);
	if (!pending) {
		pending = source.prepare({ userId, getUser }).catch(error => {
			if (matchers.get(source) === pending) matchers.delete(source);
			throw error;
		});
		matchers.set(source, pending);
	}
	return pending;
}
