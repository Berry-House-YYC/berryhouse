const fs = require('fs');
const path = require('path');

const SVG_ROOT = path.join(__dirname, '..', '..', 'node_modules', '@fortawesome', 'fontawesome-free', 'svgs');
const ATTRIBUTION = 'Font Awesome Free 7.3.1 by @fontawesome - https://fontawesome.com License - https://fontawesome.com/license/free (Icons: CC BY 4.0, Fonts: SIL OFL 1.1, Code: MIT License)';

const iconFiles = {
  github: ['brands', 'github'],
  mastodon: ['brands', 'mastodon'],
  linkedin: ['brands', 'linkedin'],
  x: ['brands', 'x-twitter'],
  rss: ['solid', 'rss'],
  mail: ['solid', 'envelope'],
  link: ['solid', 'link'],
  copy: ['regular', 'copy'],
  share: ['solid', 'share-nodes'],
  circle: ['solid', 'circle'],
  globe: ['solid', 'globe'],
  briefcase: ['solid', 'briefcase'],
  dev: ['brands', 'dev'],
  'stack-overflow': ['brands', 'stack-overflow'],
  codepen: ['brands', 'codepen'],
  cloud: ['solid', 'cloud'],
  keybase: ['brands', 'keybase'],
  medium: ['brands', 'medium'],
  wordpress: ['brands', 'wordpress'],
  'pen-nib': ['solid', 'pen-nib'],
  pencil: ['solid', 'pencil'],
  goodreads: ['brands', 'goodreads'],
  'book-open': ['solid', 'book-open'],
  film: ['solid', 'film'],
  bandcamp: ['brands', 'bandcamp'],
  chess: ['solid', 'chess'],
  clock: ['regular', 'clock'],
  language: ['solid', 'language'],
  'graduation-cap': ['solid', 'graduation-cap'],
  'chart-line': ['solid', 'chart-line'],
  trello: ['brands', 'trello'],
  coins: ['solid', 'coins'],
  'mug-saucer': ['solid', 'mug-saucer'],
  patreon: ['brands', 'patreon'],
  star: ['solid', 'star'],
  bug: ['solid', 'bug'],
  'code-pull-request': ['solid', 'code-pull-request'],
  'file-pen': ['solid', 'file-pen'],
  comment: ['solid', 'comment'],
  bullseye: ['solid', 'bullseye'],
  'envelope-open-text': ['solid', 'envelope-open-text'],
  users: ['solid', 'users'],
  'hands-praying': ['solid', 'hands-praying']
};

function readIcon(group, name) {
  const filePath = path.join(SVG_ROOT, group, `${name}.svg`);
  const svg = fs.readFileSync(filePath, 'utf8');
  const match = svg.match(/<svg[^>]*viewBox="([^"]+)"[^>]*>([\s\S]*?)<\/svg>/);
  if (!match) throw new Error(`Unable to parse Font Awesome SVG: ${filePath}`);
  return {
    viewBox: match[1],
    body: match[2].trim()
  };
}

const icons = Object.fromEntries(
  Object.entries(iconFiles).map(([name, [group, file]]) => [name, readIcon(group, file)])
);
icons.twitter = icons.x;
icons.envelope = icons.mail;

module.exports = {
  attribution: ATTRIBUTION,
  icons
};
