// News sources (RSS/Atom). Add or remove freely; `npm run fetch-news` reports which ones answered.
export const FEEDS = [
  { name: 'Al Jazeera', url: 'https://www.aljazeera.com/xml/rss/all.xml' },
  { name: 'NPR', url: 'https://feeds.npr.org/1004/rss.xml' },
  { name: 'BBC News', url: 'https://feeds.bbci.co.uk/news/world/rss.xml' },
  { name: 'BBC News', url: 'https://feeds.bbci.co.uk/news/technology/rss.xml' },
  { name: 'The Guardian', url: 'https://www.theguardian.com/world/rss' },
  { name: 'The Guardian', url: 'https://www.theguardian.com/technology/artificialintelligenceai/rss' },
  { name: 'The New York Times', url: 'https://rss.nytimes.com/services/xml/rss/nyt/World.xml' },
  { name: 'The New York Times', url: 'https://rss.nytimes.com/services/xml/rss/nyt/Technology.xml' },
  { name: 'The Verge', url: 'https://www.theverge.com/rss/ai-artificial-intelligence/index.xml' },
];

// A headline is kept only if it matches one of these.
export const TOPICS = {
  war: /\b(wars?|warfare|military|army|armies|troops|soldiers?|missiles?|drones?|air ?strikes?|strikes?|bomb(s|ing|ings|ed)?|shelling|attacks?|ceasefire|truce|invasion|invades?|frontline|weapons?|nuclear|navy|militants?|rebels?|hostages?|casualties|genocide|siege|artillery|tanks?|gunmen|cyber ?attacks?|nato|pentagon|defen[cs]e|ukraine|gaza)\b/i,
  ai: /\b(AI|A\.I\.)\b|\b(artificial intelligence|chatbots?|chatgpt|openai|anthropic|deepfakes?|algorithms?|machine learning|robots?|robotics|autonomous|llms?|data cent(er|re)s?|nvidia|superintelligence)\b/i,
};

export const MAX_HEADLINES = 200;
export const MAX_AGE_DAYS = 10;
