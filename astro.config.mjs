// @ts-check
import { readFile } from 'node:fs/promises';
import { defineConfig } from 'astro/config';
import { parseFrontmatter } from 'astro/markdown';
import mdx from '@astrojs/mdx';
import sitemap from '@astrojs/sitemap';

const digestDirectory = new URL('./src/content/digest/', import.meta.url);

/** @param {string} slug */
async function readDigestFrontmatter(slug) {
	for (const extension of ['mdx', 'md']) {
		try {
			const source = await readFile(new URL(`${slug}.${extension}`, digestDirectory), 'utf8');
			return parseFrontmatter(source).frontmatter;
		} catch (error) {
			if (!error || typeof error !== 'object' || !('code' in error) || error.code !== 'ENOENT') {
				throw error;
			}
		}
	}
}

// https://astro.build/config
export default defineConfig({
	site: 'https://frontend-weekly.ru',
	base: '',
	experimental: {
		incrementalBuild: true,
	},
	vite: {
		build: {
			rolldownOptions: {
				onLog(level, log, defaultHandler) {
					if (
						log.code === 'MODULE_LEVEL_DIRECTIVE' &&
						log.id?.includes('?astroPropagatedAssets') &&
						log.message.includes('use astro:head-inject')
					) {
						return;
					}

					defaultHandler(level, log);
				}
			}
		}
	},
	integrations: [
		mdx(),
		sitemap({
			filter: (url) => new URL(url).pathname.replace(/\/$/, '') !== '/search',
			serialize: async (item) => {
				const slug = new URL(item.url).pathname.match(/^\/(weekly-digest-\d+)(?:-[0-9a-f]{8})?\/?$/)?.[1];
				if (!slug) return item;

				const frontmatter = await readDigestFrontmatter(slug);
				if (frontmatter?.isHidden === true) return undefined;

				const date = frontmatter?.updatedDate ?? frontmatter?.pubDate;
				if (typeof date !== 'string' && !(date instanceof Date)) return item;

				const lastmod = new Date(date);
				return Number.isNaN(lastmod.getTime()) ? item : { ...item, lastmod: lastmod.toISOString() };
			},
		})
	]
});
