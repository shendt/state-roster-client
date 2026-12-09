// changeUtils.ts
import type { Changed, Changes, ComparedCandidate, ComparedMeasure, FieldChange } from '../react-query/apiTypes';

// The field names the API compares, as a column would be headed.
const FIELD_LABELS: Record<string, string> = {
  name: 'Name',
  office: 'Office',
  district: 'District',
  county: 'County',
  party: 'Party',
  status: 'Filing Status',
  filingDate: 'Filing Date',
  email: 'Email',
  phone: 'Phone',
  website: 'Website',
  occupation: 'Occupation',
  mailingAddress: 'Mailing Address',
  mailingCity: 'Mailing City',
  mailingZip: 'Mailing ZIP',
  ocdDivisionId: 'OCD Division',
  title: 'Title',
  summary: 'Summary',
  fullTextUrl: 'Full Text URL',
};

export const fieldLabel = (field: string) => FIELD_LABELS[field] ?? field;

/** A changed value as one line, with blank shown as "blank". */
export const fieldChangeText = (f: FieldChange) => `${fieldLabel(f.field)}: ${f.before ?? 'blank'} → ${f.after ?? 'blank'}`;

const WITHDRAWN = /withdr/i;

/** True when a candidate's filing status became a withdrawal ("Withdrawn - 02/19/2026"). Sources word it differently. */
export function isWithdrawal (row: Changed<ComparedCandidate>): boolean {
  const status = row.fields.find((f) => f.field === 'status');
  return !!status && WITHDRAWN.test(status.after ?? '') && !WITHDRAWN.test(status.before ?? '');
}

const counted = (n: number, one: string, many: string) => `${n.toLocaleString()} ${n === 1 ? one : many}`;

function partsOf<T> (changes: Changes<T> | null, one: string, many: string): string[] {
  if (!changes) return [];
  return [
    changes.added.length && `${counted(changes.added.length, one, many)} added`,
    changes.removed.length && `${counted(changes.removed.length, one, many)} removed`,
    changes.changed.length && `${counted(changes.changed.length, one, many)} changed`,
  ].filter((part): part is string => !!part);
}

/** One line for an election's changes, e.g. "3 candidates added, 2 candidates changed (1 withdrawn)". */
export function changeSummary (candidates: Changes<ComparedCandidate> | null, measures: Changes<ComparedMeasure> | null): string {
  const parts = partsOf(candidates, 'candidate', 'candidates');
  const withdrawn = candidates?.changed.filter(isWithdrawal).length ?? 0;
  if (withdrawn) {
    const i = parts.findIndex((p) => p.endsWith(' changed'));
    parts[i] = `${parts[i]} (${withdrawn.toLocaleString()} withdrawn)`;
  }
  parts.push(...partsOf(measures, 'measure', 'measures'));
  return parts.length ? parts.join(', ') : 'No changes';
}
