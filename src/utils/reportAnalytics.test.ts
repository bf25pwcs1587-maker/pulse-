import test from 'node:test';
import assert from 'node:assert/strict';
import {
  classifyRiskSeverity,
  computeRiskScore,
  countTechniques,
  evaluateRisks,
  filterRisksBySeverity,
  filterTestCases,
  summarizeRtmCoverage,
} from './reportAnalytics';
import { ProductRisk, RequirementTraceRow, TestCaseSpec } from '../types/report';

test('computeRiskScore multiplies likelihood and impact weights accurately', () => {
  assert.equal(computeRiskScore('High', 'High'), 9);
  assert.equal(computeRiskScore('Medium', 'High'), 6);
  assert.equal(computeRiskScore('Medium', 'Medium'), 4);
  assert.equal(computeRiskScore('Low', 'Low'), 1);
});

test('classifyRiskSeverity maps numeric scores to expected tiers', () => {
  assert.equal(classifyRiskSeverity(9), 'Critical');
  assert.equal(classifyRiskSeverity(6), 'Critical');
  assert.equal(classifyRiskSeverity(4), 'High');
  assert.equal(classifyRiskSeverity(3), 'Medium');
  assert.equal(classifyRiskSeverity(1), 'Low');
});

test('evaluateRisks sorts risks descending by computed risk score', () => {
  const sample: ProductRisk[] = [
    {
      id: 'R-02',
      risk: 'Slow reminder',
      featureArea: 'Notifications',
      likelihood: 'Low',
      impact: 'Medium',
      testingFocus: 'Retry queue',
    },
    {
      id: 'R-01',
      risk: 'Double booking',
      featureArea: 'Booking',
      likelihood: 'High',
      impact: 'High',
      testingFocus: 'Concurrency lock',
    },
  ];

  const evaluated = evaluateRisks(sample);
  assert.equal(evaluated[0].id, 'R-01');
  assert.equal(evaluated[0].severity, 'Critical');
  assert.equal(evaluated[1].id, 'R-02');
  assert.equal(evaluated[1].severity, 'Medium');
  assert.equal(filterRisksBySeverity(evaluated, 'Critical').length, 1);
});

test('filterTestCases filters by feature, technique, priority, and text query', () => {
  const cases: TestCaseSpec[] = [
    {
      id: 'TC-01',
      feature: 'Appointment Booking',
      technique: 'Boundary Value Analysis',
      input: 'duration = 15 min',
      expectedResult: 'Accepted',
      priority: 'High',
      requirementIds: ['FR-01'],
    },
    {
      id: 'TC-02',
      feature: 'Triage Queue',
      technique: 'Decision Table',
      input: 'urgency = 5, chestPain = true',
      expectedResult: 'Immediate Red Queue',
      priority: 'Medium',
      requirementIds: ['FR-04'],
    },
  ];

  const filtered = filterTestCases(cases, {
    feature: 'Appointment Booking',
    technique: 'Boundary Value Analysis',
    priority: 'High',
    search: '15 min',
  });

  assert.equal(filtered.length, 1);
  assert.equal(filtered[0].id, 'TC-01');

  const counts = countTechniques(cases);
  assert.equal(counts['Boundary Value Analysis'], 1);
  assert.equal(counts['Decision Table'], 1);
});

test('summarizeRtmCoverage identifies uncovered requirements accurately', () => {
  const rows: RequirementTraceRow[] = [
    {
      reqId: 'FR-01',
      description: 'Slot booking',
      feature: 'Booking',
      linkedTestCaseIds: ['TC-01', 'TC-02'],
      linkedAcIds: ['AC-01'],
      notes: 'Covered',
    },
    {
      reqId: 'FR-10',
      description: 'CSV export',
      feature: 'Reporting',
      linkedTestCaseIds: [],
      linkedAcIds: [],
      notes: 'Gap identified before coding',
    },
  ];

  const summary = summarizeRtmCoverage(rows);
  assert.equal(summary.totalRequirements, 2);
  assert.equal(summary.coveredRequirements, 1);
  assert.equal(summary.coveragePercent, 50);
  assert.equal(summary.uncoveredRequirements.length, 1);
  assert.equal(summary.uncoveredRequirements[0].reqId, 'FR-10');
});
