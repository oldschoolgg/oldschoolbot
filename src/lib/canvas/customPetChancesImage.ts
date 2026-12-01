import {
	CL_PET_CHANCES_TITLE,
	type CustomPetChance,
	formatPetRate,
	petRateHours,
	STANDARD_PET_CHANCES_TITLE
} from '@/lib/bso/commands/customPetChances.js';

import path from 'node:path';
import { loadImage } from 'skia-canvas';

import { bankImageTask } from '@/lib/canvas/bankImage.js';
import { OSRSCanvas } from '@/lib/canvas/OSRSCanvas.js';

const columns = 7;
const cellWidth = 140;
const cellHeight = 120;
const sectionHeight = 26;
const inset = 9;
const divider = '#281e15';
const light = '#f0dfbd';

export async function renderCustomPetChances(
	adjustedPets: readonly CustomPetChance[],
	standardPets: readonly CustomPetChance[]
) {
	const sections = [
		{ title: CL_PET_CHANCES_TITLE, pets: adjustedPets },
		{ title: STANDARD_PET_CHANCES_TITLE, pets: standardPets }
	];
	const icons = new Map(
		await Promise.all(
			sections.flatMap(({ pets }) =>
				pets.map(async ({ id }) => {
					const icon = await loadImage(path.join(OSRSCanvas.ITEM_BSO_ICON_DIR, `${id}.png`));
					return [id, icon] as const;
				})
			)
		)
	);

	await bankImageTask.waitTillReady();
	const { sprite } = bankImageTask.getBgAndSprite();
	const width = inset * 2 + columns * cellWidth;
	const height =
		inset * 2 +
		sections.reduce((sum, { pets }) => sum + sectionHeight + Math.ceil(pets.length / columns) * cellHeight, 0);
	const canvas = new OSRSCanvas({ width, height, sprite });
	const { ctx } = canvas;
	canvas.drawBackgroundPattern();

	let sectionTop = inset;
	for (const { title, pets } of sections) {
		ctx.fillStyle = divider;
		ctx.fillRect(inset, sectionTop, width - inset * 2, sectionHeight);
		ctx.fillStyle = '#99794b';
		ctx.fillRect(inset, sectionTop, width - inset * 2, 2);
		ctx.fillRect(inset, sectionTop + sectionHeight - 2, width - inset * 2, 2);
		canvas.drawTitleText({ text: title, x: width / 2, y: sectionTop + 18, center: true });

		const gridTop = sectionTop + sectionHeight;
		for (const [index, pet] of pets.entries()) {
			const left = inset + (index % columns) * cellWidth;
			const top = gridTop + Math.floor(index / columns) * cellHeight;
			const center = left + cellWidth / 2;
			ctx.strokeStyle = divider;
			ctx.strokeRect(left + 0.5, top + 0.5, cellWidth, cellHeight);
			const line = (text: string, y: number, color = light) => {
				const textWidth = canvas.measureTextWidth(text);
				ctx.save();
				ctx.translate(center, top + y);
				ctx.scale(Math.min(1, (cellWidth - 10) / textWidth), 1);
				canvas.drawText({ text, x: 0, y: 0, color, center: true });
				ctx.restore();
			};

			canvas.drawText({ text: `CL ${pet.obtained}`, x: left + 5, y: top + 12, color: '#e2c183' });
			const icon = icons.get(pet.id)!;
			const scale = Math.min(1, 49 / icon.width, 31 / icon.height);
			const iconWidth = Math.round(icon.width * scale);
			const iconHeight = Math.round(icon.height * scale);
			ctx.drawImage(
				icon,
				center - Math.floor(iconWidth / 2),
				top + 13 + Math.floor((31 - iconHeight) / 2),
				iconWidth,
				iconHeight
			);
			line(pet.name, 53, '#ffcf7c');
			line(`Base: ${formatPetRate(pet.base)}`, 65);
			line(`per ${pet.unit}`, 76);
			const rate = pet.current ?? pet.base;
			const hours = petRateHours(rate, pet.unit);
			let nextLine = 88;
			if (pet.current !== undefined && pet.current !== pet.base) {
				line(`Now: ${formatPetRate(rate)}`, nextLine, '#fae3a0');
				nextLine += 12;
			}
			if (hours) {
				line(`(${hours}hrs)`, nextLine);
				nextLine += 12;
			}
			if (pet.detail) line(pet.detail, nextLine, '#e2c183');
		}
		sectionTop = gridTop + Math.ceil(pets.length / columns) * cellHeight;
	}
	canvas.drawBorder(sprite, false);
	return { name: 'custom-pet-chances.png', buffer: await canvas.toScaledOutput(2) };
}
