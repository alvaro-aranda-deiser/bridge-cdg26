/**
 * Outbound port: makes the automatic analysis forget one person, so their texts are read again from the start.
 * Customers are not analysed, so their service is built without one.
 */
export interface AnalysisResetPort {
  forgetSubject(subjectId: string): Promise<void>;
}
