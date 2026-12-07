import { createHash } from 'node:crypto';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { itemID } from 'oldschooljs';
import { FontLibrary } from 'skia-canvas';

import { createCanvas, loadImage } from '@/lib/canvas/canvasUtil.js';

export type ChristmasHead = 'wiseoldman-angry' | 'wiseoldman' | 'elf-sad' | 'elf' | 'santa' | 'santa-mad';
export type ChristmasAnimationFormat = 'webp' | 'gif' | 'off' | null | undefined;
export type ChatBoxTheme = 'christmas';

export function isAnimationFormat(format: string | undefined | null): format is ChristmasAnimationFormat {
	format = format ?? 'webp';
	return ['webp', 'gif', 'off'].includes(format);
}

const headFramesPath = path.resolve('src/lib/resources/images/chat_heads/animated');
const animationCachePath = path.resolve('src/lib/resources/images/anicache');
const animationCache = new Map<string, Promise<SendableFile>>();
const font = '16px RuneScape Quill 8';
FontLibrary.use('RuneScape Quill 8', path.resolve('src/lib/resources/osrs-font-quill-8.ttf'));
const renderRevision = '2026-12-06-christmas-four-line-layout';
const themeSettings: Record<
	ChatBoxTheme,
	{ textboxPath: string; titleColor: string; messageColor: string; giftTitle: string }
> = {
	christmas: {
		textboxPath: path.resolve('src/lib/resources/images/christmas-chatboxmessage-background.svg'),
		titleColor: '#810303',
		messageColor: '#000',
		giftTitle: 'Christmas'
	}
};

const portraitPrefixes: Record<ChristmasHead, string> = {
	'wiseoldman-angry': 'wiseOldMan_angry',
	wiseoldman: 'wiseOldMan_normal',
	'elf-sad': 'elf_sad',
	elf: 'elf_normal',
	santa: 'santa_normal',
	'santa-mad': 'santa_angry'
};

function displayName(head: ChristmasHead) {
	return head.startsWith('wiseoldman') ? 'Wise Old Man' : head.startsWith('santa') ? 'Santa' : 'Christmas Elf';
}

const MAX_CHAT_LINES = 4;

function wrapChatText(ctx: ReturnType<ReturnType<typeof createCanvas>['getContext']>, text: string, width: number) {
	const lines: string[] = [];
	for (const paragraph of text.split(/\r?\n/)) {
		let line = '';
		for (const word of paragraph.split(/\s+/).filter(Boolean)) {
			const candidate = line ? `${line} ${word}` : word;
			if (line && ctx.measureText(candidate).width > width) {
				lines.push(line);
				line = word;
			} else line = candidate;
		}
		if (line) lines.push(line);
	}
	return lines;
}

export function splitChatBoxContent(content: string, head?: ChristmasHead, itemID?: number): string[] {
	const canvas = createCanvas(519, 142);
	const ctx = canvas.getContext('2d');
	ctx.font = font;
	const hasPortrait = head !== undefined || itemID !== undefined;
	const width = hasPortrait ? 352 : 495;
	const lines = wrapChatText(ctx, content, width);
	const pages: string[] = [];
	for (let i = 0; i < lines.length; i += MAX_CHAT_LINES) pages.push(lines.slice(i, i + MAX_CHAT_LINES).join('\n'));
	return pages.length ? pages : [''];
}

async function rewardItemImage(rewardItem: number, quantity?: number) {
	const imageCanvas = createCanvas(128, 128);
	if ((quantity ?? 1) === 1) {
		try {
			const icon = await loadImage(path.resolve('src/lib/resources/images/bso_icons', `${rewardItem}.png`));
			const scale = Math.min(64 / icon.width, 80 / icon.height);
			const width = Math.round(icon.width * scale);
			const height = Math.round(icon.height * scale);
			imageCanvas
				.getContext('2d')
				.drawImage(icon, 32 + Math.floor((64 - width) / 2), 24 + Math.floor((80 - height) / 2), width, height);
			return await imageCanvas.png;
		} catch {}
	}
	const { OSRSCanvas } = await import('@/lib/canvas/OSRSCanvas.js');
	const itemCanvas = new OSRSCanvas({ width: 128, height: 128 });
	await itemCanvas.drawItemIDSprite({
		itemID: rewardItem,
		x: 32,
		y: 24,
		size: { width: 64, height: 80 },
		quantity
	});
	return await itemCanvas.toBuffer();
}

function cacheKey(identifier: string, content: string, theme: ChatBoxTheme, format: 'webp' | 'gif') {
	return createHash('sha256')
		.update(`${renderRevision}\0${identifier}\0${theme}\0${format}\0${content}`)
		.digest('hex');
}

async function renderFlatMessage({
	content,
	head,
	itemID: rewardItem,
	quantity,
	theme
}: {
	content: string;
	head?: ChristmasHead;
	itemID?: number;
	quantity?: number;
	theme: ChatBoxTheme;
}) {
	const canvas = createCanvas(519, 142);
	const ctx = canvas.getContext('2d');
	ctx.imageSmoothingEnabled = false;
	const themeStyle = themeSettings[theme];
	const background = await loadImage(themeStyle.textboxPath);
	ctx.drawImage(background, 0, 0);
	if (head) {
		const portrait = await loadImage(path.join(headFramesPath, `${portraitPrefixes[head]}_0.png`));
		ctx.drawImage(portrait, 12, Math.floor((background.height - portrait.height) / 2));
	} else if (rewardItem !== undefined) {
		const sprite = await loadImage(await rewardItemImage(rewardItem, quantity));
		ctx.drawImage(sprite, 12, 7, 128, 128);
	}
	ctx.font = font;
	ctx.fillStyle = themeStyle.titleColor;
	const title = head ? displayName(head) : themeStyle.giftTitle;
	const titleWidth = Math.floor(ctx.measureText(title).width);
	const textLeft = head || rewardItem !== undefined ? 155 : 12;
	const textWidth = head || rewardItem !== undefined ? 352 : 495;
	const textCenter = textLeft + textWidth / 2;
	ctx.fillText(title, Math.floor(textCenter - titleWidth / 2), 36);
	ctx.fillStyle = themeStyle.messageColor;
	const lines = wrapChatText(ctx, content, textWidth);
	if (lines.length > MAX_CHAT_LINES)
		throw new Error(`Chat box content exceeds ${MAX_CHAT_LINES} lines; split it with splitChatBoxContent`);
	for (let index = 0; index < lines.length; index++) {
		ctx.fillText(
			lines[index]!,
			Math.floor(textLeft + (textWidth - ctx.measureText(lines[index]!).width) / 2),
			58 + index * 18
		);
	}
	const scaled = createCanvas(canvas.width * 2, canvas.height * 2);
	scaled.getContext('2d').drawImage(canvas, 0, 0, canvas.width, canvas.height, 0, 0, scaled.width, scaled.height);
	return await scaled.png;
}

async function cachedAnimation({
	identifier,
	content,
	theme,
	format,
	name,
	createAnimation
}: {
	identifier: string;
	content: string;
	theme: ChatBoxTheme;
	format: 'webp' | 'gif';
	name: string;
	createAnimation: () => Promise<Buffer>;
}): Promise<SendableFile | undefined> {
	const key = cacheKey(identifier, content, theme, format);
	const filePath = path.join(animationCachePath, `${key}.${format}`);
	try {
		return { name, buffer: await readFile(filePath) };
	} catch {}
	const existing = animationCache.get(filePath);
	if (existing) return existing;
	const render = (async () => {
		const buffer = await createAnimation();
		await mkdir(animationCachePath, { recursive: true });
		await writeFile(filePath, buffer);
		return { name, buffer };
	})();
	animationCache.set(filePath, render);
	try {
		return await render;
	} finally {
		animationCache.delete(filePath);
	}
}

async function renderPrivateAnimation({
	head,
	itemID: rewardItem,
	quantity,
	content,
	theme,
	format
}: {
	head?: ChristmasHead;
	itemID?: number;
	quantity?: number;
	content: string;
	theme: ChatBoxTheme;
	format: 'webp' | 'gif';
}) {
	try {
		const animations = (await import(pathToFileURL(path.resolve('packages/cyr-animates/dist/index.js')).href)) as {
			renderChatBoxAnimation(options: {
				head?: ChristmasHead;
				itemImage?: Buffer;
				content: string;
				theme: ChatBoxTheme;
				format: 'webp' | 'gif';
				textboxPath: string;
				fontPath: string;
				portraitDirectory: string;
				portraitPrefix?: string;
				name: string;
			}): Promise<Buffer>;
		};
		let itemImage: Buffer | undefined;
		if (rewardItem !== undefined) itemImage = await rewardItemImage(rewardItem, quantity);
		return await animations.renderChatBoxAnimation({
			head,
			itemImage,
			content,
			theme,
			format,
			textboxPath: themeSettings[theme].textboxPath,
			fontPath: path.resolve('src/lib/resources/osrs-font-quill-8.ttf'),
			portraitDirectory: headFramesPath,
			portraitPrefix: head ? portraitPrefixes[head] : undefined,
			name: head ? displayName(head) : 'Christmas Gift'
		});
	} catch {
		return undefined;
	}
}

export async function chatBoxMessage({
	content,
	head,
	itemID: rewardItem,
	quantity,
	theme = 'christmas',
	format
}: {
	content: string;
	head?: ChristmasHead;
	itemID?: number;
	quantity?: number;
	theme?: ChatBoxTheme;
	format?: ChristmasAnimationFormat;
}): Promise<SendableFile> {
	const selectedFormat = format ?? 'webp';
	if (selectedFormat === 'off') {
		return {
			name: 'chat-box-message.png',
			buffer: await renderFlatMessage({ content, head, itemID: rewardItem, quantity, theme })
		};
	}
	const formatName = selectedFormat === 'gif' ? 'gif' : 'webp';
	const identifier = head ? `chatbox:${head}` : `chatbox:item:${rewardItem}:${quantity ?? 1}`;
	const animated = await cachedAnimation({
		identifier,
		content,
		theme,
		format: formatName,
		name: `chat-box-message.${formatName}`,
		createAnimation: async () => {
			const result = await renderPrivateAnimation({
				head,
				itemID: rewardItem,
				quantity,
				content,
				theme,
				format: formatName
			});
			if (!result) throw new Error('Private animation renderer is unavailable');
			return result;
		}
	}).catch(() => undefined);
	if (animated) return animated;
	return {
		name: 'chat-box-message.png',
		buffer: await renderFlatMessage({ content, head, itemID: rewardItem, quantity, theme })
	};
}

export async function christmasAshesImage() {
	const { OSRSCanvas } = await import('@/lib/canvas/OSRSCanvas.js');
	const ashes = await OSRSCanvas.getItemImage({ itemID: itemID('Ashes') });
	const canvas = createCanvas(128, 128);
	canvas.getContext('2d').drawImage(ashes, 0, 0, 128, 128);
	return await canvas.toBuffer('png');
}
