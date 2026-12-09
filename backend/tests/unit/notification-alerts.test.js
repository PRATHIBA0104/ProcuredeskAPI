const { buildContractAlerts } = require('../../src/services/notification.alerts');

const now = new Date('2026-12-01T00:00:00Z');
const DAY = 86400000;
const inDays = (n) => new Date(now.getTime() + n * DAY);
const contract = (o) => ({ _id: 'c1', title: 'CRM', status: 'active', noticePeriodDays: 30, autoRenew: false, endDate: inDays(200), ...o });

describe('buildContractAlerts', () => {
  test('a contract far from its deadline raises nothing', () => {
    expect(buildContractAlerts([contract({})], now)).toEqual([]);
  });

  test('notice deadline inside 30 days warns, and inside 7 days is critical', () => {
    const warn = buildContractAlerts([contract({ endDate: inDays(50) })], now); // deadline in 20 days
    expect(warn).toHaveLength(1);
    expect(warn[0]).toMatchObject({ type: 'notice_deadline', severity: 'warning' });
    expect(warn[0].title).toContain('20 days');

    const crit = buildContractAlerts([contract({ endDate: inDays(35) })], now); // deadline in 5 days
    expect(crit[0].severity).toBe('critical');
  });

  test('a contract ending inside 30 days raises an expiry alert as well', () => {
    const alerts = buildContractAlerts([contract({ endDate: inDays(10), noticePeriodDays: 0 })], now);
    expect(alerts.map((a) => a.type).sort()).toEqual(['expiry', 'notice_deadline']);
  });

  test('a passed deadline matters only for auto-renewing contracts that have not ended', () => {
    const missed = buildContractAlerts([contract({ endDate: inDays(20), autoRenew: true })], now); // deadline was 10 days ago
    expect(missed.find((a) => a.dedupeKey.startsWith('notice-missed'))).toBeTruthy();
    const manual = buildContractAlerts([contract({ endDate: inDays(100), noticePeriodDays: 200, autoRenew: false })], now);
    expect(manual.find((a) => a.dedupeKey.startsWith('notice-missed'))).toBeUndefined();
  });

  test('drafts, terminated and already-expired contracts raise nothing', () => {
    const list = [
      contract({ status: 'draft', endDate: inDays(10) }),
      contract({ status: 'terminated', endDate: inDays(10) }),
      contract({ endDate: inDays(-5) }),
    ];
    expect(buildContractAlerts(list, now)).toEqual([]);
  });

  test('the same contract and dates always give the same key; new dates give a new key', () => {
    const a = buildContractAlerts([contract({ endDate: inDays(50) })], now)[0].dedupeKey;
    const b = buildContractAlerts([contract({ endDate: inDays(50) })], new Date(now.getTime() + 1000))[0].dedupeKey;
    const c = buildContractAlerts([contract({ endDate: inDays(60) })], now)[0].dedupeKey;
    expect(a).toBe(b);
    expect(a).not.toBe(c);
  });
});
