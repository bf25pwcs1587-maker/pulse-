import { useMemo, useState } from 'react';
import {
  ACCEPTANCE_CRITERIA,
  ASSIGNMENT_3_AI_STATEMENT,
  ASSIGNMENT_3_REFERENCES,
  CORE_TEST_CASES,
  ENTRY_EXIT_CRITERIA,
  LIFECYCLE_STAGES,
  PRODUCT_RISKS,
  RTM_ROWS,
  STRATEGY_DECISIONS,
  TEST_METRICS,
} from '../data/assignment3Data';
import { ProjectProfile, RatingLevel, TestTechnique } from '../types/report';
import {
  countTechniques,
  evaluateRisks,
  filterRisksBySeverity,
  filterTestCases,
  RiskSeverity,
  summarizeRtmCoverage,
} from '../utils/reportAnalytics';
import { ReportHeader } from './ReportHeader';
import { VModelDiagram } from './diagrams/VModelDiagram';
import { AppointmentStateDiagram } from './diagrams/AppointmentStateDiagram';

interface Assignment3ReportProps {
  profile: ProjectProfile;
  onOpenProfileModal: () => void;
}

export function Assignment3Report({ profile, onOpenProfileModal }: Assignment3ReportProps) {
  const [riskFilter, setRiskFilter] = useState<'All' | RiskSeverity>('All');
  const [featureFilter, setFeatureFilter] = useState<string>('All');
  const [techniqueFilter, setTechniqueFilter] = useState<'All' | TestTechnique>('All');
  const [priorityFilter, setPriorityFilter] = useState<'All' | RatingLevel>('All');
  const [searchQuery, setSearchQuery] = useState<string>('');

  const evaluatedRisks = useMemo(() => evaluateRisks(PRODUCT_RISKS), []);
  const visibleRisks = useMemo(
    () => filterRisksBySeverity(evaluatedRisks, riskFilter),
    [evaluatedRisks, riskFilter]
  );

  const uniqueFeatures = useMemo(
    () => ['All', ...Array.from(new Set(CORE_TEST_CASES.map((tc) => tc.feature)))],
    []
  );

  const filteredCases = useMemo(
    () =>
      filterTestCases(CORE_TEST_CASES, {
        feature: featureFilter,
        technique: techniqueFilter,
        priority: priorityFilter,
        search: searchQuery,
      }),
    [featureFilter, techniqueFilter, priorityFilter, searchQuery]
  );

  const techniqueCounts = useMemo(() => countTechniques(CORE_TEST_CASES), []);
  const rtmSummary = useMemo(() => summarizeRtmCoverage(RTM_ROWS), []);

  return (
    <article className="print-sheet bg-white border border-[#E5E0D8] px-6 py-8 sm:px-12 sm:py-12">
      <ReportHeader
        assignmentCode="Assignment #3"
        assignmentTitle="Testing Strategy & Stage-Wise Quality Assurance Plan"
        deliverableNote="Risk-based Testing Trophy strategy, V-model lifecycle plan, 16 pre-code test cases, BDD criteria, RTM, and QA metrics."
        profile={profile}
        onOpenProfileModal={onOpenProfileModal}
      />

      {/* Quick In-Page Section Index */}
      <nav
        aria-label="Assignment 3 sections"
        className="no-print flex flex-wrap items-center gap-x-6 gap-y-2 border-b border-[#E5E0D8] pb-5 mb-10 text-sm text-[#57534E]"
      >
        <a href="#a3-part-a" className="hover:text-[#1E3A8A] hover:underline whitespace-nowrap">
          Part A · Strategy &amp; Risks
        </a>
        <a href="#a3-part-b" className="hover:text-[#1E3A8A] hover:underline whitespace-nowrap">
          Part B · Stage Plan &amp; V-Model
        </a>
        <a href="#a3-part-c" className="hover:text-[#1E3A8A] hover:underline whitespace-nowrap">
          Part C · Pre-Code Test Cases &amp; RTM
        </a>
        <a href="#a3-part-d" className="hover:text-[#1E3A8A] hover:underline whitespace-nowrap">
          Part D · Criteria &amp; Metrics
        </a>
        <a href="#a3-citations" className="hover:text-[#1E3A8A] hover:underline whitespace-nowrap">
          AI Statement &amp; Citations
        </a>
      </nav>

      {/* PART A */}
      <section id="a3-part-a" className="space-y-8 mb-14">
        <div>
          <p className="font-mono text-xs uppercase tracking-widest text-[#1E3A8A]">
            Part A · Choosing a Testing Strategy
          </p>
          <h2 className="text-2xl sm:text-3xl font-semibold text-[#1C1917] mt-1">
            1. Strategic Decisions &amp; Tooling Justification
          </h2>
        </div>

        <div className="overflow-x-auto border border-[#E5E0D8]">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="bg-[#FAF8F4] border-b border-[#D6CEBE] text-xs font-mono uppercase tracking-wider text-[#57534E]">
                <th className="p-3.5 font-medium w-[17%]">Decision</th>
                <th className="p-3.5 font-medium w-[23%]">Options Compared</th>
                <th className="p-3.5 font-medium w-[22%]">Chosen Option</th>
                <th className="p-3.5 font-medium w-[38%]">
                  Justification ({profile.projectName} Context)
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E5E0D8]">
              {STRATEGY_DECISIONS.map((row) => (
                <tr key={row.decisionArea} className="align-top">
                  <td className="p-3.5 font-semibold text-[#1C1917]">{row.decisionArea}</td>
                  <td className="p-3.5 text-[#57534E] leading-relaxed">{row.optionsCompared}</td>
                  <td className="p-3.5 font-medium text-[#1E3A8A] leading-relaxed">
                    {row.chosenOption}
                  </td>
                  <td className="p-3.5 text-[#44403C] leading-relaxed">{row.justification}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Risk Analysis */}
        <div className="pt-4">
          <div className="flex flex-wrap items-center justify-between gap-4 mb-4">
            <div>
              <h3 className="text-xl font-semibold text-[#1C1917]">
                2. Product Risk Analysis &amp; Effort Allocation ({PRODUCT_RISKS.length} Identified Risks)
              </h3>
              <p className="text-sm text-[#57534E] mt-1">
                Critical risks (Score 6–9: Double-booking, IDOR prescription leak, Wi-Fi double submit)
                receive mandatory automated concurrency &amp; negative security suites on every PR;
                Lower-score notification risks rely on unit mocks and structured fallback logs.
              </p>
            </div>
            <div className="no-print flex flex-wrap gap-1.5">
              {(['All', 'Critical', 'High', 'Medium'] as const).map((tier) => (
                <button
                  key={tier}
                  type="button"
                  onClick={() => setRiskFilter(tier)}
                  className={`px-3 py-1.5 text-xs font-medium whitespace-nowrap transition-colors ${
                    riskFilter === tier
                      ? 'bg-[#0D9488] text-white'
                      : 'bg-[#F0FDFA] border border-[#99F6E4] text-[#0F766E] hover:border-[#0D9488]'
                  }`}
                >
                  {tier === 'All' ? 'All Risks' : `${tier} Tier`}
                </button>
              ))}
            </div>
          </div>

          <div className="overflow-x-auto border border-[#E5E0D8]">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="bg-[#FAF8F4] border-b border-[#D6CEBE] text-xs font-mono uppercase tracking-wider text-[#57534E]">
                  <th className="p-3.5 font-medium w-[24%]">Risk &amp; Feature Area</th>
                  <th className="p-3.5 font-medium w-[11%]">Likelihood</th>
                  <th className="p-3.5 font-medium w-[10%]">Impact</th>
                  <th className="p-3.5 font-medium w-[13%]">Score / Tier</th>
                  <th className="p-3.5 font-medium w-[42%]">Resulting Testing Focus</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E5E0D8]">
                {visibleRisks.map((risk) => (
                  <tr key={risk.id} className="align-top">
                    <td className="p-3.5">
                      <p className="font-mono text-xs text-[#1E3A8A]">{risk.id}</p>
                      <p className="font-semibold text-[#1C1917] mt-0.5">{risk.risk}</p>
                      <p className="text-xs text-[#78716C] mt-1">{risk.featureArea}</p>
                    </td>
                    <td className="p-3.5 font-mono text-xs text-[#1C1917]">{risk.likelihood}</td>
                    <td className="p-3.5 font-mono text-xs text-[#1C1917]">{risk.impact}</td>
                    <td className="p-3.5 font-mono text-xs font-semibold tabular-nums">
                      <span
                        className={
                          risk.severity === 'Critical'
                            ? 'text-[#991B1B]'
                            : risk.severity === 'High'
                            ? 'text-[#92400E]'
                            : 'text-[#44403C]'
                        }
                      >
                        {risk.score}/9 · {risk.severity}
                      </span>
                    </td>
                    <td className="p-3.5 text-[#44403C] leading-relaxed">{risk.testingFocus}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </section>

      {/* PART B */}
      <section id="a3-part-b" className="space-y-8 mb-14 print-page-break">
        <div className="border-t border-[#D6CEBE] pt-10">
          <p className="font-mono text-xs uppercase tracking-widest text-[#1E3A8A]">
            Part B · Testing at Each Lifecycle Stage
          </p>
          <h2 className="text-2xl sm:text-3xl font-semibold text-[#1C1917] mt-1">
            Stage-Wise Verification Plan &amp; V-Model Traceability
          </h2>
        </div>

        <div className="overflow-x-auto border border-[#E5E0D8]">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="bg-[#FAF8F4] border-b border-[#D6CEBE] text-xs font-mono uppercase tracking-wider text-[#57534E]">
                <th className="p-3.5 font-medium w-[15%]">Stage &amp; Owner</th>
                <th className="p-3.5 font-medium w-[27%]">Planned Activities</th>
                <th className="p-3.5 font-medium w-[18%]">Technique / Tool</th>
                <th className="p-3.5 font-medium w-[18%]">Expected Output</th>
                <th className="p-3.5 font-medium w-[22%]">{profile.projectName} Concrete Example</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E5E0D8]">
              {LIFECYCLE_STAGES.map((stage) => (
                <tr key={stage.stageNumber} className="align-top">
                  <td className="p-3.5">
                    <p className="font-mono text-xs text-[#1E3A8A]">
                      Stage 0{stage.stageNumber}
                    </p>
                    <p className="font-semibold text-[#1C1917] mt-0.5">{stage.stageName}</p>
                    <p className="text-xs text-[#78716C] mt-1">{stage.owner}</p>
                  </td>
                  <td className="p-3.5 text-[#44403C]">
                    <ul className="list-disc pl-4 space-y-1 leading-relaxed">
                      {stage.activities.map((act) => (
                        <li key={act}>{act}</li>
                      ))}
                    </ul>
                  </td>
                  <td className="p-3.5 font-mono text-xs text-[#1C1917] leading-relaxed">
                    {stage.techniqueOrTool}
                  </td>
                  <td className="p-3.5 text-[#44403C] leading-relaxed">{stage.expectedOutput}</td>
                  <td className="p-3.5 text-[#1C1917] bg-[#FAF8F4] leading-relaxed">
                    {stage.projectExample}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <VModelDiagram />
      </section>

      {/* PART C */}
      <section id="a3-part-c" className="space-y-8 mb-14 print-page-break">
        <div className="border-t border-[#D6CEBE] pt-10">
          <p className="font-mono text-xs uppercase tracking-widest text-[#1E3A8A]">
            Part C · Test Design Before Code
          </p>
          <h2 className="text-2xl sm:text-3xl font-semibold text-[#1C1917] mt-1">
            1. Pre-Code Test Cases ({CORE_TEST_CASES.length} Cases Across 3 Core Features)
          </h2>
          <p className="text-sm text-[#57534E] mt-2">
            Designed before implementation across Appointment Booking, Nurse Triage Queue, and Auth
            &amp; Prescriptions using BVA ({techniqueCounts['Boundary Value Analysis']}), Equivalence
            Partitioning ({techniqueCounts['Equivalence Partitioning']}), Decision Tables (
            {techniqueCounts['Decision Table']}), and State Transition Testing (
            {techniqueCounts['State Transition']}).
          </p>
        </div>

        {/* Interactive Filter Controls */}
        <div className="no-print border border-[#E5E0D8] bg-[#FAF8F4] p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <div>
            <label htmlFor="tc-feature" className="block font-mono text-[11px] uppercase text-[#57534E] mb-1">
              Core Feature
            </label>
            <select
              id="tc-feature"
              value={featureFilter}
              onChange={(e) => setFeatureFilter(e.target.value)}
              className="w-full bg-white border border-[#D6CEBE] px-2.5 py-1.5 text-sm text-[#1C1917]"
            >
              {uniqueFeatures.map((f) => (
                <option key={f} value={f}>
                  {f === 'All' ? 'All 3 Core Features' : f}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="tc-technique" className="block font-mono text-[11px] uppercase text-[#57534E] mb-1">
              Design Technique
            </label>
            <select
              id="tc-technique"
              value={techniqueFilter}
              onChange={(e) => setTechniqueFilter(e.target.value as 'All' | TestTechnique)}
              className="w-full bg-white border border-[#D6CEBE] px-2.5 py-1.5 text-sm text-[#1C1917]"
            >
              <option value="All">All Techniques</option>
              <option value="Boundary Value Analysis">Boundary Value Analysis</option>
              <option value="Equivalence Partitioning">Equivalence Partitioning</option>
              <option value="Decision Table">Decision Table</option>
              <option value="State Transition">State Transition</option>
            </select>
          </div>

          <div>
            <label htmlFor="tc-priority" className="block font-mono text-[11px] uppercase text-[#57534E] mb-1">
              Priority
            </label>
            <select
              id="tc-priority"
              value={priorityFilter}
              onChange={(e) => setPriorityFilter(e.target.value as 'All' | RatingLevel)}
              className="w-full bg-white border border-[#D6CEBE] px-2.5 py-1.5 text-sm text-[#1C1917]"
            >
              <option value="All">All Priorities</option>
              <option value="High">High</option>
              <option value="Medium">Medium</option>
              <option value="Low">Low</option>
            </select>
          </div>

          <div>
            <label htmlFor="tc-search" className="block font-mono text-[11px] uppercase text-[#57534E] mb-1">
              Search ID or Input
            </label>
            <input
              id="tc-search"
              type="text"
              placeholder="e.g. SpO2, TC-12, 409..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full bg-white border border-[#D6CEBE] px-2.5 py-1.5 text-sm text-[#1C1917]"
            />
          </div>
        </div>

        <div className="overflow-x-auto border border-[#E5E0D8]">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="bg-[#FAF8F4] border-b border-[#D6CEBE] text-xs font-mono uppercase tracking-wider text-[#57534E]">
                <th className="p-3 font-medium w-[8%]">ID</th>
                <th className="p-3 font-medium w-[15%]">Feature</th>
                <th className="p-3 font-medium w-[17%]">Technique</th>
                <th className="p-3 font-medium w-[27%]">Input / Precondition</th>
                <th className="p-3 font-medium w-[25%]">Expected Result</th>
                <th className="p-3 font-medium w-[8%]">Priority</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E5E0D8]">
              {filteredCases.length === 0 ? (
                <tr>
                  <td colSpan={6} className="p-6 text-center text-[#57534E]">
                    No test cases match the active filter. Reset filters above to view all 16 cases.
                  </td>
                </tr>
              ) : (
                filteredCases.map((tc) => (
                  <tr key={tc.id} className="align-top">
                    <td className="p-3 font-mono text-xs font-semibold text-[#1E3A8A] tabular-nums">
                      {tc.id}
                    </td>
                    <td className="p-3 font-medium text-[#1C1917]">{tc.feature}</td>
                    <td className="p-3 font-mono text-xs text-[#57534E]">{tc.technique}</td>
                    <td className="p-3 font-mono text-xs text-[#1C1917] leading-relaxed">
                      {tc.input}
                    </td>
                    <td className="p-3 text-[#44403C] leading-relaxed">{tc.expectedResult}</td>
                    <td className="p-3 font-mono text-xs font-semibold">
                      <span
                        className={
                          tc.priority === 'High'
                            ? 'text-[#991B1B]'
                            : tc.priority === 'Medium'
                            ? 'text-[#92400E]'
                            : 'text-[#57534E]'
                        }
                      >
                        {tc.priority}
                      </span>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Supporting State Transition Diagram */}
        <AppointmentStateDiagram />

        {/* Acceptance Criteria */}
        <div className="pt-2 print-break-inside-avoid">
          <h3 className="text-xl font-semibold text-[#1C1917] mb-4">
            2. Behavioral Acceptance Criteria (Given–When–Then)
          </h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {ACCEPTANCE_CRITERIA.map((ac) => (
              <div
                key={ac.id}
                className="border border-[#99F6E4] border-t-4 border-t-[#0D9488] bg-[#F0FDFA]/50 p-5"
              >
                <p className="font-mono text-xs uppercase tracking-wider text-[#0F766E] font-semibold">
                  {ac.id} · {ac.feature}
                </p>
                <dl className="mt-3 space-y-2 text-sm leading-relaxed">
                  <div>
                    <dt className="inline font-mono text-xs font-semibold text-[#1D4ED8]">GIVEN </dt>
                    <dd className="inline text-[#334155]">{ac.given}</dd>
                  </div>
                  <div>
                    <dt className="inline font-mono text-xs font-semibold text-[#1C1917]">WHEN </dt>
                    <dd className="inline text-[#44403C]">{ac.when}</dd>
                  </div>
                  <div>
                    <dt className="inline font-mono text-xs font-semibold text-[#14532D]">THEN </dt>
                    <dd className="inline text-[#1C1917] font-medium">{ac.then}</dd>
                  </div>
                </dl>
              </div>
            ))}
          </div>
        </div>

        {/* RTM */}
        <div className="pt-2 print-break-inside-avoid">
          <div className="flex flex-wrap items-baseline justify-between gap-4 mb-4">
            <div>
              <h3 className="text-xl font-semibold text-[#1C1917]">
                3. Requirements Traceability Matrix (RTM)
              </h3>
              <p className="text-sm text-[#57534E] mt-1">
                Coverage: <strong className="text-[#1C1917] tabular-nums">{rtmSummary.coveredRequirements}/{rtmSummary.totalRequirements}</strong> functional requirements ({rtmSummary.coveragePercent}%). Uncovered requirements are flagged explicitly prior to implementation.
              </p>
            </div>
          </div>

          <div className="overflow-x-auto border border-[#E5E0D8]">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="bg-[#FAF8F4] border-b border-[#D6CEBE] text-xs font-mono uppercase tracking-wider text-[#57534E]">
                  <th className="p-3 font-medium w-[10%]">Req ID</th>
                  <th className="p-3 font-medium w-[33%]">Functional Requirement</th>
                  <th className="p-3 font-medium w-[22%]">Mapped Test Cases</th>
                  <th className="p-3 font-medium w-[12%]">Acceptance</th>
                  <th className="p-3 font-medium w-[23%]">Coverage Status &amp; Note</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E5E0D8]">
                {RTM_ROWS.map((row) => {
                  const isUncovered = row.linkedTestCaseIds.length === 0;
                  return (
                    <tr
                      key={row.reqId}
                      className={isUncovered ? 'bg-[#FEF2F2]' : 'align-top'}
                    >
                      <td className="p-3 font-mono text-xs font-semibold text-[#1C1917]">
                        {row.reqId}
                      </td>
                      <td className="p-3 text-[#1C1917] leading-relaxed">{row.description}</td>
                      <td className="p-3 font-mono text-xs text-[#1E3A8A]">
                        {isUncovered ? (
                          <span className="text-[#991B1B] font-semibold">NONE (0 Test Cases)</span>
                        ) : (
                          row.linkedTestCaseIds.join(', ')
                        )}
                      </td>
                      <td className="p-3 font-mono text-xs text-[#44403C]">
                        {row.linkedAcIds.length > 0 ? row.linkedAcIds.join(', ') : '—'}
                      </td>
                      <td className="p-3 text-xs leading-relaxed">
                        <span
                          className={
                            isUncovered ? 'text-[#991B1B] font-medium' : 'text-[#44403C]'
                          }
                        >
                          {row.notes}
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      </section>

      {/* PART D */}
      <section id="a3-part-d" className="space-y-8 mb-14 print-page-break">
        <div className="border-t border-[#D6CEBE] pt-10">
          <p className="font-mono text-xs uppercase tracking-widest text-[#1E3A8A]">
            Part D · Entry / Exit Criteria &amp; Test Metrics
          </p>
          <h2 className="text-2xl sm:text-3xl font-semibold text-[#1C1917] mt-1">
            1. Quality Gates Across Test Levels
          </h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {ENTRY_EXIT_CRITERIA.map((gate) => (
            <div key={gate.level} className="border border-[#E5E0D8] p-5 bg-[#FAF8F4]">
              <h3 className="text-lg font-semibold text-[#1C1917] border-b border-[#E5E0D8] pb-2">
                {gate.level} Testing Gate
              </h3>
              <div className="mt-3 space-y-3 text-sm">
                <div>
                  <p className="font-mono text-xs uppercase tracking-wider text-[#57534E]">
                    Entry Criteria
                  </p>
                  <ul className="list-disc pl-4 space-y-1 text-[#44403C] mt-1">
                    {gate.entryCriteria.map((item) => (
                      <li key={item}>{item}</li>
                    ))}
                  </ul>
                </div>
                <div>
                  <p className="font-mono text-xs uppercase tracking-wider text-[#14532D]">
                    Exit Criteria
                  </p>
                  <ul className="list-disc pl-4 space-y-1 text-[#1C1917] mt-1">
                    {gate.exitCriteria.map((item) => (
                      <li key={item}>{item}</li>
                    ))}
                  </ul>
                </div>
              </div>
            </div>
          ))}
        </div>

        <div className="pt-2 print-break-inside-avoid">
          <h3 className="text-xl font-semibold text-[#1C1917] mb-4">
            2. Tracked Software Quality Metrics (3 Core Indicators)
          </h3>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            {TEST_METRICS.map((metric) => (
              <div key={metric.name} className="border border-[#E5E0D8] p-5">
                <p className="font-mono text-xs text-[#1E3A8A]">Target: {metric.target}</p>
                <h4 className="text-lg font-semibold text-[#1C1917] mt-1">{metric.name}</h4>
                <p className="font-mono text-xs text-[#57534E] mt-2 bg-[#FAF8F4] p-2 border border-[#E5E0D8]">
                  {metric.formula}
                </p>
                <p className="text-sm text-[#44403C] mt-3 leading-relaxed">{metric.whyItMatters}</p>
                <p className="font-mono text-xs text-[#78716C] mt-3 pt-2 border-t border-[#E5E0D8]">
                  Owner: {metric.owner}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* AI Usage & References */}
      <section id="a3-citations" className="border-t border-[#D6CEBE] pt-8 space-y-6 print-break-inside-avoid">
        <div className="border border-[#E5E0D8] bg-[#FAF8F4] p-5">
          <p className="font-mono text-xs uppercase tracking-widest text-[#78716C]">
            Mandatory Transparency Disclosure
          </p>
          <h3 className="text-lg font-semibold text-[#1C1917] mt-1">
            AI Usage Statement (Assignment #3)
          </h3>
          <dl className="mt-3 space-y-2 text-sm text-[#44403C]">
            <div>
              <dt className="inline font-semibold text-[#1C1917]">Tools Used: </dt>
              <dd className="inline">{ASSIGNMENT_3_AI_STATEMENT.toolsUsed}</dd>
            </div>
            <div>
              <dt className="inline font-semibold text-[#1C1917]">Purpose: </dt>
              <dd className="inline">{ASSIGNMENT_3_AI_STATEMENT.purpose}</dd>
            </div>
            <div>
              <dt className="inline font-semibold text-[#1C1917]">Team Modifications &amp; Ownership: </dt>
              <dd className="inline">{ASSIGNMENT_3_AI_STATEMENT.humanModifications}</dd>
            </div>
          </dl>
        </div>

        <div>
          <h3 className="text-lg font-semibold text-[#1C1917] mb-3">References</h3>
          <ol className="list-decimal pl-5 space-y-1.5 text-xs sm:text-sm text-[#44403C]">
            {ASSIGNMENT_3_REFERENCES.map((ref) => (
              <li key={ref.id}>{ref.citation}</li>
            ))}
          </ol>
        </div>
      </section>
    </article>
  );
}
