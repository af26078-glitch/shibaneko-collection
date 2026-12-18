import { describe, expect, it } from 'vitest';
import { DEFAULT_PUSH_SETTINGS, NOTIFICATION_TYPES, loadPushSettings, notificationPath, notificationText } from './push';

const actor = { id: 'u1', username: 'sample_lens', avatarUrl: null };
const post = { id: 'p1', imageUrl: '', imageWidth: 1, imageHeight: 1, isSample: true };

describe('push（プッシュ通知の文面と行き先）', () => {
  it('コメントは「〜さんがコメントしました」で、本文にコメントを引用する', () => {
    const t = notificationText({ type: 'comment', actor, text: 'かわいい！' });
    expect(t.title).toBe('sample_lensさんがコメントしました');
    expect(t.body).toBe('「かわいい！」');
  });
  it('長いコメントは途中で切る', () => {
    const t = notificationText({ type: 'comment', actor, text: 'あ'.repeat(100) });
    expect(t.body.length).toBeLessThan(50);
    expect(t.body.endsWith('…」')).toBe(true);
  });
  it('コンテストは「〜が始まりました」、いいね・称号もそれぞれの文面になる', () => {
    expect(notificationText({ type: 'contest', actor: null, text: '今週の芝猫ベストショット' }).title).toBe('「今週の芝猫ベストショット」が始まりました');
    expect(notificationText({ type: 'like', actor, text: '' }).title).toBe('sample_lensさんがいいねしました');
    expect(notificationText({ type: 'badge', actor: null, text: 'はじめての投稿' }).title).toBe('称号「はじめての投稿」を獲得しました');
  });
  it('押したときに開く画面', () => {
    expect(notificationPath({ type: 'comment', post })).toBe('/posts/p1');
    expect(notificationPath({ type: 'contest', post: null })).toBe('/contests');
    expect(notificationPath({ type: 'badge', post: null })).toBe('/me');
  });
  it('設定が保存されていないときは、すべてオン', () => {
    expect(loadPushSettings()).toEqual(DEFAULT_PUSH_SETTINGS);
    expect(NOTIFICATION_TYPES.every(({ type }) => DEFAULT_PUSH_SETTINGS[type])).toBe(true);
  });
});
