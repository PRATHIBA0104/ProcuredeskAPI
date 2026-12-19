// Pure function (no database): which renewal and expiry alerts should exist right now?
const { effectiveStatus, daysUntil, noticeDeadline } = require('./contractStatus');

const ALERT_WINDOW_DAYS = 30;
const CRITICAL_DAYS = 7;

const dateKey = (d) => new Date(d).toISOString().slice(0, 10);

// Returns [{ type, severity, title, message, link, dedupeKey }].
// The dedupeKey contains the deadline/end date, so if a contract is extended (dates change)
// a fresh alert is created for the new date, while an unchanged one is never repeated.
function buildContractAlerts(contracts, now = new Date()) {
  const alerts = [];
  for (const c of contracts) {
    const status = effectiveStatus(c, now);
    if (status !== 'active' && status !== 'expiring') continue;

    const link = `/contracts/${c._id}`;
    const toDeadline = daysUntil(noticeDeadline(c), now);
    const toEnd = daysUntil(c.endDate, now);

    if (toDeadline >= 0 && toDeadline <= ALERT_WINDOW_DAYS) {
      alerts.push({
        type: 'notice_deadline',
        severity: toDeadline <= CRITICAL_DAYS ? 'critical' : 'warning',
        title: `Notice deadline in ${toDeadline} day${toDeadline === 1 ? '' : 's'}: ${c.title}`,
        message: c.autoRenew
          ? 'This contract renews automatically. Decide whether to renew, renegotiate or cancel before the deadline.'
          : 'Decide whether to renew or renegotiate before the notice deadline passes.',
        link,
        dedupeKey: `notice:${c._id}:${dateKey(noticeDeadline(c))}`,
      });
    } else if (toDeadline < 0 && c.autoRenew && toEnd >= 0) {
      alerts.push({
        type: 'notice_deadline',
        severity: 'critical',
        title: `Notice deadline passed: ${c.title}`,
        message: 'The notice period has started and this contract will renew automatically unless the vendor agrees otherwise.',
        link,
        dedupeKey: `notice-missed:${c._id}:${dateKey(noticeDeadline(c))}`,
      });
    }

    if (toEnd >= 0 && toEnd <= ALERT_WINDOW_DAYS) {
      alerts.push({
        type: 'expiry',
        severity: toEnd <= CRITICAL_DAYS ? 'critical' : 'warning',
        title: `Contract ends in ${toEnd} day${toEnd === 1 ? '' : 's'}: ${c.title}`,
        message: 'Plan the renewal or the replacement vendor now.',
        link,
        dedupeKey: `expiry:${c._id}:${dateKey(c.endDate)}`,
      });
    }
  }
  return alerts;
}

module.exports = { buildContractAlerts, ALERT_WINDOW_DAYS, CRITICAL_DAYS };
