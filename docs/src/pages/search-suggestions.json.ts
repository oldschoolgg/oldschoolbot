import { getCollection } from 'astro:content';

/**
 * Autocomplete index for the search dialog: every page title and heading.
 *
 * Generated at build time and fetched lazily when search is opened, so the
 * index is not embedded in every page. URLs are site-relative without the
 * base path; the search component prefixes the base at runtime.
 */

interface Suggestion {
	/** Display text: a page title or a heading. */
	t: string;
	/** Parent page title, for headings. */
	p?: string;
	/** Site-relative URL without the base path. */
	u: string;
	/** `page` for page titles, `heading` for headings. */
	k: 'page' | 'heading';
}

/** Slugify a heading the way Astro does (github-slugger). */
function slugify(text: string): string {
	return text
		.toLowerCase()
		.trim()
		.replace(/[^\p{L}\p{N}_\- ]/gu, '')
		.replace(/ /g, '-');
}

/** Strip inline Markdown/MDX from heading text, leaving the readable words. */
function cleanHeading(raw: string): string {
	return raw
		.replace(/\{#[^}]*\}\s*$/, '') // custom anchor, handled separately
		.replace(/!\[([^\]]*)\]\([^)]*\)/g, '$1') // images
		.replace(/\[([^\]]*)\]\([^)]*\)/g, '$1') // links
		.replace(/<[^>]+>/g, '') // inline HTML/components
		.replace(/[*_`~]/g, '') // emphasis/code markers
		.replace(/\s+/g, ' ')
		.trim();
}

function headingsFromBody(body: string): Array<{ text: string; slug: string }> {
	const headings: Array<{ text: string; slug: string }> = [];
	const slugCounts = new Map<string, number>();
	let inCodeFence = false;
	for (const line of body.split('\n')) {
		if (/^\s*(```|~~~)/.test(line)) {
			inCodeFence = !inCodeFence;
			continue;
		}
		if (inCodeFence) continue;
		const match = line.match(/^#{2,4}\s+(.+?)\s*#*\s*$/);
		if (!match) continue;
		const raw = match[1];
		// Headings that are only a [[...]] reference render as chips/icons, not
		// as readable text, so they make useless suggestions.
		if (/^\[\[[^\]]*\]\]$/.test(raw.trim())) continue;
		const text = cleanHeading(raw);
		if (!text) continue;
		const customAnchor = raw.match(/\{#([^}]*)\}\s*$/);
		let slug = customAnchor ? customAnchor[1] : slugify(text);
		if (!slug) continue;
		// Astro de-duplicates repeated heading slugs with a numeric suffix.
		const count = slugCounts.get(slug) ?? 0;
		slugCounts.set(slug, count + 1);
		if (count > 0) slug = `${slug}-${count}`;
		headings.push({ text, slug });
	}
	return headings;
}

export async function GET() {
	const entries = await getCollection('docs');
	const suggestions: Suggestion[] = [];
	for (const entry of entries) {
		if (entry.data.draft || entry.data.pagefind === false) continue;
		const url = entry.id === 'index' ? '/' : `/${entry.id}/`;
		suggestions.push({ t: entry.data.title, u: url, k: 'page' });
		for (const heading of headingsFromBody(entry.body ?? '')) {
			// A heading identical to the page title adds nothing over the page
			// suggestion itself.
			if (heading.text === entry.data.title) continue;
			suggestions.push({ t: heading.text, p: entry.data.title, u: `${url}#${heading.slug}`, k: 'heading' });
		}
	}
	return new Response(JSON.stringify(suggestions), {
		headers: { 'Content-Type': 'application/json' }
	});
}
