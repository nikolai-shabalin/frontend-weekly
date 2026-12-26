import { getCollection, render } from 'astro:content';
import { createMiniSearch } from '../lib/search/engine';
import { parseDigestArticles } from '../lib/search/parse-articles';

export async function GET() {
	const posts = await getCollection('digest');
	const miniSearch = createMiniSearch();

	for (const post of posts) {
		if (post.data.isHidden) {
			continue;
		}

		const { headings } = await render(post);
		const articles = await parseDigestArticles(post.body ?? '', {
			digestTitle: post.data.title,
			digestSlug: post.id,
			headings,
		});
		miniSearch.addAll(articles);
	}

	return new Response(JSON.stringify(miniSearch), {
		headers: {
			'Content-Type': 'application/json; charset=utf-8',
		},
	});
}
