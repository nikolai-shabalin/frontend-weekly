import type MiniSearch from 'minisearch';
import type { SearchArticle } from './types';

export const MIN_QUERY_LENGTH = 2;

const BASE_URL = import.meta.env.BASE_URL.replace(/\/?$/, '/');
let indexPromise: Promise<MiniSearch<SearchArticle>> | null = null;

type SearchHit = Pick<SearchArticle, 'title' | 'category' | 'digestTitle' | 'href'>;

async function loadIndex() {
	if (!indexPromise) {
		indexPromise = Promise.all([
			fetch(`${BASE_URL}search-index.json`),
			import('./engine'),
		]).then(async ([response, { loadMiniSearch }]) => {
			if (!response.ok) {
				throw new Error(`Failed to load search index: ${response.status}`);
			}
			return loadMiniSearch(await response.json());
		}).catch((error) => {
			indexPromise = null;
			throw error;
		});
	}

	return indexPromise;
}

export async function searchArticles(query: string): Promise<SearchHit[]> {
	const miniSearch = await loadIndex();
	return miniSearch.search(query).map((hit) => ({
		title: String(hit.title ?? ''),
		category: String(hit.category ?? ''),
		digestTitle: String(hit.digestTitle ?? ''),
		href: String(hit.href ?? ''),
	}));
}

function highlight(text: string, query: string) {
	const terms = query.trim().split(/\s+/).filter(Boolean);
	const pattern = terms.map((term) => term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|');
	const fragment = document.createDocumentFragment();
	let offset = 0;

	if (pattern) {
		for (const match of text.matchAll(new RegExp(pattern, 'gi'))) {
			fragment.append(text.slice(offset, match.index));
			const mark = document.createElement('mark');
			mark.textContent = match[0];
			fragment.append(mark);
			offset = match.index + match[0].length;
		}
	}

	fragment.append(text.slice(offset));
	return fragment;
}

function articleHref(href: string, title: string) {
	const url = new URL(href, window.location.origin);
	const text = encodeURIComponent(title.trim()).replaceAll('-', '%2D').replaceAll("'", '%27');
	return `${url.pathname}${url.search}${url.hash || '#'}:~:text=${text}`;
}

export function createResultLink(hit: SearchHit, query: string, classPrefix: string) {
	const link = document.createElement('a');
	link.className = `${classPrefix}__link`;
	link.href = articleHref(hit.href, hit.title);

	const title = document.createElement('span');
	title.className = `${classPrefix}__title`;
	title.append(highlight(hit.title, query));

	const meta = document.createElement('span');
	meta.className = `${classPrefix}__meta`;
	const issue = hit.digestTitle.match(/#\d+/);
	const digestLabel = issue ? `Дайджест ${issue[0]}` : hit.digestTitle;
	meta.textContent = hit.category ? `${hit.category} · ${digestLabel}` : digestLabel;

	link.append(title, meta);
	return link;
}

export function allResultsHref(query: string, page = 1) {
	const params = new URLSearchParams({ q: query });
	if (page > 1) {
		params.set('page', String(page));
	}
	return `${BASE_URL}search/?${params}`;
}

const pluralRules = new Intl.PluralRules('ru');

export function foundCountLabel(count: number, query: string) {
	switch (pluralRules.select(count)) {
		case 'one':
			return `Найдена ${count} статья по запросу «${query}»`;
		case 'few':
			return `Найдены ${count} статьи по запросу «${query}»`;
		default:
			return `Найдено ${count} статей по запросу «${query}»`;
	}
}
