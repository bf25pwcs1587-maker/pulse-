import { useState } from 'react';
import { LIFECYCLE_STAGES } from '../../data/assignment3Data';

export function VModelDiagram() {
  const [selectedStage, setSelectedStage] = useState<number>(1);
  const current =
    LIFECYCLE_STAGES.find((s) => s.stageNumber === selectedStage) ?? LIFECYCLE_STAGES[0];

  const leftNodes = [
    { num: 1, x: 40, y: 24, label: '1. Requirements (SRS)', test: 'Acceptance Testing (UAT)' },
    { num: 2, x: 86, y: 84, label: '2. Architecture & Design', test: 'System Testing (E2E/Load)' },
    { num: 3, x: 132, y: 144, label: '3. Integration Design', test: 'Integration & API Tests' },
    { num: 4, x: 185, y: 204, label: '4. Module Implementation', test: 'Unit & TDD Tests' },
  ];

  return (
    <div className="border border-[#E5E0D8] bg-white p-6 print-break-inside-avoid">
      <div className="flex flex-wrap items-baseline justify-between gap-4 border-b border-[#E5E0D8] pb-4 mb-5">
        <div>
          <p className="font-mono text-xs uppercase tracking-widest text-[#78716C]">
            Figure 3.1 · Shift-Left V-Model Mapping
          </p>
          <h3 className="text-xl font-semibold text-[#1C1917] mt-1">
            PulseCare OPD Development Stages Linked to Verification Levels
          </h3>
        </div>
        <span className="font-mono text-xs text-[#57534E]">
          Click any V-Model stage to inspect activities &amp; artifacts
        </span>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-8 overflow-x-auto">
          <svg
            viewBox="0 0 760 325"
            className="w-full min-w-[620px] h-auto select-none"
            role="img"
            aria-label="PulseCare OPD V-Model Diagram mapping development stages to testing levels"
          >
            <defs>
              <marker
                id="v-arrow"
                viewBox="0 0 10 10"
                refX="8"
                refY="5"
                markerWidth="6"
                markerHeight="6"
                orient="auto-start-reverse"
              >
                <path d="M 0 1 L 10 5 L 0 9 z" fill="#1E3A8A" />
              </marker>
            </defs>

            {/* Verification horizontal bridges */}
            {leftNodes.map((row) => {
              const rightX = 720 - row.x - 195;
              const isHighlighted =
                (row.num === 1 && (selectedStage === 1 || selectedStage === 6)) ||
                (row.num === 2 && (selectedStage === 2 || selectedStage === 5)) ||
                (row.num === 3 && selectedStage === 4) ||
                (row.num === 4 && selectedStage === 3);

              return (
                <g key={row.num}>
                  <line
                    x1={row.x + 195}
                    y1={row.y + 20}
                    x2={rightX}
                    y2={row.y + 20}
                    stroke={isHighlighted ? '#1E3A8A' : '#D6CEBE'}
                    strokeWidth={isHighlighted ? 2 : 1.2}
                    strokeDasharray="4 3"
                    markerEnd="url(#v-arrow)"
                  />
                  {/* Left Development Box */}
                  <g
                    onClick={() => setSelectedStage(row.num)}
                    className="cursor-pointer"
                    role="button"
                    tabIndex={0}
                    aria-label={`Select ${row.label}`}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') setSelectedStage(row.num);
                    }}
                  >
                    <rect
                      x={row.x}
                      y={row.y}
                      width="195"
                      height="40"
                      rx="3"
                      fill={isHighlighted ? '#EFF6FF' : '#FAF8F4'}
                      stroke={isHighlighted ? '#1E3A8A' : '#A8A29E'}
                      strokeWidth={isHighlighted ? 1.8 : 1.1}
                    />
                    <text x={row.x + 97} y={row.y + 24} textAnchor="middle" fontSize="11.5" fontWeight="600" fill="#1C1917">
                      {row.label}
                    </text>
                  </g>

                  {/* Right Testing Box */}
                  <g
                    onClick={() =>
                      setSelectedStage(
                        row.num === 1 ? 6 : row.num === 2 ? 5 : row.num === 3 ? 4 : 3
                      )
                    }
                    className="cursor-pointer"
                    role="button"
                    tabIndex={0}
                    aria-label={`Select ${row.test}`}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        setSelectedStage(
                          row.num === 1 ? 6 : row.num === 2 ? 5 : row.num === 3 ? 4 : 3
                        );
                      }
                    }}
                  >
                    <rect
                      x={rightX}
                      y={row.y}
                      width="195"
                      height="40"
                      rx="3"
                      fill={isHighlighted ? '#EFF6FF' : '#FFFFFF'}
                      stroke={isHighlighted ? '#1E3A8A' : '#A8A29E'}
                      strokeWidth={isHighlighted ? 1.8 : 1.1}
                    />
                    <text x={rightX + 97} y={row.y + 24} textAnchor="middle" fontSize="11.5" fontWeight="600" fill="#1C1917">
                      {row.test}
                    </text>
                  </g>
                </g>
              );
            })}

            {/* Bottom Vertex: Coding & Static Analysis + Stage 7 Maintenance */}
            <g
              onClick={() => setSelectedStage(3)}
              className="cursor-pointer"
              role="button"
              tabIndex={0}
              aria-label="Select Coding and Unit Implementation"
            >
              <rect
                x="285"
                y="262"
                width="190"
                height="44"
                rx="3"
                fill={selectedStage === 3 ? '#1E3A8A' : '#1C1917'}
              />
              <text x="380" y="282" textAnchor="middle" fontSize="11.5" fontWeight="600" fill="#FFFFFF">
                Code + TypeScript Strict
              </text>
              <text x="380" y="297" textAnchor="middle" fontSize="10" fill="#E5E0D8" fontFamily="IBM Plex Mono, monospace">
                ESLint · TDD Unit Suite
              </text>
            </g>

            {/* Stage 7 Deployment & Maintenance Crown */}
            <g
              onClick={() => setSelectedStage(7)}
              className="cursor-pointer"
              role="button"
              tabIndex={0}
              aria-label="Select Stage 7 Deployment and Maintenance"
            >
              <rect
                x="530"
                y="262"
                width="205"
                height="44"
                rx="3"
                fill={selectedStage === 7 ? '#EFF6FF' : '#FAF8F4'}
                stroke={selectedStage === 7 ? '#1E3A8A' : '#A8A29E'}
                strokeWidth={selectedStage === 7 ? 1.8 : 1.1}
              />
              <text x="632" y="282" textAnchor="middle" fontSize="11" fontWeight="600" fill="#1C1917">
                7. Deployment &amp; Smoke
              </text>
              <text x="632" y="297" textAnchor="middle" fontSize="10" fill="#57534E" fontFamily="IBM Plex Mono, monospace">
                Regression · Prod Logs
              </text>
            </g>
          </svg>
        </div>

        <div className="lg:col-span-4 border border-[#E5E0D8] bg-[#FAF8F4] p-5">
          <div className="flex flex-wrap gap-1.5 mb-4 no-print">
            {LIFECYCLE_STAGES.map((stage) => (
              <button
                key={stage.stageNumber}
                type="button"
                onClick={() => setSelectedStage(stage.stageNumber)}
                className={`px-2.5 py-1 text-xs font-mono transition-colors ${
                  selectedStage === stage.stageNumber
                    ? 'bg-[#1E3A8A] text-white'
                    : 'bg-white border border-[#D6CEBE] text-[#44403C] hover:border-[#1E3A8A]'
                }`}
              >
                S{stage.stageNumber}
              </button>
            ))}
          </div>

          <p className="font-mono text-xs uppercase tracking-wider text-[#1E3A8A]">
            Stage {current.stageNumber} · {current.vModelCounterpart}
          </p>
          <h4 className="text-lg font-semibold text-[#1C1917] mt-1">{current.stageName}</h4>
          <p className="font-mono text-xs text-[#57534E] mt-1">Owner: {current.owner}</p>
          <p className="text-sm text-[#44403C] leading-relaxed mt-3">
            <strong className="text-[#1C1917]">PulseCare OPD Example:</strong> {current.projectExample}
          </p>
          <p className="text-xs text-[#57534E] mt-3 pt-3 border-t border-[#E5E0D8]">
            <strong className="text-[#1C1917]">Output:</strong> {current.expectedOutput}
          </p>
        </div>
      </div>
    </div>
  );
}
