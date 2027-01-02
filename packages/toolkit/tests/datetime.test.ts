import { afterEach, expect, test, vi } from 'vitest';

import {
	discordTimestampRemaining,
	formatDurationModern,
	formatDurationReal,
	formatRelativeDuration,
	parseDuration,
	Time
} from '../src/util/datetime.js';

afterEach(() => {
	vi.useRealTimers();
});

test('formatDurationModern formats future and past durations', () => {
	expect(formatDurationModern(30_000)).toBe('in 30 seconds');
	expect(formatDurationModern(-Time.Day)).toBe('1 day ago');
});

test('discordTimestampRemaining includes relative and time timestamps', () => {
	vi.useFakeTimers();
	vi.setSystemTime(new Date('2025-01-01T00:00:00.000Z'));
	expect(discordTimestampRemaining(90_000)).toBe('<t:1735689690:R> (<t:1735689690:t>)');
});

test('parseDuration parses compact duration strings', () => {
	expect(parseDuration('1d')).toBe(Time.Day);
	expect(parseDuration('7d')).toBe(Time.Day * 7);
	expect(parseDuration('30s')).toBe(Time.Second * 30);
	expect(parseDuration('12h')).toBe(Time.Hour * 12);
	expect(parseDuration('1y')).toBe(Time.Year);
	expect(parseDuration('1mo')).toBe(Time.Month);
	expect(parseDuration('1m')).toBe(Time.Minute);
	expect(parseDuration('1ms')).toBe(Time.Millisecond);
	expect(parseDuration('1w')).toBe(Time.Week);
});

test('parseDuration supports negative and chained durations', () => {
	expect(parseDuration('-1d')).toBe(-Time.Day);
	expect(parseDuration('1h30m')).toBe(Time.Hour + Time.Minute * 30);
	expect(parseDuration('1 day 30 seconds')).toBe(Time.Day + Time.Second * 30);
});

test('parseDuration returns zero for invalid input', () => {
	expect(parseDuration('')).toBe(0);
	expect(parseDuration('abc')).toBe(0);
	expect(parseDuration('1')).toBe(0);
	expect(parseDuration('1q')).toBe(0);
});

test('formatDurationReal keeps the largest units and can count years', () => {
	expect(formatDurationReal(Time.Day * 400 + Time.Hour)).toBe('1 year, 35 days');
	expect(formatDurationReal(Time.Hour + Time.Minute + Time.Second, true, false, 0)).toBe('1h1m1s');
});

test('formatRelativeDuration words a duration as a time away', () => {
	expect(formatRelativeDuration(Time.Minute * 2)).toBe('in 2 minutes');
	expect(formatRelativeDuration(-Time.Minute)).toBe('1 minute ago');
	expect(formatRelativeDuration(Time.Minute, { prefix: 'about' })).toBe('in about 1 minute');
});
