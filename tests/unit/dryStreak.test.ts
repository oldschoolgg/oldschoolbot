import { Items } from 'oldschooljs';
import { describe, expect, test } from 'vitest';

import { effectiveMonsters } from '../../src/lib/minions/data/killableMonsters/index.js';
import { getMonsterDryStreakItems } from '../../src/mahoji/commands/tools.js';

function monsterItems(monsterName: string) {
	const monster = effectiveMonsters.find(m => m.name === monsterName);
	if (!monster) throw new Error(`Monster not found: ${monsterName}`);
	return getMonsterDryStreakItems(monster);
}

function itemID(itemName: string) {
	return Items.getOrThrow(itemName).id;
}

describe('Drystreak monster validation', () => {
	test('rejects items the monster does not drop', () => {
		expect(monsterItems('Man').has(itemID('Twisted bow'))).toBe(false);
		expect(monsterItems('Vorkath').has(itemID('Twisted bow'))).toBe(false);
	});

	test('allows real monster drops', () => {
		expect(monsterItems('Man').has(itemID('Clue scroll (beginner)'))).toBe(true);
		expect(monsterItems('Vorkath').has(itemID('Vorki'))).toBe(true);
		expect(monsterItems('Nex').has(itemID('Torva platebody'))).toBe(true);
	});

	test('allows drops from sources without an ordinary monster drop table', () => {
		expect(monsterItems('TzTok-Jad').has(itemID('Tzrek-jad'))).toBe(true);
		expect(monsterItems('Mimic').has(itemID('Ring of 3rd age'))).toBe(true);
		expect(monsterItems('Zalcano').has(itemID('Smolcano'))).toBe(true);
		expect(monsterItems("Phosani's Nightmare").has(itemID('Little nightmare'))).toBe(true);
	});

	test('allows special loot drops recorded in collection logs', () => {
		expect(monsterItems('Royal Titans (Branda)').has(itemID('Deadeye prayer scroll'))).toBe(true);
	});
});
