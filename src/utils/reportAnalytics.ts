import {
  ProductRisk,
  RatingLevel,
  RequirementTraceRow,
  TestCaseSpec,
  TestTechnique,
} from '../types/report';

const RATING_WEIGHT: Record<RatingLevel, number> = {
  Low: 1,
  Medium: 2,
  High: 3,
};

export type RiskSeverity = 'Critical' | 'High' | 'Medium' | 'Low';

export interface RiskEvaluation extends ProductRisk {
  score: number;
  severity: RiskSeverity;
}

export interface RtmCoverageSummary {
  totalRequirements: number;
  coveredRequirements: number;
  uncoveredRequirements: RequirementTraceRow[];
  coveragePercent: number;
}

export interface TestCaseFilterOptions {
  feature: string;
  technique: TestTechnique | 'All';
  priority: RatingLevel | 'All';
  search: string;
}

export function computeRiskScore(likelihood: RatingLevel, impact: RatingLevel): number {
  return RATING_WEIGHT[likelihood] * RATING_WEIGHT[impact];
}

export function classifyRiskSeverity(score: number): RiskSeverity {
  if (score >= 6 && score === 9) return 'Critical';
  if (score >= 6) return 'Critical';
  if (score >= 4) return 'High';
  if (score >= 2) return 'Medium';
  return 'Low';
}

export function evaluateRisks(risks: ProductRisk[]): RiskEvaluation[] {
  return risks
    .map((risk) => {
      const score = computeRiskScore(risk.likelihood, risk.impact);
      return {
        ...risk,
        score,
        severity: classifyRiskSeverity(score),
      };
    })
    .sort((a, b) => b.score - a.score || a.id.localeCompare(b.id));
}

export function filterRisksBySeverity(
  risks: RiskEvaluation[],
  severity: RiskSeverity | 'All'
): RiskEvaluation[] {
  if (severity === 'All') return risks;
  return risks.filter((r) => r.severity === severity);
}

export function filterTestCases(
  cases: TestCaseSpec[],
  options: TestCaseFilterOptions
): TestCaseSpec[] {
  const query = options.search.trim().toLowerCase();
  return cases.filter((tc) => {
    if (options.feature !== 'All' && tc.feature !== options.feature) return false;
    if (options.technique !== 'All' && tc.technique !== options.technique) return false;
    if (options.priority !== 'All' && tc.priority !== options.priority) return false;
    if (!query) return true;
    return (
      tc.id.toLowerCase().includes(query) ||
      tc.feature.toLowerCase().includes(query) ||
      tc.input.toLowerCase().includes(query) ||
      tc.expectedResult.toLowerCase().includes(query)
    );
  });
}

export function summarizeRtmCoverage(rows: RequirementTraceRow[]): RtmCoverageSummary {
  const totalRequirements = rows.length;
  const uncoveredRequirements = rows.filter((row) => row.linkedTestCaseIds.length === 0);
  const coveredRequirements = totalRequirements - uncoveredRequirements.length;
  const coveragePercent =
    totalRequirements === 0 ? 0 : Math.round((coveredRequirements / totalRequirements) * 100);

  return {
    totalRequirements,
    coveredRequirements,
    uncoveredRequirements,
    coveragePercent,
  };
}

export function countTechniques(cases: TestCaseSpec[]): Record<TestTechnique, number> {
  return cases.reduce<Record<TestTechnique, number>>(
    (acc, tc) => {
      acc[tc.technique] += 1;
      return acc;
    },
    {
      'Equivalence Partitioning': 0,
      'Boundary Value Analysis': 0,
      'Decision Table': 0,
      'State Transition': 0,
    }
  );
}
