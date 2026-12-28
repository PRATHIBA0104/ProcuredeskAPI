// Regression: the site analytics code once overwrote the spend/savings/report service by sharing its file name.
// Each controller must find the functions it calls.
describe('service files keep their own exports', () => {
  it('spend, savings and report service', () => {
    const s = require('../../src/services/analytics.service');
    expect(['getSpend', 'getOptimization', 'getReport'].every((f) => typeof s[f] === 'function')).toBe(true);
  });
  it('website analytics service', () => {
    const s = require('../../src/services/siteAnalytics.service');
    expect(['track', 'createFeedback', 'logError', 'listFeedback', 'report'].every((f) => typeof s[f] === 'function')).toBe(true);
  });
  it('every function a controller calls exists', () => {
    const fs = require('fs');
    const path = require('path');
    const root = path.join(__dirname, '../../src');
    for (const file of fs.readdirSync(path.join(root, 'controllers'))) {
      const src = fs.readFileSync(path.join(root, 'controllers', file), 'utf8');
      for (const [, name, svcFile] of src.matchAll(/const (\w+) = require\('\.\.\/services\/([\w.]+)'\)/g)) {
        const svc = require(path.join(root, 'services', svcFile));
        for (const [, fn] of src.matchAll(new RegExp(`\\b${name}\\.(\\w+)\\(`, 'g'))) {
          expect({ file, fn, exists: typeof svc[fn] }).toEqual({ file, fn, exists: 'function' });
        }
      }
    }
  });
});
