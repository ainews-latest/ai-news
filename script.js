// AI News Fetcher - Adaptive RSS + API Fallback Strategy
class AINewsFetcher {
    constructor() {
        this.contentGrid = document.getElementById('content-grid');
        this.loading = document.getElementById('loading');
        this.rssTimeout = 5000; // 5 seconds timeout for RSS
        this.init();
    }

    async init() {
        try {
            await this.fetchAllContent();
        } catch (error) {
            console.error('Error fetching content:', error);
            this.showError();
        }
    }

    async fetchAllContent() {
        const content = [];
        let rssFailureCount = 0;

        const [techCrunchContent, rssFailures1] = await this.fetchWithFallback(
            () => this.fetchTechCrunchRSS(), 
            () => this.fetchDevToAPI(), 
            'TechCrunch', 2
        );

        const [openAIContent, rssFailures2] = await this.fetchWithFallback(
            () => this.fetchOpenAIRSS(), 
            () => this.fetchArXivAPI(), 
            'OpenAI', 1
        );

        const [aiNewsContent, rssFailures3] = await this.fetchWithFallback(
            () => this.fetchAINewsRSS(), 
            () => this.fetchRedditAPI(), 
            'AI News', 1
        );

        const hackerNewsContent = await this.fetchHackerNewsAPI();

        rssFailureCount = rssFailures1 + rssFailures2 + rssFailures3;

        if (rssFailureCount === 3) {
            console.log('All RSS feeds failed - using full API fallback mode');
        } else if (rssFailureCount > 0) {
            console.log(`${rssFailureCount} RSS feeds failed - using individual API fallbacks`);
        } else {
            console.log('All RSS feeds working - optimal content delivery');
        }

        content.push(...techCrunchContent, ...openAIContent, ...aiNewsContent, ...hackerNewsContent);
        this.displayContent(content);
        this.hideLoading();
    }

    async fetchWithFallback(rssFetcher, apiFallback, sourceName, expectedItems) {
        try {
            console.log(`Trying ${sourceName} RSS...`);
            const rssResult = await Promise.race([
                rssFetcher(),
                this.timeoutPromise(this.rssTimeout)
            ]);

            if (rssResult && rssResult.length >= expectedItems) {
                console.log(`${sourceName} RSS successful`);
                return [rssResult, 0];
            } else {
                throw new Error(`${sourceName} RSS returned insufficient items`);
            }
        } catch (error) {
            console.log(`${sourceName} RSS failed, using API fallback:`, error.message);
            try {
                const apiResult = await apiFallback();
                return [apiResult, 1];
            } catch (apiError) {
                console.error(`${sourceName} API fallback also failed:`, apiError);
                return [[], 1];
            }
        }
    }

    timeoutPromise(ms) {
        return new Promise((_, reject) => 
            setTimeout(() => reject(new Error('RSS timeout')), ms)
        );
    }

    cleanDescription(description) {
        if (!description) return 'Latest AI development - click to read more';

        const cleaned = description
            .replace(/<[^>]*>/g, '')
            .replace(/&quot;/g, '"')
            .replace(/&amp;/g, '&')
            .replace(/&lt;/g, '<')
            .replace(/&gt;/g, '>')
            .replace(/&nbsp;/g, ' ')
            .trim();

        return cleaned.length > 150 ? cleaned.substring(0, 150) + '...' : cleaned;
    }

    displayContent(content) {
        if (content.length === 0) {
            this.contentGrid.innerHTML = '<p>No content available at the moment. Please try again later.</p>';
            return;
        }

        this.contentGrid.innerHTML = content.map(item => `
            <div class="news-card">
                <span class="category category-${item.category}">${item.type}</span>
                <div class="news-title">
                    <a href="${item.url}" target="_blank" rel="noopener">${item.title}</a>
                </div>
                <div class="news-description">${item.description}</div>
                <div class="news-meta">
                    <span class="source">Source: ${item.source}</span>
                    <div class="voting">
                        <button class="vote-btn" onclick="vote('${item.id}', 'up')">
                            👍 <span id="up-${item.id}">0</span>
                        </button>
                        <button class="vote-btn" onclick="vote('${item.id}', 'down')">
                            👎 <span id="down-${item.id}">0</span>
                        </button>
                    </div>
                </div>
            </div>
        `).join('');
    }

    hideLoading() {
        this.loading.style.display = 'none';
    }

    showError() {
        this.loading.innerHTML = 'Unable to load content. <button onclick="location.reload()">Try Again</button>';
    }

    async fetchTechCrunchRSS() {
        const response = await fetch('https://api.allorigins.win/get?url=' + encodeURIComponent('https://techcrunch.com/category/artificial-intelligence/feed/'));
        const data = await response.json();

        if (!data.contents) throw new Error('TechCrunch RSS fetch failed');

        const parser = new DOMParser();
        const xmlDoc = parser.parseFromString(data.contents, 'text/xml');
        const items = xmlDoc.getElementsByTagName('item');

        const articles = [];
        for (let i = 0; i < Math.min(items.length, 2); i++) {
            const item = items[i];
            const title = item.getElementsByTagName('title')[0]?.textContent || '';
            const description = item.getElementsByTagName('description')[0]?.textContent || '';
            const link = item.getElementsByTagName('link')[0]?.textContent || '';

            articles.push({
                id: `techcrunch-${i}-${Date.now()}`,
                category: 'product',
                title: title.trim(),
                description: this.cleanDescription(description),
                url: link.trim(),
                source: 'TechCrunch',
                type: 'Product Launch'
            });
        }

        return articles;
    }

    async fetchDevToAPI() {
        const response = await fetch('https://dev.to/api/articles?tag=ai&per_page=2');
        const data = await response.json();

        return data.slice(0, 2).map(article => ({
            id: `devto-${article.id}`,
            category: 'product',
            title: article.title,
            description: article.description || 'AI development article from Dev.to',
            url: article.url,
            source: 'Dev.to',
            type: 'Product Launch'
        }));
    }

    async fetchOpenAIRSS() {
        const response = await fetch('https://api.allorigins.win/get?url=' + encodeURIComponent('https://openai.com/blog/rss.xml'));
        const data = await response.json();

        if (!data.contents) throw new Error('OpenAI RSS fetch failed');

        const parser = new DOMParser();
        const xmlDoc = parser.parseFromString(data.contents, 'text/xml');
        const items = xmlDoc.getElementsByTagName('item');

        const articles = [];
        for (let i = 0; i < Math.min(items.length, 1); i++) {
            const item = items[i];
            const title = item.getElementsByTagName('title')[0]?.textContent || '';
            const description = item.getElementsByTagName('description')[0]?.textContent || '';
            const link = item.getElementsByTagName('link')[0]?.textContent || '';

            articles.push({
                id: `openai-${i}-${Date.now()}`,
                category: 'research',
                title: title.trim(),
                description: this.cleanDescription(description),
                url: link.trim(),
                source: 'OpenAI',
                type: 'Research Paper'
            });
        }

        return articles;
    }

    async fetchArXivAPI() {
        const response = await fetch('https://export.arxiv.org/api/query?search_query=cat:cs.AI&start=0&max_results=1&sortBy=submittedDate&sortOrder=descending');
        const xmlText = await response.text();

        const parser = new DOMParser();
        const xmlDoc = parser.parseFromString(xmlText, 'text/xml');
        const entries = xmlDoc.getElementsByTagName('entry');

        const papers = [];
        for (let i = 0; i < Math.min(entries.length, 1); i++) {
            const entry = entries[i];
            const title = entry.getElementsByTagName('title')[0]?.textContent || '';
            const summary = entry.getElementsByTagName('summary')[0]?.textContent || '';
            const link = entry.getElementsByTagName('id')[0]?.textContent || '';

            papers.push({
                id: `arxiv-${i}-${Date.now()}`,
                category: 'research',
                title: title.trim(),
                description: summary.trim().substring(0, 150) + '...',
                url: link,
                source: 'arXiv',
                type: 'Research Paper'
            });
        }

        return papers;
    }

    async fetchAINewsRSS() {
        const response = await fetch('https://api.allorigins.win/get?url=' + encodeURIComponent('https://www.artificialintelligence-news.com/feed/'));
        const data = await response.json();

        if (!data.contents) throw new Error('AI News RSS fetch failed');

        const parser = new DOMParser();
        const xmlDoc = parser.parseFromString(data.contents, 'text/xml');
        const items = xmlDoc.getElementsByTagName('item');

        const articles = [];
        for (let i = 0; i < Math.min(items.length, 1); i++) {
            const item = items[i];
            const title = item.getElementsByTagName('title')[0]?.textContent || '';
            const description = item.getElementsByTagName('description')[0]?.textContent || '';
            const link = item.getElementsByTagName('link')[0]?.textContent || '';

            articles.push({
                id: `ainews-${i}-${Date.now()}`,
                category: 'industry',
                title: title.trim(),
                description: this.cleanDescription(description),
                url: link.trim(),
                source: 'AI News',
                type: 'Industry News'
            });
        }

        return articles;
    }

    async fetchRedditAPI() {
        const response = await fetch('https://www.reddit.com/r/artificial/hot.json?limit=5');
        const data = await response.json();

        return data.data.children.slice(0, 1).map(post => ({
            id: `reddit-${post.data.id}`,
            category: 'industry',
            title: post.data.title,
            description: post.data.selftext ? post.data.selftext.substring(0, 150) + '...' : 'AI industry discussion from Reddit',
            url: post.data.url.startsWith('/r/') ? `https://reddit.com${post.data.url}` : post.data.url,
            source: 'Reddit',
            type: 'Industry News'
        }));
    }

    async fetchHackerNewsAPI() {
        try {
            const topStoriesResponse = await fetch('https://hacker-news.firebaseio.com/v0/topstories.json');
            const topStories = await topStoriesResponse.json();

            const stories = await Promise.all(
                topStories.slice(0, 15).map(async (id) => {
                    const storyResponse = await fetch(`https://hacker-news.firebaseio.com/v0/item/${id}.json`);
                    return storyResponse.json();
                })
            );

            const aiStories = stories.filter(story => 
                story.title && (
                    story.title.toLowerCase().includes('ai') ||
                    story.title.toLowerCase().includes('artificial intelligence') ||
                    story.title.toLowerCase().includes('machine learning') ||
                    story.title.toLowerCase().includes('openai') ||
                    story.title.toLowerCase().includes('chatgpt') ||
                    story.title.toLowerCase().includes('llm') ||
                    story.title.toLowerCase().includes('gpt')
                )
            );

            return aiStories.slice(0, 1).map(story => ({
                id: `hn-${story.id}`,
                category: 'funding',
                title: story.title,
                description: 'Community discussion and analysis from Hacker News',
                url: story.url || `https://news.ycombinator.com/item?id=${story.id}`,
                source: 'Hacker News',
                type: 'Community Discussion'
            }));
        } catch (error) {
            console.error('Error fetching Hacker News:', error);
            return [];
        }
    }
}

function vote(itemId, type) {
    const votes = JSON.parse(localStorage.getItem('votes') || '{}');

    if (!votes[itemId]) {
        votes[itemId] = { up: 0, down: 0 };
    }

    const voteKey = `voted-${itemId}`;
    if (localStorage.getItem(voteKey)) {
        alert('You have already voted on this item!');
        return;
    }

    votes[itemId][type]++;
    localStorage.setItem('votes', JSON.stringify(votes));
    localStorage.setItem(voteKey, 'true');

    document.getElementById(`${type}-${itemId}`).textContent = votes[itemId][type];

    event.target.classList.add('voted');
    event.target.disabled = true;
}

document.addEventListener('DOMContentLoaded', () => {
    new AINewsFetcher();
});
