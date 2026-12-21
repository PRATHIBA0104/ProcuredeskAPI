const { createSchemas, updateSchemas } = require('../../src/validators/cms.validators');

// Regression: an empty "last day to apply" must stay empty, not become 1 January 1970
// (which made new jobs look closed and hid them from the Careers page).
describe('job closing date', () => {
  const base = { title: 'Test engineer' };
  it('keeps null as null', () => {
    expect(createSchemas.jobs.parse({ ...base, closingDate: null }).closingDate).toBeNull();
    expect(updateSchemas.jobs.parse({ closingDate: null }).closingDate).toBeNull();
  });
  it('keeps an empty string empty', () => {
    expect(createSchemas.jobs.parse({ ...base, closingDate: '' }).closingDate).toBe('');
  });
  it('still reads a real date', () => {
    const d = createSchemas.jobs.parse({ ...base, closingDate: '2027-01-05' }).closingDate;
    expect(d.toISOString().slice(0, 10)).toBe('2027-01-05');
  });
  it('rejects nonsense', () => {
    expect(() => createSchemas.jobs.parse({ ...base, closingDate: 'not a date' })).toThrow();
  });
});
