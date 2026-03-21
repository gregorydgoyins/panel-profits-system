export interface PPCondition {
  condition_type: 'authoritative' | 'raw';
  numerical_grade: number | null;
  grade_authority: 'CGC' | 'CBCS' | null;
  restoration_flag: boolean;
}
