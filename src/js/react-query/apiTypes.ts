// apiTypes.ts
// The shapes of what the API (src/StateBallot.Api in state-roster-pipeline) returns.

export type Status = 'queued' | 'running' | 'succeeded' | 'failed';
export type RunKind = 'capture' | 'normalize' | 'both';

export interface Capture {
  captureId: number; stateCode: string; year: number; status: Status; source: string; requestedBy: string;
  startedAt: string; finishedAt: string | null; wayback: string | null; rawDir: string | null;
  fetchCount: number; rawBytes: number; version: string | null; gitSha: string | null; logText: string | null; errorText: string | null;
  filesPresent: boolean;
}

export interface Fetch {
  seq: number; role: string | null; keys: Record<string, unknown> | null; method: string; url: string;
  status: number | null; contentType: string | null; bytes: number | null; durationMs: number; error: string | null;
  hasPayload: boolean;
}

export interface Source { group: string; url: string; format: string; hashed: boolean }
export interface NextRun { after: string | null; reason: string | null }

export interface Pass {
  passId: number; captureId: number | null; stateCode: string; year: number; status: Status; source: string;
  requestedBy: string; requestedAt: string; finishedAt: string | null; electionFilter: string | null; version: string | null; gitSha: string | null;
  runCount: number; candidateCount: number; measureCount: number; countyBallotCount: number;
  countyDirectoryCount: number; proposedMeasureCount: number; unassignedRowCount: number;
  gaps: string[]; nextRun: NextRun | null; sources: Source[];
  summary: string | null; logText: string | null; errorText: string | null; electionIds: number[];
}

export interface Run {
  runId: number; passId: number; stateCode: string; electionDate: string; electionType: string; electionName: string;
  sourceElectionId: string; isPending: boolean; candidateCount: number; measureCount: number; countyBallotCount: number;
  createdAt: string; runCount: number; electionId: number | null; mappingGroupId: number | null; mappingVersionId: number | null;
}

// Elections a collector discovered in a retrieve (ElectionApi.cs). mappingGroupId null means the collector's
// own code builds the candidates. seriesKey links the same election across years.
export interface Election {
  electionId: number; stateCode: string; electionDate: string; sourceElectionId: string; electionType: string;
  electionName: string; seriesKey: string; mappingGroupId: number | null; mappingGroupSource: 'inherited' | 'assigned' | null;
  firstCaptureId: number | null; lastCaptureId: number | null; createdAt: string; updatedAt: string;
}

/** Every election a retrieve shows, and how many of them were new. */
export interface DiscoveredElections { elections: Election[]; added: number }

export interface Candidate {
  office: string; district: string | null; county: string | null; name: string; party: string | null;
  status: string | null; ocdDivisionId: string | null; sourceOfficeType: string | null;
}

export interface Measure { measureId: string; title: string | null; jurisdiction: string; county: string | null }
export interface CountyBallot { county: string; candidateCount: number; measureCount: number }
export interface Page<T> { total: number; rows: T[] }

export interface StateSummary {
  code: string; name: string; implemented: boolean; lastCapture: Capture | null; lastPass: Pass | null;
  gapCount: number | null; nextRun: NextRun | null; sources: Source[]; elections: Run[];
}

export interface StateDetail {
  code: string; name: string; implemented: boolean; gaps: string[]; nextRun: NextRun | null; sources: Source[];
  captures: Capture[]; passes: Pass[]; runs: Run[];
}
export interface CaptureDetail { capture: Capture; fetches: Fetch[]; passes: Pass[]; runs: Run[] }
export interface RunDetail { run: Run; pass: Pass }
// What changed in an election between two of its runs (RunChanges in the pipeline). Rows are matched by the
// source's own id when it has one, otherwise by what identifies them in the source.
export interface ComparedCandidate {
  office: string; district: string | null; county: string | null; name: string; party: string | null; status: string | null;
  sourceCandidateId: string | null; filingDate: string | null; email: string | null; phone: string | null; website: string | null;
  occupation: string | null; mailingAddressLine: string | null; mailingCity: string | null; mailingZip: string | null; ocdDivisionId: string | null;
}
export interface ComparedMeasure {
  measureId: string; title: string | null; summary: string | null; fullTextUrl: string | null;
  jurisdiction: string; county: string | null; ocdDivisionId: string | null;
}
export interface FieldChange { field: string; before: string | null; after: string | null }
export interface Changed<T> { before: T; after: T; fields: FieldChange[] }
export interface Changes<T> { added: T[]; removed: T[]; changed: Changed<T>[]; unchanged: number }

/** Against is the run compared with, null for an election's first run. Earlier lists every run that could be. */
export interface RunChangesData {
  run: Run; against: Run | null; earlier: Run[];
  candidates: Changes<ComparedCandidate> | null; measures: Changes<ComparedMeasure> | null;
}
export interface ActivityData { captures: Capture[]; passes: Pass[]; runs: Run[] }

export interface Job {
  jobId: number; stateCode: string; year: number; kind: RunKind; normalizeCaptureId: number | null;
  electionFilter: string | null; electionIds: number[]; status: Status; requestedBy: string; requestedAt: string;
  startedAt: string | null; finishedAt: string | null; captureId: number | null; passId: number | null;
  errorText: string | null;
}

export interface JobsData { jobs: Job[]; runs: Run[] }

export interface StartJob {
  stateCode: string; year: number; kind: RunKind; normalizeCaptureId: number | null;
  electionFilter: string | null; electionIds?: number[];
}

// URLs a person keeps for a region: a state, or counties and a city in it. They are for human reference;
// the collectors read their own links (SourceLinks), not these.
export type UrlType = 'official_landing' | 'ballotpedia' | 'candidate_data' | 'measure_data';

export interface RegionUrl {
  urlId: number; stateCode: string; counties: string[]; city: string | null; url: string; urlType: UrlType;
  updatedAt: string; updatedBy: string; lastUsedAt: string | null;
}

/** One saved state of a URL, newest first in a history. A deleted URL's last version has action 'deleted'. */
export interface UrlVersion {
  versionId: number; urlId: number; action: 'added' | 'edited' | 'reverted' | 'deleted';
  stateCode: string; counties: string[]; city: string | null; url: string; urlType: UrlType | null;
  editedAt: string; editedBy: string; lastUsedAt: string | null;
}

/** A state's URLs, and the county names its counties picker offers. */
export interface StateUrls { urls: RegionUrl[]; counties: string[] }

export interface SaveUrl {
  stateCode: string; counties: string[]; city: string | null; url: string; urlType: UrlType;
}

export interface TransformParam { name: string; required: boolean; default: string | null }
export interface TransformKind { name: string; summary: string; params: TransformParam[] }
export interface TransformStep { kind: string; params: Record<string, string> }
export interface Ruleset {
  rulesetId: number; name: string; description: string | null; isActive: boolean; steps: TransformStep[];
  createdAt: string; updatedAt: string;
}
export interface RulesetSummary { rulesetId: number; name: string; isActive: boolean }
export interface SaveRuleset { name: string; description: string | null; steps: TransformStep[] }
export interface TryRuleset { steps: TransformStep[]; samples: string[] }
export interface SampleResult { value: string | null; error: string | null }

export interface Me { userName: string }

// Column mapping (MappingApi.cs). A retrieve's tables are its saved files as the source has them.
export interface SourceTableFetch { seq: number; url: string; keys: Record<string, string> }

export interface SourceTable {
  name: string; role: string; part: string | null; format: string; fetches: SourceTableFetch[];
  columns: string[]; rowCount: number; offset: number; rows: (string | null)[][];
}

export interface CaptureTables { captureId: number; stateCode: string; tables: SourceTable[] }

export interface TargetField { name: string; required: boolean }

export interface MappingInput {
  kind: 'column' | 'manual'; sourceTable: string | null; sourceColumn: string | null; manualValue: string | null;
  rulesetIds: number[];
}

/** rulesetIds run in order: each input's on that input, then the target's on all inputs. Values left over are joined with no separator. */
export interface TargetColumnMapping { targetColumn: string; inputs: MappingInput[]; rulesetIds: number[] }
export interface IgnoredColumn { sourceTable: string | null; sourceColumn: string }

/** Keeps a row only when its cell in sourceColumn passes the test. Tables without the column are not filtered. */
export interface RowFilter { sourceTable: string | null; sourceColumn: string; operator: string; value: string | null }
export interface RowFilterOperator { name: string; summary: string; needsValue: boolean }

export interface MappingGroup {
  mappingGroupId: number; name: string; stateCode: string; year: number | null; electionType: string | null;
  party: string | null; description: string | null; createdAt: string; updatedAt: string; latestVersion: number | null;
}

export interface MappingVersion {
  mappingVersionId: number; mappingGroupId: number; version: number; captureId: number | null;
  savedBy: string; note: string | null; createdAt: string;
}

export interface MappingSnapshot { version: MappingVersion | null; columns: TargetColumnMapping[]; ignored: IgnoredColumn[]; filters: RowFilter[] }

export interface NewMappingGroup { name: string; stateCode: string; year: number | null; electionType: string | null; party: string | null; description: string | null }

export interface SaveMappingVersion {
  captureId: number | null; savedBy: string; note: string | null; columns: TargetColumnMapping[]; ignored: IgnoredColumn[]; filters: RowFilter[];
}

export interface PreviewCell { targetColumn: string; value: string | null; error: string | null }
/** kept[i] is false when the row filters drop rows[i]; keptCount counts the rows they keep in the whole table. */
export interface PreviewData { table: string; rowCount: number; keptCount: number; offset: number; rows: PreviewCell[][]; kept: boolean[] }
