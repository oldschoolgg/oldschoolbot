import { notEmpty } from './util/typeChecking.js';

export function cleanString(str: string): string {
	return str.replace(/[^0-9a-zA-Z+]/gi, '').toUpperCase();
}

export function stringMatches(str: string | number = '', str2: string | number = ''): boolean {
	return cleanString(str.toString()) === cleanString(str2.toString());
}

export function replaceWhitespaceAndUppercase(str: string): string {
	return str.replace(/\s/g, '').toUpperCase();
}

export function toTitleCase(str: string): string {
	const splitStr = str.toLowerCase().split(' ');
	for (let i = 0; i < splitStr.length; i++) {
		splitStr[i] = splitStr[i].charAt(0).toUpperCase() + splitStr[i].substring(1);
	}
	return splitStr.join(' ');
}

export function truncateString(str: string, maxLen: number): string {
	if (str.length < maxLen) return str;
	return `${str.slice(0, maxLen - 3)}...`;
}

const validChars = 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';

export function miniID(length: number): string {
	let id = '';

	for (let i = 0; i < length; i++) {
		const randomChar = validChars[Math.floor(Math.random() * validChars.length)];

		id += randomChar;
	}

	return id;
}

export function stringSearch(
	needle: string,
	haystack: string | string[] | { name: string; alias?: string[]; aliases?: string[] }
): boolean {
	if (typeof haystack === 'string') {
		return haystack.toLowerCase().includes(needle.toLowerCase());
	}

	if (Array.isArray(haystack)) {
		return haystack.some(i => i.toLowerCase().includes(needle.toLowerCase()));
	}

	if (haystack.name.toLowerCase().includes(needle.toLowerCase())) return true;
	if (haystack.aliases) {
		return haystack.aliases.some(alias => alias.toLowerCase().includes(needle.toLowerCase()));
	}

	if (haystack.alias) {
		return haystack.alias.some(alias => alias.toLowerCase().includes(needle.toLowerCase()));
	}

	return false;
}

// Useful for autocomplete
export function partialMatch<T extends { name?: string; alias?: readonly string[]; aliases?: readonly string[] }>(
	needle: string,
	haystack: string | string[] | T
): boolean {
	if (typeof haystack === 'string') {
		return cleanString(haystack).includes(cleanString(needle));
	}

	if (Array.isArray(haystack)) {
		return haystack.some(i => cleanString(i).includes(cleanString(needle)));
	}

	if (haystack.name && cleanString(haystack.name).includes(cleanString(needle))) return true;
	if (haystack.aliases) {
		return haystack.aliases.some(alias => cleanString(alias).includes(cleanString(needle)));
	}

	if (haystack.alias) {
		return haystack.alias.some(alias => cleanString(alias).includes(cleanString(needle)));
	}

	return false;
}

export function ellipsize(str: string, maxLen = 2000): string {
	if (str.length > maxLen) {
		return `${str.substring(0, maxLen - 3)}...`;
	}
	return str;
}

export function splitMessage(
	text: string,
	{
		maxLength = 2000,
		char = '\n',
		prepend = '',
		append = ''
	}: {
		maxLength?: number | undefined;
		char?: string | undefined;
		prepend?: string | undefined;
		append?: string | undefined;
	} = {}
): string[] {
	if (text.length <= maxLength) return [text];
	let splitText: string[] = [text];
	if (Array.isArray(char)) {
		while (char.length > 0 && splitText.some(elem => elem.length > maxLength)) {
			const currentChar = char.shift();
			if (currentChar instanceof RegExp) {
				splitText = splitText.flatMap(chunk => chunk.match(currentChar)).filter(notEmpty);
			} else {
				splitText = splitText.flatMap(chunk => chunk.split(currentChar));
			}
		}
	} else {
		splitText = text.split(char);
	}
	if (splitText.some(elem => elem.length > maxLength)) throw new RangeError('SPLIT_MAX_LEN');
	const messages = [];
	let msg = '';
	for (const chunk of splitText) {
		if ((msg + char + chunk + append).length > maxLength) {
			messages.push(msg + append);
			msg = prepend;
		}
		msg += (msg !== prepend ? char : '') + chunk;
	}
	return messages.concat(msg).filter(m => m);
}
