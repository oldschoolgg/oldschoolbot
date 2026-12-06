import path from 'node:path';
import { loadImage, Canvas as SkiaCanvas } from 'skia-canvas';

const goals = [
	{ snow: 15_000, label: 'Grandmaster clue', icon: 19_837 },
	{ snow: 30_000, label: 'Winter creature cards', icon: 74_110 },
	{ snow: 50_000, label: 'Starlight essence', icon: 74_106 },
	{ snow: 75_000, label: 'Christmas mystery box', icon: 74_115 }
];
const finalGoal = goals[goals.length - 1].snow;

export async function renderChristmasGoalImage(totalSnow: number): Promise<Buffer> {
	const width = 1_200;
	const height = 500;
	const canvas = new SkiaCanvas(width, height);
	const ctx = canvas.getContext('2d');
	ctx.imageSmoothingEnabled = false;
	ctx.fillStyle = '#c73742';
	ctx.fillRect(0, 0, width, height);
	for (let offset = -500; offset < width + 400; offset += 36) {
		ctx.fillStyle = '#f8e8d0';
		ctx.beginPath();
		ctx.moveTo(offset, 0);
		ctx.lineTo(offset + 18, 0);
		ctx.lineTo(offset - 232, 500);
		ctx.lineTo(offset - 250, 500);
		ctx.closePath();
		ctx.fill();
	}
	ctx.fillStyle = '#111b34';
	ctx.fillRect(25, 25, width - 50, height - 50);
	ctx.strokeStyle = '#e9c875';
	ctx.lineWidth = 4;
	ctx.strokeRect(27, 27, width - 54, height - 54);
	ctx.textAlign = 'center';
	ctx.fillStyle = '#ffe6a3';
	ctx.font = 'bold 52px Georgia';
	ctx.fillText('SAVE THE SOLSTICE', 600, 84);
	ctx.fillStyle = '#e6edf9';
	ctx.font = '24px Georgia';
	ctx.fillText('The North Wind stole Christmas warmth!', 600, 122);
	ctx.strokeStyle = '#6887ba';
	ctx.lineWidth = 5;
	for (const radius of [24, 39, 54]) {
		ctx.beginPath();
		ctx.arc(470, 217, radius, 0.25, Math.PI * 1.65);
		ctx.stroke();
	}
	ctx.fillStyle = '#d9e9ff';
	for (const [x, y] of [
		[470, 163],
		[433, 184],
		[511, 194],
		[446, 244],
		[492, 259],
		[470, 220]
	]) {
		ctx.fillRect(x - 2, y - 2, 5, 5);
	}
	ctx.fillStyle = '#f8e8d0';
	for (const [x, y] of [
		[82, 176],
		[154, 228],
		[245, 186],
		[951, 200],
		[1037, 166],
		[1115, 235]
	]) {
		ctx.fillStyle = '#287243';
		ctx.beginPath();
		ctx.moveTo(x, y - 28);
		ctx.lineTo(x - 21, y + 20);
		ctx.lineTo(x + 21, y + 20);
		ctx.closePath();
		ctx.fill();
		ctx.fillStyle = '#a5d9ec';
		for (const [dx, dy, len] of [
			[-10, -7, 9],
			[1, -1, 9],
			[-14, 7, 12]
		])
			ctx.fillRect(x + dx, y + dy, len, 2);
		ctx.fillStyle = '#75543a';
		ctx.fillRect(x - 3, y + 19, 6, 9);
	}
	ctx.fillStyle = '#fff4d5';
	for (const [x, y] of [
		[302, 170],
		[368, 221],
		[455, 183],
		[735, 176],
		[821, 220],
		[897, 169],
		[518, 245],
		[688, 236]
	]) {
		ctx.fillRect(x, y - 4, 2, 10);
		ctx.fillRect(x - 4, y, 10, 2);
	}
	const x0 = 100,
		x1 = 1_100,
		y = 310;
	ctx.fillStyle = '#72222b';
	ctx.strokeStyle = '#f4ead5';
	ctx.lineWidth = 5;
	ctx.beginPath();
	ctx.roundRect(x0, y, x1 - x0, 38, 18);
	ctx.fill();
	ctx.stroke();
	const filled = Math.max(
		0,
		Math.min(x1 - x0 - 6, Math.floor(((x1 - x0 - 6) * Math.min(totalSnow, finalGoal)) / finalGoal))
	);
	if (filled > 0) {
		ctx.fillStyle = '#39b85d';
		ctx.beginPath();
		ctx.roundRect(x0 + 4, y + 4, filled, 30, Math.min(14, filled / 2));
		ctx.fill();
	}
	for (const goal of goals) {
		const x = x0 + ((x1 - x0) * goal.snow) / finalGoal;
		const met = totalSnow >= goal.snow;
		ctx.strokeStyle = met ? '#fff4d5' : '#b8becb';
		ctx.lineWidth = 6;
		ctx.beginPath();
		ctx.moveTo(x, y - 18);
		ctx.lineTo(x, y + 54);
		ctx.stroke();
		ctx.fillStyle = met ? '#ffe48c' : '#d5dae8';
		ctx.font = 'bold 23px Georgia';
		ctx.fillText(goal.snow.toLocaleString(), x, y + 76);
		ctx.fillStyle = '#e6edf9';
		ctx.font = '16px Georgia';
		ctx.fillText(goal.label, x, y + 105);
		const icon = await loadImage(path.resolve('src/lib/resources/images/bso_icons', goal.icon + '.png'));
		ctx.save();
		ctx.translate(x, y - 57);
		ctx.rotate(((Math.random() * 60 - 30) * Math.PI) / 180);
		ctx.drawImage(icon, -25, -25, 50, 50);
		ctx.restore();
		if (met) {
			ctx.fillStyle = '#36bd61';
			ctx.beginPath();
			ctx.arc(x + 23, y - 62, 12, 0, Math.PI * 2);
			ctx.fill();
			ctx.strokeStyle = '#fff';
			ctx.lineWidth = 3;
			ctx.beginPath();
			ctx.moveTo(x + 17, y - 62);
			ctx.lineTo(x + 22, y - 57);
			ctx.lineTo(x + 30, y - 67);
			ctx.stroke();
		}
	}
	ctx.fillStyle = '#f0f3fa';
	ctx.font = '21px Georgia';
	ctx.fillText(totalSnow.toLocaleString() + ' snowflakes • Build the wall; redirect the gale!', 600, 454);
	return canvas.toBuffer('png');
}
