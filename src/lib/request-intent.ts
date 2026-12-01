/** A clear new-product request starts from a clean source tree while history stays available. */
export function startsNewApplication(request: string): boolean {
  const text = request.trim();
  const chineseStart = /^(?:请|帮我|给我|我想要|我想|我需要)?\s*(?:重新)?(?:生成|创建|制作|开发|做)(?:一个|一款|个)?/;
  const chineseProduct = /(?:游戏|应用|网站|工具|博客|看板)(?:[，,。；;\s]|$)/;
  const englishStart = /^(?:please\s+)?(?:create|build|make|generate)\b/i;
  const englishProduct = /\b(?:game|app|application|website|site|tool|blog|dashboard)\b/i;

  return (chineseStart.test(text) && chineseProduct.test(text.slice(0, 100)))
    || (englishStart.test(text) && englishProduct.test(text.slice(0, 100)));
}
