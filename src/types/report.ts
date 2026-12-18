export type ActiveView = 'app' | 'assignment2' | 'assignment3' | 'diagrams';

export type RatingLevel = 'High' | 'Medium' | 'Low';

export type AdoptionVerdict = 'Adopt Now' | 'Adopt Later' | 'Do Not Adopt';

export type TestTechnique =
  | 'Equivalence Partitioning'
  | 'Boundary Value Analysis'
  | 'Decision Table'
  | 'State Transition';

export interface TeamMember {
  name: string;
  rollNo: string;
  role: string;
}

export interface ProjectProfile {
  projectName: string;
  subtitle: string;
  courseName: string;
  instructor: string;
  semester: string;
  teamName: string;
  techStack: string;
  members: TeamMember[];
}

export interface ArchitectureComparison {
  pattern: string;
  fitScore: string;
  strengths: string[];
  weaknesses: string[];
  verdict: 'Chosen' | 'Rejected';
}

export interface ArchitectureNodeDetail {
  id: string;
  title: string;
  layer: string;
  protocol: string;
  responsibility: string;
  technologies: string[];
}

export interface AdrRecord {
  id: string;
  title: string;
  status: string;
  date: string;
  context: string;
  options: string[];
  decision: string;
  consequences: {
    positive: string[];
    negative: string[];
  };
}

export interface DesignPatternSpec {
  id: string;
  name: string;
  category: 'Creational' | 'Structural' | 'Behavioral';
  problemSolved: string;
  participants: string[];
  rejectedAlternative: string;
  whyRejected: string;
}

export interface AntiPatternSpec {
  name: string;
  symptomInProject: string;
  howDesignAvoidsIt: string;
}

export interface AnticipatedIssue {
  id: string;
  category:
    | 'Code quality and technical debt'
    | 'Error handling and logging'
    | 'Security'
    | 'Performance and scalability'
    | 'Team and integration';
  title: string;
  likelyCause: string;
  impact: string;
  preventivePractice: string;
}

export interface TechTrendEvaluation {
  id: string;
  trend: string;
  summary: string;
  verdict: AdoptionVerdict;
  rationale: string;
  guardrails?: string;
}

export interface StrategyDecision {
  decisionArea: string;
  optionsCompared: string;
  chosenOption: string;
  justification: string;
}

export interface ProductRisk {
  id: string;
  risk: string;
  featureArea: string;
  likelihood: RatingLevel;
  impact: RatingLevel;
  testingFocus: string;
}

export interface LifecycleStagePlan {
  stageNumber: number;
  stageName: string;
  vModelCounterpart: string;
  activities: string[];
  owner: string;
  techniqueOrTool: string;
  expectedOutput: string;
  projectExample: string;
}

export interface TestCaseSpec {
  id: string;
  feature: string;
  technique: TestTechnique;
  input: string;
  expectedResult: string;
  priority: RatingLevel;
  requirementIds: string[];
}

export interface AcceptanceCriterion {
  id: string;
  feature: string;
  given: string;
  when: string;
  then: string;
}

export interface RequirementTraceRow {
  reqId: string;
  description: string;
  feature: string;
  linkedTestCaseIds: string[];
  linkedAcIds: string[];
  notes: string;
}

export interface LevelCriteria {
  level: 'Unit' | 'Integration' | 'System' | 'Acceptance (UAT)';
  entryCriteria: string[];
  exitCriteria: string[];
}

export interface TestMetricSpec {
  name: string;
  formula: string;
  target: string;
  owner: string;
  whyItMatters: string;
}

export interface ReferenceItem {
  id: string;
  citation: string;
}

export interface AiUsageStatement {
  toolsUsed: string;
  purpose: string;
  humanModifications: string;
}
