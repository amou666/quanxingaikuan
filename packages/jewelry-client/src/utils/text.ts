/** 标准化品类名称，验证并返回合法品类或默认值 */
export function normalizeCategory(category?: string) {
  const valid = ['top', 'bottom', 'dress', 'set', 'outerwear', 'jumpsuit', 'underwear', 'accessory'];
  return category && valid.includes(category) ? category : 'top';
}

/** 清理 AI 建议文本中的多余引号和序号前缀 */
export function cleanSuggestionText(text: string) {
  return text
    .replace(/^["""'\s]+|["""'\s]+$/g, '')
    .replace(/^\d+[.、)\s-]+/, '')
    .trim();
}

/** 截断建议文本为最大12字符的展示标签 */
export function suggestionLabel(text: string) {
  const cleaned = cleanSuggestionText(text);
  return cleaned.length > 12 ? `${cleaned.slice(0, 12)}...` : cleaned;
}
