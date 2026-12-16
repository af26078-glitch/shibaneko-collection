/** 「今日の芝猫」：日付ごとに決まった1件を選ぶ（同じ日は誰が見ても同じ、日付が変わると変わる） */
export function pickForDate<T>(items: readonly T[], date: Date = new Date()): T | null {
  if (items.length === 0) return null;
  const key = date.getFullYear() * 10000 + (date.getMonth() + 1) * 100 + date.getDate();
  // 単純な剰余だと毎日順番どおりになるので、軽く混ぜる
  const mixed = Math.imul(key ^ 0x9e3779b9, 2654435761) >>> 0;
  return items[mixed % items.length];
}
