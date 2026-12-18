import { useState } from 'react';
import {
  ADR_001,
  ANTICIPATED_ISSUES,
  ANTI_PATTERNS,
  ARCHITECTURE_COMPARISONS,
  ASSIGNMENT_2_AI_STATEMENT,
  ASSIGNMENT_2_FEATURES,
  ASSIGNMENT_2_REFERENCES,
  CODING_STANDARD,
  DESIGN_PATTERNS,
  GIT_WORKFLOW,
  QUALITY_REQUIREMENTS,
  TECH_TRENDS,
} from '../data/assignment2Data';
import { AnticipatedIssue, ProjectProfile } from '../types/report';
import { ReportHeader } from './ReportHeader';
import { ArchitectureDiagram } from './diagrams/ArchitectureDiagram';
import { SinglePatternUml } from './diagrams/UmlClassDiagrams';

interface Assignment2ReportProps {
  profile: ProjectProfile;
  onOpenProfileModal: () => void;
}

const ISSUE_CATEGORIES: Array<'All' | AnticipatedIssue['category']> = [
  'All',
  'Code quality and technical debt',
  'Error handling and logging',
  'Security',
  'Performance and scalability',
  'Team and integration',
];

export function Assignment2Report({ profile, onOpenProfileModal }: Assignment2ReportProps) {
  const [issueCategory, setIssueCategory] = useState<'All' | AnticipatedIssue['category']>('All');

  const visibleIssues =
    issueCategory === 'All'
      ? ANTICIPATED_ISSUES
      : ANTICIPATED_ISSUES.filter((iss) => iss.category === issueCategory);

  return (
    <article className="print-sheet bg-white border border-[#E5E0D8] px-6 py-8 sm:px-12 sm:py-12">
      <ReportHeader
        assignmentCode="Assignment #2"
        assignmentTitle="Software Architecture, Design Patterns & Implementation Playbook"
        deliverableNote="Architecture decisions, GoF design patterns, coding playbook, and technology trend evaluation."
        profile={profile}
        onOpenProfileModal={onOpenProfileModal}
      />

      {/* Quick In-Page Section Index */}
      <nav
        aria-label="Assignment 2 sections"
        className="no-print flex flex-wrap items-center gap-x-6 gap-y-2 border-b border-[#E5E0D8] pb-5 mb-10 text-sm text-[#57534E]"
      >
        <a href="#a2-part-a" className="hover:text-[#1E3A8A] hover:underline whitespace-nowrap">
          Part A · Architecture
        </a>
        <a href="#a2-part-b" className="hover:text-[#1E3A8A] hover:underline whitespace-nowrap">
          Part B · Design Patterns
        </a>
        <a href="#a2-part-c" className="hover:text-[#1E3A8A] hover:underline whitespace-nowrap">
          Part C · Playbook &amp; Risks
        </a>
        <a href="#a2-part-d" className="hover:text-[#1E3A8A] hover:underline whitespace-nowrap">
          Part D · Current Trends
        </a>
        <a href="#a2-citations" className="hover:text-[#1E3A8A] hover:underline whitespace-nowrap">
          AI Statement &amp; Citations
        </a>
      </nav>

      {/* PART A */}
      <section id="a2-part-a" className="space-y-8 mb-14">
        <div>
          <p className="font-mono text-xs uppercase tracking-widest text-[#1E3A8A]">
            Part A · Architectural Pattern
          </p>
          <h2 className="text-2xl sm:text-3xl font-semibold text-[#1C1917] mt-1">
            1. Core System Features &amp; Quality Requirements
          </h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="border border-[#BFDBFE] border-t-4 border-t-[#2563EB] bg-[#EFF6FF]/60 p-6">
            <h3 className="text-lg font-semibold text-[#0F172A] mb-4">
              Planned Features ({profile.projectName})
            </h3>
            <ul className="space-y-4">
              {ASSIGNMENT_2_FEATURES.map((feat) => (
                <li key={feat.code} className="border-b border-[#BFDBFE] last:border-b-0 pb-3 last:pb-0">
                  <p className="font-mono text-xs font-semibold text-[#1D4ED8]">{feat.code}</p>
                  <p className="font-semibold text-sm text-[#0F172A] mt-0.5">{feat.title}</p>
                  <p className="text-sm text-[#334155] mt-1 leading-relaxed">{feat.detail}</p>
                </li>
              ))}
            </ul>
          </div>

          <div className="border border-[#99F6E4] border-t-4 border-t-[#0D9488] bg-[#F0FDFA]/60 p-6">
            <h3 className="text-lg font-semibold text-[#0F172A] mb-4">
              Key Quality Attributes &amp; Measurable Targets
            </h3>
            <ul className="space-y-4">
              {QUALITY_REQUIREMENTS.map((qr) => (
                <li key={qr.attribute} className="border-b border-[#99F6E4] last:border-b-0 pb-3 last:pb-0">
                  <p className="font-semibold text-sm text-[#0F766E]">{qr.attribute}</p>
                  <p className="text-sm text-[#334155] mt-1 leading-relaxed">{qr.target}</p>
                </li>
              ))}
            </ul>
          </div>
        </div>

        {/* Pattern Comparison */}
        <div className="pt-4">
          <h3 className="text-xl font-semibold text-[#1C1917] mb-4">
            2. Architectural Pattern Comparison
          </h3>
          <div className="overflow-x-auto border border-[#E5E0D8]">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="bg-[#FAF8F4] border-b border-[#D6CEBE] text-xs font-mono uppercase tracking-wider text-[#57534E]">
                  <th className="p-4 font-medium w-[22%]">Candidate Pattern</th>
                  <th className="p-4 font-medium w-[36%]">Strengths for {profile.projectName}</th>
                  <th className="p-4 font-medium w-[30%]">Weaknesses for {profile.projectName}</th>
                  <th className="p-4 font-medium w-[12%]">Decision</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E5E0D8]">
                {ARCHITECTURE_COMPARISONS.map((row) => (
                  <tr key={row.pattern} className={row.verdict === 'Chosen' ? 'bg-[#F8FAFC]' : ''}>
                    <td className="p-4 align-top">
                      <p className="font-semibold text-[#1C1917]">{row.pattern}</p>
                      <p className="font-mono text-xs text-[#78716C] mt-1">{row.fitScore}</p>
                    </td>
                    <td className="p-4 align-top text-[#44403C]">
                      <ul className="list-disc pl-4 space-y-1.5 leading-relaxed">
                        {row.strengths.map((s) => (
                          <li key={s}>{s}</li>
                        ))}
                      </ul>
                    </td>
                    <td className="p-4 align-top text-[#44403C]">
                      <ul className="list-disc pl-4 space-y-1.5 leading-relaxed">
                        {row.weaknesses.map((w) => (
                          <li key={w}>{w}</li>
                        ))}
                      </ul>
                    </td>
                    <td className="p-4 align-top font-mono text-xs font-semibold">
                      <span
                        className={
                          row.verdict === 'Chosen' ? 'text-[#14532D]' : 'text-[#991B1B]'
                        }
                      >
                        {row.verdict === 'Chosen' ? '■ Chosen' : '× Rejected'}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* High-level diagram */}
        <div className="pt-2">
          <h3 className="text-xl font-semibold text-[#1C1917] mb-4">
            3. High-Level Architecture Diagram &amp; ADR-001
          </h3>
          <ArchitectureDiagram />
        </div>

        {/* ADR-001 */}
        <div className="border border-[#D6CEBE] bg-[#FAF8F4] p-6 print-break-inside-avoid">
          <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-[#E5E0D8] pb-3 mb-4">
            <div>
              <p className="font-mono text-xs uppercase tracking-widest text-[#1E3A8A]">
                Architecture Decision Record · {ADR_001.id}
              </p>
              <h4 className="text-lg font-semibold text-[#1C1917] mt-1">{ADR_001.title}</h4>
            </div>
            <span className="font-mono text-xs text-[#14532D] font-medium">
              Status: {ADR_001.status} · {ADR_001.date}
            </span>
          </div>

          <dl className="space-y-4 text-sm leading-relaxed">
            <div>
              <dt className="font-mono text-xs uppercase tracking-wider text-[#57534E]">
                Context
              </dt>
              <dd className="text-[#1C1917] mt-1">{ADR_001.context}</dd>
            </div>
            <div>
              <dt className="font-mono text-xs uppercase tracking-wider text-[#57534E]">
                Options Considered
              </dt>
              <dd className="mt-1">
                <ul className="list-disc pl-5 space-y-1 text-[#44403C]">
                  {ADR_001.options.map((opt) => (
                    <li key={opt}>{opt}</li>
                  ))}
                </ul>
              </dd>
            </div>
            <div>
              <dt className="font-mono text-xs uppercase tracking-wider text-[#57534E]">
                Decision
              </dt>
              <dd className="text-[#1C1917] font-medium mt-1">{ADR_001.decision}</dd>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 pt-2">
              <div>
                <dt className="font-mono text-xs uppercase tracking-wider text-[#14532D]">
                  Consequences · Positive
                </dt>
                <dd className="mt-1.5">
                  <ul className="list-disc pl-5 space-y-1 text-[#44403C]">
                    {ADR_001.consequences.positive.map((p) => (
                      <li key={p}>{p}</li>
                    ))}
                  </ul>
                </dd>
              </div>
              <div>
                <dt className="font-mono text-xs uppercase tracking-wider text-[#92400E]">
                  Consequences · Trade-Offs &amp; Risks
                </dt>
                <dd className="mt-1.5">
                  <ul className="list-disc pl-5 space-y-1 text-[#44403C]">
                    {ADR_001.consequences.negative.map((n) => (
                      <li key={n}>{n}</li>
                    ))}
                  </ul>
                </dd>
              </div>
            </div>
          </dl>
        </div>
      </section>

      {/* PART B */}
      <section id="a2-part-b" className="space-y-8 mb-14 print-page-break">
        <div className="border-t border-[#D6CEBE] pt-10">
          <p className="font-mono text-xs uppercase tracking-widest text-[#1E3A8A]">
            Part B · Design Patterns &amp; Anti-Pattern Prevention
          </p>
          <h2 className="text-2xl sm:text-3xl font-semibold text-[#1C1917] mt-1">
            1. Four Project-Specific Design Patterns (Creational, Structural, Behavioral)
          </h2>
        </div>

        <div className="space-y-8">
          {DESIGN_PATTERNS.map((pattern, index) => (
            <div
              key={pattern.id}
              className="border border-[#DDD6FE] border-t-4 border-t-[#7C3AED] p-6 print-break-inside-avoid"
            >
              <div className="flex flex-wrap items-baseline justify-between gap-3 border-b border-[#E2E8F0] pb-3 mb-5">
                <div>
                  <span className="font-mono text-xs uppercase tracking-wider text-[#6D28D9] font-semibold">
                    Pattern 0{index + 1} · {pattern.category}
                  </span>
                  <h3 className="text-xl font-semibold text-[#0F172A] mt-0.5">{pattern.name}</h3>
                </div>
                <span className="font-mono text-xs text-[#78716C]">
                  {pattern.participants.length} Core Participants
                </span>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                <div className="lg:col-span-5 space-y-4 text-sm leading-relaxed">
                  <div>
                    <h4 className="font-mono text-xs uppercase tracking-wider text-[#57534E]">
                      Problem Solved in {profile.projectName}
                    </h4>
                    <p className="text-[#1C1917] mt-1">{pattern.problemSolved}</p>
                  </div>
                  <div>
                    <h4 className="font-mono text-xs uppercase tracking-wider text-[#57534E]">
                      Rejected Alternative
                    </h4>
                    <p className="text-[#44403C] mt-1">
                      <strong className="text-[#1C1917]">{pattern.rejectedAlternative}</strong> —{' '}
                      {pattern.whyRejected}
                    </p>
                  </div>
                </div>

                <div className="lg:col-span-7 border border-[#E5E0D8] bg-[#FAF8F4] p-4">
                  <p className="font-mono text-[11px] uppercase tracking-wider text-[#78716C] mb-2">
                    UML Class Diagram · {profile.projectName} Real Class Names
                  </p>
                  <SinglePatternUml patternId={pattern.id} />
                </div>
              </div>
            </div>
          ))}
        </div>

        {/* Anti-patterns */}
        <div className="pt-4 print-break-inside-avoid">
          <h3 className="text-xl font-semibold text-[#1C1917] mb-4">
            2. Anticipated Anti-Patterns &amp; Structural Safeguards
          </h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {ANTI_PATTERNS.map((anti) => (
              <div key={anti.name} className="border border-[#E5E0D8] bg-[#FAF8F4] p-6">
                <h4 className="text-lg font-semibold text-[#1C1917]">{anti.name}</h4>
                <p className="text-xs font-mono uppercase tracking-wider text-[#991B1B] mt-3">
                  Risk Symptom in {profile.projectName}
                </p>
                <p className="text-sm text-[#44403C] mt-1 leading-relaxed">
                  {anti.symptomInProject}
                </p>
                <p className="text-xs font-mono uppercase tracking-wider text-[#14532D] mt-4">
                  How Our Architecture Prevents It
                </p>
                <p className="text-sm text-[#1C1917] mt-1 leading-relaxed">
                  {anti.howDesignAvoidsIt}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* PART C */}
      <section id="a2-part-c" className="space-y-8 mb-14 print-page-break">
        <div className="border-t border-[#D6CEBE] pt-10">
          <p className="font-mono text-xs uppercase tracking-widest text-[#1E3A8A]">
            Part C · Implementation Playbook &amp; Anticipated Issues
          </p>
          <h2 className="text-2xl sm:text-3xl font-semibold text-[#1C1917] mt-1">
            Team Engineering Standards, Git Workflow &amp; Preventive Practices
          </h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="border border-[#E5E0D8] p-6">
            <p className="font-mono text-xs uppercase tracking-wider text-[#78716C]">
              1. Coding Standard
            </p>
            <h3 className="text-lg font-semibold text-[#1C1917] mt-1">
              {CODING_STANDARD.standardName}
            </h3>
            <ul className="list-disc pl-5 space-y-2 text-sm text-[#44403C] mt-4 leading-relaxed">
              {CODING_STANDARD.rules.map((rule) => (
                <li key={rule}>{rule}</li>
              ))}
            </ul>
          </div>

          <div className="border border-[#E5E0D8] p-6">
            <p className="font-mono text-xs uppercase tracking-wider text-[#78716C]">
              2. Version Control Workflow
            </p>
            <h3 className="text-lg font-semibold text-[#1C1917] mt-1">{GIT_WORKFLOW.strategy}</h3>
            <p className="text-sm text-[#44403C] mt-2 leading-relaxed">{GIT_WORKFLOW.rationale}</p>
            <dl className="mt-4 space-y-2.5 text-sm border-t border-[#E5E0D8] pt-3">
              <div>
                <dt className="font-mono text-xs text-[#78716C]">Branch Naming</dt>
                <dd className="font-mono text-xs text-[#1C1917] mt-0.5">
                  {GIT_WORKFLOW.branchNaming}
                </dd>
              </div>
              <div>
                <dt className="font-mono text-xs text-[#78716C]">Commit Format</dt>
                <dd className="font-mono text-xs text-[#1C1917] mt-0.5">
                  {GIT_WORKFLOW.commitFormat}
                </dd>
              </div>
              <div>
                <dt className="font-mono text-xs text-[#78716C]">Code Review Rules</dt>
                <dd className="mt-1">
                  <ul className="list-disc pl-5 space-y-1 text-[#44403C]">
                    {GIT_WORKFLOW.reviewRules.map((rule) => (
                      <li key={rule}>{rule}</li>
                    ))}
                  </ul>
                </dd>
              </div>
            </dl>
          </div>
        </div>

        {/* Anticipated Issues */}
        <div>
          <div className="flex flex-wrap items-center justify-between gap-4 mb-4">
            <h3 className="text-xl font-semibold text-[#1C1917]">
              3. Anticipated Implementation Issues ({ANTICIPATED_ISSUES.length} Project Scenarios)
            </h3>
            <div className="no-print flex flex-wrap gap-1.5">
              {ISSUE_CATEGORIES.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setIssueCategory(cat)}
                  className={`px-2.5 py-1 text-xs font-medium whitespace-nowrap transition-colors ${
                    issueCategory === cat
                      ? 'bg-[#1E3A8A] text-white'
                      : 'bg-[#FAF8F4] border border-[#D6CEBE] text-[#44403C] hover:border-[#1E3A8A]'
                  }`}
                >
                  {cat === 'All' ? 'All Categories' : cat.split(' ')[0]}
                </button>
              ))}
            </div>
          </div>

          <div className="overflow-x-auto border border-[#E5E0D8]">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="bg-[#FAF8F4] border-b border-[#D6CEBE] text-xs font-mono uppercase tracking-wider text-[#57534E]">
                  <th className="p-3.5 font-medium w-[18%]">Category &amp; Issue</th>
                  <th className="p-3.5 font-medium w-[26%]">Likely Cause</th>
                  <th className="p-3.5 font-medium w-[24%]">Impact on {profile.projectName}</th>
                  <th className="p-3.5 font-medium w-[32%]">Preventive Practice</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E5E0D8]">
                {visibleIssues.map((issue) => (
                  <tr key={issue.id} className="align-top">
                    <td className="p-3.5">
                      <p className="font-mono text-xs text-[#1E3A8A]">{issue.id}</p>
                      <p className="font-semibold text-[#1C1917] mt-0.5">{issue.title}</p>
                      <p className="text-xs text-[#78716C] mt-1">{issue.category}</p>
                    </td>
                    <td className="p-3.5 text-[#44403C] leading-relaxed">{issue.likelyCause}</td>
                    <td className="p-3.5 text-[#44403C] leading-relaxed">{issue.impact}</td>
                    <td className="p-3.5 text-[#1C1917] leading-relaxed">
                      {issue.preventivePractice}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </section>

      {/* PART D */}
      <section id="a2-part-d" className="space-y-6 mb-14 print-break-inside-avoid">
        <div className="border-t border-[#D6CEBE] pt-10">
          <p className="font-mono text-xs uppercase tracking-widest text-[#1E3A8A]">
            Part D · Current Implementation Trends
          </p>
          <h2 className="text-2xl sm:text-3xl font-semibold text-[#1C1917] mt-1">
            Evaluation &amp; Adoption Roadmap for {profile.projectName}
          </h2>
        </div>

        <div className="grid grid-cols-1 gap-4">
          {TECH_TRENDS.map((trend) => (
            <div key={trend.id} className="border border-[#E5E0D8] p-5 bg-[#FAF8F4]">
              <div className="flex flex-wrap items-baseline justify-between gap-3">
                <h3 className="text-lg font-semibold text-[#1C1917]">{trend.trend}</h3>
                <span
                  className={`font-mono text-xs font-semibold ${
                    trend.verdict === 'Adopt Now'
                      ? 'text-[#14532D]'
                      : trend.verdict === 'Adopt Later'
                      ? 'text-[#92400E]'
                      : 'text-[#991B1B]'
                  }`}
                >
                  Verdict: {trend.verdict}
                </span>
              </div>
              <p className="text-xs text-[#57534E] mt-1">{trend.summary}</p>
              <p className="text-sm text-[#1C1917] mt-3 leading-relaxed">
                <strong>Project Rationale:</strong> {trend.rationale}
              </p>
              {trend.guardrails && (
                <p className="text-sm text-[#44403C] mt-2 leading-relaxed">
                  <strong>Usage &amp; Review Policy:</strong> {trend.guardrails}
                </p>
              )}
            </div>
          ))}
        </div>
      </section>

      {/* AI Usage & References */}
      <section id="a2-citations" className="border-t border-[#D6CEBE] pt-8 space-y-6 print-break-inside-avoid">
        <div className="border border-[#E5E0D8] bg-[#FAF8F4] p-5">
          <p className="font-mono text-xs uppercase tracking-widest text-[#78716C]">
            Mandatory Transparency Disclosure
          </p>
          <h3 className="text-lg font-semibold text-[#1C1917] mt-1">
            AI Usage Statement (Assignment #2)
          </h3>
          <dl className="mt-3 space-y-2 text-sm text-[#44403C]">
            <div>
              <dt className="inline font-semibold text-[#1C1917]">Tools Used: </dt>
              <dd className="inline">{ASSIGNMENT_2_AI_STATEMENT.toolsUsed}</dd>
            </div>
            <div>
              <dt className="inline font-semibold text-[#1C1917]">Purpose: </dt>
              <dd className="inline">{ASSIGNMENT_2_AI_STATEMENT.purpose}</dd>
            </div>
            <div>
              <dt className="inline font-semibold text-[#1C1917]">Team Modifications &amp; Ownership: </dt>
              <dd className="inline">{ASSIGNMENT_2_AI_STATEMENT.humanModifications}</dd>
            </div>
          </dl>
        </div>

        <div>
          <h3 className="text-lg font-semibold text-[#1C1917] mb-3">References</h3>
          <ol className="list-decimal pl-5 space-y-1.5 text-xs sm:text-sm text-[#44403C]">
            {ASSIGNMENT_2_REFERENCES.map((ref) => (
              <li key={ref.id}>{ref.citation}</li>
            ))}
          </ol>
        </div>
      </section>
    </article>
  );
}
