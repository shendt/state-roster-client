import { describe, expect, it } from 'vitest';
import type { Changed, Changes, ComparedCandidate, ComparedMeasure } from '../../src/js/react-query/apiTypes';
import { changeSummary, fieldChangeText, isWithdrawal } from '../../src/js/utils/changeUtils';

const candidate = (name: string, status: string | null = null): ComparedCandidate => ({
  office: 'Governor',
  district: null,
  county: null,
  name,
  party: null,
  status,
  sourceCandidateId: null,
  filingDate: null,
  email: null,
  phone: null,
  website: null,
  occupation: null,
  mailingAddressLine: null,
  mailingCity: null,
  mailingZip: null,
  ocdDivisionId: null,
});

const statusChange = (before: string | null, after: string | null): Changed<ComparedCandidate> => ({
  before: candidate('Bob Baker', before),
  after: candidate('Bob Baker', after),
  fields: [{ field: 'status', before, after }],
});

const none = <T, >(): Changes<T> => ({ added: [], removed: [], changed: [], unchanged: 0 });

describe('isWithdrawal', () => {
  it('is true when the filing status becomes a withdrawal', () => {
    expect(isWithdrawal(statusChange('Active', 'Withdrawn - 02/19/2026'))).toBe(true);
    expect(isWithdrawal(statusChange(null, 'WITHDREW'))).toBe(true);
  });

  it('is false for other changes, and for a withdrawal that only changed its wording', () => {
    expect(isWithdrawal(statusChange('Active', 'Qualified'))).toBe(false);
    expect(isWithdrawal(statusChange('Withdrawn', 'Withdrawn - 02/19/2026'))).toBe(false);
    const partyOnly = statusChange(null, null);
    partyOnly.fields = [{ field: 'party', before: 'R', after: 'D' }];
    expect(isWithdrawal(partyOnly)).toBe(false);
  });
});

describe('changeSummary', () => {
  it('counts each kind of change, and the withdrawals among the changes', () => {
    const candidates: Changes<ComparedCandidate> = {
      added: [candidate('Ann Able'), candidate('Cy Cole'), candidate('Dee Diaz')],
      removed: [],
      changed: [statusChange('Active', 'Withdrawn'), statusChange('Active', 'Qualified')],
      unchanged: 10,
    };
    const prop1: ComparedMeasure = { measureId: 'Prop 1', title: null, summary: null, fullTextUrl: null, jurisdiction: 'State', county: null, ocdDivisionId: null };
    const measures = none<ComparedMeasure>();
    measures.removed.push(prop1);

    expect(changeSummary(candidates, measures)).toBe('3 candidates added, 2 candidates changed (1 withdrawn), 1 measure removed');
  });

  it('says so when nothing changed', () => {
    expect(changeSummary(none(), none())).toBe('No changes');
    expect(changeSummary(null, null)).toBe('No changes');
  });
});

describe('fieldChangeText', () => {
  it('names the field and shows a missing value as blank', () => {
    expect(fieldChangeText({ field: 'email', before: null, after: 'a@b.org' })).toBe('Email: blank → a@b.org');
  });
});
