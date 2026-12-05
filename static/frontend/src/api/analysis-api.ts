import type { AnalysisStatusDto, RunAnalysisResponse } from '@contracts/analysis/analysis';
import { invoke } from '@forge/bridge';

/** Typed wrappers over the analysis resolvers. Only Bridge admins may call them; the backend enforces it. */
export function getAnalysisStatus(): Promise<AnalysisStatusDto> {
  return invoke<AnalysisStatusDto>('getAnalysisStatus') as Promise<AnalysisStatusDto>;
}

export function runAnalysisNow(): Promise<RunAnalysisResponse> {
  return invoke<RunAnalysisResponse>('runAnalysisNow') as Promise<RunAnalysisResponse>;
}
