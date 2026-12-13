import { applyCustomItemEffects } from '@/lib/bso/canvas/customItemEffects.js';
import { handleSlayerMaskGlow } from '@/lib/bso/skills/slayer/slayerMaskHelms.js';

import { readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { formatItemStackQuantity, generateHexColorForCashStack } from '@oldschoolgg/toolkit';
import {
	type Canvas,
	type CanvasRenderingContext2D as CanvasContext,
	FontLibrary,
	type Image,
	loadImage,
	Canvas as SkiaCanvas
} from 'skia-canvas';

import { CanvasModule } from '@/lib/canvas/CanvasModule.js';
import type { CanvasSpritesheet, SpriteData } from '@/lib/canvas/CanvasSpritesheet.js';
import { type CanvasImage, drawImageWithOutline, getClippedRegion, type IBgSprite } from '@/lib/canvas/canvasUtil.js';
import { type IconPackID, ItemIconPacks } from '@/lib/canvas/iconPacks.js';
import { BitField, BOT_TYPE } from '@/lib/constants.js';

const Fonts = {
	Compact: '16px OSRSFontCompact',
	Bold: '16px RuneScape Bold 12',
	TinyPixel: '10px Smallest Pixel-7'
} as const;

type FontName = keyof typeof Fonts;

const fonts = {
	OSRSFont: './src/lib/resources/osrs-font.ttf',
	OSRSFontCompact: './src/lib/resources/osrs-font-compact.otf',
	'RuneScape Bold 12': './src/lib/resources/osrs-font-bold.ttf',
	'Smallest Pixel-7': './src/lib/resources/small-pixel.ttf',
	'RuneScape Quill 8': './src/lib/resources/osrs-font-quill-8.ttf'
} as const;

for (const [fontFamily, fontPath] of Object.entries(fonts)) {
	FontLibrary.use(fontFamily, fontPath);
}

export class OSRSCanvas {
	public static LOCAL_ICON_CACHE = new Map<number, CanvasImage>();
	public static ITEM_ICON_CACHE_DIR = path.resolve('icon_cache');
	public static ITEM_BSO_ICON_DIR = path.resolve('src/lib/resources/images/bso_icons');
	public static Fonts = Fonts;
	public static COLORS = {
		ORANGE: '#FF981F',
		WHITE: '#FFFFFF',
		RED: '#FF0000',
		DARK_RED: '#8F0000',
		GREEN: '#00FF00',
		DARK_GREEN: '#005F00',
		YELLOW: '#FFFF00',
		PURPLE: '#AC7FFF',
		MAGENTA: '#ff00f2',
		LIGHT_CHOCOLATE: '#494034'
	};
	private static tinyPixelYOffset: number | null = null;

	public sprite: IBgSprite | null = null;
	public ctx: CanvasContext;
	public itemSize = {
		width: 36,
		height: 32
	};
	public distanceFromTop = 32;
	public distanceFromSide = 16;
	public iconPackId: IconPackID | null = null;

	private canvas: SkiaCanvas;

	constructor({
		width,
		height,
		sprite,
		iconPackId
	}: { width: number; height: number; sprite?: IBgSprite | undefined | null; iconPackId?: IconPackID | null }) {
		this.canvas = new SkiaCanvas(width, height, { textContrast: 1, textGamma: 1 });
		this.canvas.gpu = false;
		this.ctx = this.canvas.getContext('2d');
		this.ctx.imageSmoothingEnabled = false;
		this.sprite = sprite ?? null;
		this.iconPackId = iconPackId ?? null;
	}

	measureText(text: string, font: FontName = 'Compact') {
		this.ctx.font = OSRSCanvas.Fonts[font];
		return this.ctx.measureText(text);
	}

	measureTextWidth(text: string, font: FontName = 'Compact'): number {
		this.ctx.font = OSRSCanvas.Fonts[font];
		const metrics = this.ctx.measureText(text);
		return metrics.width;
	}

	setHeight(height: number) {
		this.canvas.height = height;
		return this;
	}

	setWidth(width: number) {
		this.canvas.width = width;
		return this;
	}

	get width() {
		return this.canvas.width;
	}

	get height() {
		return this.canvas.height;
	}

	getCanvas() {
		return this.canvas;
	}

	private static getTinyPixelYOffset() {
		if (OSRSCanvas.tinyPixelYOffset !== null) return OSRSCanvas.tinyPixelYOffset;

		const baseline = 12;
		const expectedFirstRow = 7;
		const canvas = new SkiaCanvas(80, 24);
		canvas.gpu = false;
		const ctx = canvas.getContext('2d');
		ctx.font = Fonts.TinyPixel;
		ctx.fillStyle = '#fff';
		ctx.fillText('BEGINNER', 2, baseline);

		const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
		let firstRow = Number.POSITIVE_INFINITY;
		for (let i = 0; i < imageData.data.length; i += 4) {
			if (imageData.data[i + 3] === 0) continue;
			firstRow = Math.min(firstRow, Math.floor(i / 4 / canvas.width));
		}

		const offset = Number.isFinite(firstRow) ? expectedFirstRow - firstRow : 0;
		OSRSCanvas.tinyPixelYOffset = Math.abs(offset) <= 1 ? offset : 0;
		return OSRSCanvas.tinyPixelYOffset;
	}

	private rawDrawText({ text, x, y, font }: { text: string; x: number; y: number; font: FontName }) {
		if (font === 'TinyPixel') {
			this.ctx.fillText(text, x, y + OSRSCanvas.getTinyPixelYOffset());
			return;
		}

		const textPath = this.ctx.outlineText(text);
		this.ctx.fill(textPath.offset(x, y));
	}

	drawText({
		text,
		x,
		y,
		color = '#000000',
		font = 'Compact',
		center,
		maxWidth,
		lineHeight = 16
	}: {
		text: string;
		x: number;
		y: number;
		color?: string;
		font?: FontName;
		center?: boolean;
		maxWidth?: number;
		lineHeight?: number;
	}) {
		this.ctx.font = OSRSCanvas.Fonts[font];

		const textLines = [];
		if (maxWidth) {
			const measuredText = this.ctx.measureText(text);
			if (measuredText.width > maxWidth) {
				const explodedText = text.split(' ');
				let newTextLine = '';
				for (const word of explodedText) {
					const testLine = newTextLine ? `${newTextLine} ${word}` : word;
					if (this.ctx.measureText(testLine).width >= maxWidth && newTextLine) {
						textLines.push(newTextLine);
						newTextLine = word;
					} else {
						newTextLine = testLine;
					}
				}
				textLines.push(newTextLine);
			} else {
				textLines.push(text);
			}
		} else {
			textLines.push(text);
		}

		// Draw each line
		for (const [index, textLine] of textLines.entries()) {
			let lineX = x;
			const lineY = y + lineHeight * index;

			// Center each line if center is true
			if (center) {
				const textWidth = this.measureTextWidth(textLine.trim(), font);
				lineX -= Math.floor(textWidth / 2);
			}

			// Draw shadow/outline
			this.ctx.fillStyle = 'black';
			this.rawDrawText({ text: textLine.trim(), x: lineX + 1, y: lineY + 1, font });

			// Draw main text
			this.ctx.fillStyle = color;
			this.rawDrawText({ text: textLine.trim(), x: lineX, y: lineY, font });
		}
	}

	drawTitleText({ text, x, y, center }: { text: string; x: number; y: number; center?: boolean }) {
		return this.drawText({
			text,
			x,
			y,
			font: 'Bold',
			color: OSRSCanvas.COLORS.ORANGE,
			center
		});
	}

	drawSquare(x: number, y: number, w: number, h: number, color?: string) {
		const ctx = this.ctx;
		const pixelSize = 1;
		ctx.save();
		if (color) ctx.fillStyle = color;
		ctx.translate(0.5, 0.5);
		ctx.fillRect(x, y, w - pixelSize, h - pixelSize);
		ctx.translate(-0.5, -0.5);
		ctx.restore();
	}

	drawHollowSquare(x: number, y: number, w: number, h: number, color?: string) {
		const ctx = this.ctx;
		const pixelSize = 1;
		ctx.save();
		if (color) ctx.strokeStyle = color;
		ctx.translate(0.5, 0.5);
		ctx.lineWidth = pixelSize;
		ctx.moveTo(x, y); // top left
		ctx.lineTo(w + x - pixelSize, y); // top right
		ctx.lineTo(w + x - pixelSize, y + h - pixelSize); // bottom right
		ctx.lineTo(x, y + h - pixelSize); // bottom left
		ctx.lineTo(x, y); // top left
		ctx.translate(-0.5, -0.5);
		ctx.stroke();
		ctx.restore();
	}

	drawBackgroundPattern(_sprite?: IBgSprite) {
		const sprite = _sprite ?? this.sprite;
		if (!sprite) throw new Error('No sprite provided for drawing border');
		this.ctx.save();
		this.ctx.fillStyle = this.ctx.createPattern(sprite.repeatableBg, 'repeat')!;
		this.ctx.fillRect(0, 0, this.ctx.canvas.width, this.ctx.canvas.height);
		this.ctx.restore();
	}

	drawBorder(_sprite?: IBgSprite, titleLine = true) {
		if (!this.sprite) throw new Error('No sprite provided for drawing border');
		OSRSCanvas.drawBorder(this.ctx, _sprite ?? this.sprite, titleLine);
	}

	static drawBorder(ctx: CanvasContext, sprite: IBgSprite, titleLine = true) {
		if (!sprite) throw new Error('No sprite provided for drawing border');
		// Top border
		ctx.save();
		ctx.fillStyle = ctx.createPattern(sprite.border, 'repeat-x')!;
		ctx.translate(0, 0);
		ctx.scale(1, 1);
		ctx.fillRect(0, 0, ctx.canvas.width, sprite.border.height);
		ctx.restore();
		// Bottom border
		ctx.save();
		ctx.fillStyle = ctx.createPattern(sprite.border, 'repeat-x')!;
		ctx.translate(0, ctx.canvas.height);
		ctx.scale(1, -1);
		ctx.fillRect(0, 0, ctx.canvas.width, sprite.border.height);
		ctx.restore();
		// Right border
		ctx.save();
		ctx.fillStyle = ctx.createPattern(sprite.border, 'repeat-x')!;
		ctx.rotate((Math.PI / 180) * 90);
		ctx.translate(0, -ctx.canvas.width);
		ctx.fillRect(0, 0, ctx.canvas.height, sprite.border.height);
		ctx.restore();
		// Left border
		ctx.save();
		ctx.fillStyle = ctx.createPattern(sprite.border, 'repeat-x')!;
		ctx.rotate((Math.PI / 180) * 90);
		ctx.scale(1, -1);
		ctx.fillRect(0, 0, ctx.canvas.height, sprite.border.height);
		ctx.restore();
		// Corners
		// Top left
		ctx.save();
		ctx.scale(1, 1);
		ctx.drawImage(sprite.borderCorner, 0, 0);
		ctx.restore();
		// Top right
		ctx.save();
		ctx.translate(ctx.canvas.width, 0);
		ctx.scale(-1, 1);
		ctx.drawImage(sprite.borderCorner, 0, 0);
		ctx.restore();
		// Bottom right
		ctx.save();
		ctx.translate(ctx.canvas.width, ctx.canvas.height);
		ctx.scale(-1, -1);
		ctx.drawImage(sprite.borderCorner, 0, 0);
		ctx.restore();
		// Bottom left
		ctx.save();
		ctx.translate(0, ctx.canvas.height);
		ctx.scale(1, -1);
		ctx.drawImage(sprite.borderCorner, 0, 0);
		ctx.restore();
		// Title border
		if (titleLine) {
			ctx.save();
			ctx.fillStyle = ctx.createPattern(sprite.borderTitle, 'repeat-x')!;
			ctx.translate(sprite.border.height - 1, 27);
			ctx.fillRect(0, 0, ctx.canvas.width - sprite.border.height * 2 + 2, sprite.borderTitle.height);
			ctx.restore();
		}
	}

	private static getItemSpriteData(itemID: number): CanvasSpritesheet | null {
		if (BOT_TYPE === 'BSO' && CanvasModule.Spritesheet.BSOItems.has(itemID)) {
			return CanvasModule.Spritesheet.BSOItems;
		}

		if (CanvasModule.Spritesheet.OSRSItems.has(itemID)) {
			return CanvasModule.Spritesheet.OSRSItems;
		}

		return null;
	}

	public static async getItemImage({
		itemID,
		iconPackId
	}: {
		itemID: number;
		iconPackId?: IconPackID;
	}): Promise<Canvas | CanvasImage> {
		await CanvasModule.waitTillReady();

		// Custom item icon pack icons
		if (iconPackId && ItemIconPacks[iconPackId].icons.has(itemID)) {
			return ItemIconPacks[iconPackId].icons.get(itemID) as Image;
		}

		// Ensure Spritesheets are fully loaded first.
		await CanvasModule.waitTillReady();
		// Spritesheet icons
		const itemSpriteData = OSRSCanvas.getItemSpriteData(itemID);
		if (itemSpriteData) {
			const { x, y, width, height } = itemSpriteData.getData(itemID) as SpriteData;
			return getClippedRegion(itemSpriteData.getImage(), x, y, width, height);
		}

		return OSRSCanvas.loadLocalIcon(itemID);
	}

	// If the image isnt in the spritesheet, use a local image instead
	private static async loadLocalIcon(itemID: number): Promise<Image> {
		const cached = OSRSCanvas.LOCAL_ICON_CACHE.get(itemID);
		if (cached) return cached;
		const filename = `${itemID}.png`;
		let onDisk = await readFile(path.join('./src/lib/resources/images/osb_icons', filename)).catch(() =>
			readFile(path.join(OSRSCanvas.ITEM_ICON_CACHE_DIR, filename)).catch(() => null)
		);
		// BSO only: Check if the image is in the bso_icons folder
		if (!onDisk)
			onDisk = await readFile(path.join(OSRSCanvas.ITEM_BSO_ICON_DIR, `${itemID}.png`)).catch(() => null);
		if (onDisk) {
			const image = await loadImage(onDisk);
			OSRSCanvas.LOCAL_ICON_CACHE.set(itemID, image);
			return image;
		}
		const imageBuffer = await fetch(`https://chisel.weirdgloop.org/static/img/osrs-sprite/${itemID}.png`).then(
			result => result.arrayBuffer().then(Buffer.from)
		);

		await writeFile(path.join(OSRSCanvas.ITEM_ICON_CACHE_DIR, `${itemID}.png`), imageBuffer);
		const image = await loadImage(imageBuffer);
		OSRSCanvas.LOCAL_ICON_CACHE.set(itemID, image);
		return image;
	}

	async drawItemIDSprite({
		itemID,
		x,
		y,
		outline,
		iconPackId = this.iconPackId ?? undefined,
		size,
		quantity,
		textColor,
		glow,
		user,
		override_show_paints: show_paints,
		effect
	}: {
		itemID: number;
		x: number;
		y: number;
		outline?: { outlineColor: string; alpha: number };
		iconPackId?: IconPackID;
		size?: { width: number; height: number };
		quantity?: number;
		textColor?: string;
		glow?: {
			color: string;
			radius: number;
			blur: number;
		};
		user?: MUser | null | undefined;
		override_show_paints?: boolean | undefined;
		effect?: Image | Canvas | undefined;
	}) {
		const itemIcon: Image | Canvas = await OSRSCanvas.getItemImage({ itemID, iconPackId });
		const targetSize = size ?? this.itemSize;
		const scale = size ? Math.min(targetSize.width / itemIcon.width, targetSize.height / itemIcon.height) : 1;
		const drawWidth = Math.round(itemIcon.width * scale);
		const drawHeight = Math.round(itemIcon.height * scale);
		const destX = Math.floor(
			x + (targetSize.width - drawWidth) / 2 - (!size && drawWidth > 32 ? (drawWidth - 32) / 2 : 0)
		);
		const destY = Math.floor(y + (targetSize.height - drawHeight) / 2);
		let customImage: Image | null = null;

		if (user && show_paints !== false) {
			if (show_paints === true || !(user.bitfield?.includes(BitField.DisablePaints) ?? false)) {
				customImage = await applyCustomItemEffects(user, itemID);
			}
		}

		const args = [
			customImage ?? itemIcon,
			0,
			0,
			itemIcon.width,
			itemIcon.height,
			destX,
			destY,
			drawWidth,
			drawHeight
		] as const;

		if (effect) {
			const centerX = destX + drawWidth / 2;
			const centerY = destY + drawHeight / 2;
			const effectScale = size ? Math.min(drawWidth / effect.width, drawHeight / effect.height) : 1;
			const effectWidth = Math.round(effect.width * effectScale);
			const effectHeight = Math.round(effect.height * effectScale);
			const effectX = centerX - effectWidth / 2;
			const effectY = centerY - effectHeight / 2;
			this.ctx.drawImage(effect, effectX, effectY, effectWidth, effectHeight);
		}
		glow = handleSlayerMaskGlow({ itemID, user, glow });

		if (glow) {
			this.drawGlowingBlur(destX + drawWidth / 2, destY + drawHeight / 2, glow.radius, glow.color, glow.blur);
		}

		if (outline) {
			drawImageWithOutline(this.ctx, ...args, outline.outlineColor);
		} else {
			this.ctx.drawImage(...args);
		}

		if (quantity) {
			this.drawText({
				text: formatItemStackQuantity(quantity),
				x: x + this.distanceFromSide - 18,
				y: y + this.distanceFromTop - 24,
				color: textColor ?? generateHexColorForCashStack(quantity)
			});
		}
	}

	public drawGlowingBlur(x: number, y: number, radius: number, color: string, blur: number, intensity = 1) {
		this.ctx.save();
		const filters = [
			`blur(${blur * 0.3}px)`,
			`drop-shadow(0 0 ${blur}px ${color})`,
			`drop-shadow(0 0 ${blur * 2}px ${color})`,
			`brightness(${1 + intensity * 0.5})`,
			`saturate(${1 + intensity * 0.3})`
		];

		this.ctx.filter = filters.join(' ');
		this.ctx.fillStyle = color;
		this.ctx.beginPath();
		this.ctx.arc(x, y, radius, 0, Math.PI * 2);
		this.ctx.fill();

		this.ctx.restore();
	}

	async toScaledOutput(scale: number) {
		const scaledCanvas = new OSRSCanvas({ width: this.width * scale, height: this.height * scale });
		scaledCanvas.ctx.drawImage(
			this.canvas,
			0,
			0,
			this.width,
			this.height,
			0,
			0,
			scaledCanvas.width,
			scaledCanvas.height
		);
		return scaledCanvas.toBuffer();
	}

	public async toBuffer() {
		return this.canvas.png;
	}
}
