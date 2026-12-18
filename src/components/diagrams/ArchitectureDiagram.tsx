import { useState } from 'react';
import { ARCHITECTURE_NODES } from '../../data/assignment2Data';

export function ArchitectureDiagram() {
  const [selectedId, setSelectedId] = useState<string>('domain');
  const activeNode =
    ARCHITECTURE_NODES.find((node) => node.id === selectedId) ?? ARCHITECTURE_NODES[2];

  const isSelected = (id: string) => selectedId === id;

  return (
    <div className="border border-[#E5E0D8] bg-white p-6 print-break-inside-avoid">
      <div className="flex flex-wrap items-baseline justify-between gap-4 border-b border-[#E5E0D8] pb-4 mb-6">
        <div>
          <p className="font-mono text-xs uppercase tracking-widest text-[#78716C]">
            Figure 2.1 · High-Level System Architecture
          </p>
          <h3 className="text-xl font-semibold text-[#1C1917] mt-1">
            PulseCare OPD Modular Monolith &amp; Repository Topology
          </h3>
        </div>
        <span className="font-mono text-xs text-[#57534E]">
          Select any architectural node to inspect contract details
        </span>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-8 overflow-x-auto">
          <svg
            viewBox="0 0 760 440"
            className="w-full min-w-[620px] h-auto select-none"
            role="img"
            aria-label="PulseCare OPD Modular Monolith Architecture Diagram"
          >
            <defs>
              <marker
                id="arch-arrow"
                viewBox="0 0 10 10"
                refX="8"
                refY="5"
                markerWidth="6"
                markerHeight="6"
                orient="auto-start-reverse"
              >
                <path d="M 0 1 L 10 5 L 0 9 z" fill="#57534E" />
              </marker>
            </defs>

            {/* Tier 1: Client SPA */}
            <g
              onClick={() => setSelectedId('spa')}
              className="cursor-pointer"
              role="button"
              tabIndex={0}
              aria-label="Inspect React 19 Patient and Staff SPA"
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') setSelectedId('spa');
              }}
            >
              <rect
                x="180"
                y="16"
                width="400"
                height="58"
                rx="4"
                fill={isSelected('spa') ? '#EFF6FF' : '#FAF8F4'}
                stroke={isSelected('spa') ? '#1E3A8A' : '#A8A29E'}
                strokeWidth={isSelected('spa') ? 2 : 1.2}
              />
              <text x="380" y="38" textAnchor="middle" fontSize="13" fontWeight="600" fill="#1C1917">
                React 19 Patient, Nurse &amp; Doctor SPA
              </text>
              <text x="380" y="57" textAnchor="middle" fontSize="11" fill="#57534E" fontFamily="IBM Plex Mono, monospace">
                Booking Portal · Live Triage Queue · Prescription Pad
              </text>
            </g>

            {/* Arrow SPA -> Gateway */}
            <line
              x1="380"
              y1="74"
              x2="380"
              y2="104"
              stroke="#57534E"
              strokeWidth="1.5"
              markerEnd="url(#arch-arrow)"
            />
            <text x="392" y="93" fontSize="10" fill="#57534E" fontFamily="IBM Plex Mono, monospace">
              HTTPS / JSON + JWT Bearer
            </text>

            {/* Tier 2: Express Gateway & RBAC */}
            <g
              onClick={() => setSelectedId('gateway')}
              className="cursor-pointer"
              role="button"
              tabIndex={0}
              aria-label="Inspect Express API and RBAC Middleware"
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') setSelectedId('gateway');
              }}
            >
              <rect
                x="120"
                y="108"
                width="520"
                height="56"
                rx="4"
                fill={isSelected('gateway') ? '#EFF6FF' : '#FAF8F4'}
                stroke={isSelected('gateway') ? '#1E3A8A' : '#A8A29E'}
                strokeWidth={isSelected('gateway') ? 2 : 1.2}
              />
              <text x="380" y="130" textAnchor="middle" fontSize="13" fontWeight="600" fill="#1C1917">
                Express API &amp; RBAC Security Middleware
              </text>
              <text x="380" y="149" textAnchor="middle" fontSize="11" fill="#57534E" fontFamily="IBM Plex Mono, monospace">
                Zod DTO Validation · JWT Auth · Rate Limit · Pino Error Handler
              </text>
            </g>

            {/* Arrow Gateway -> Domain */}
            <line
              x1="380"
              y1="164"
              x2="380"
              y2="194"
              stroke="#57534E"
              strokeWidth="1.5"
              markerEnd="url(#arch-arrow)"
            />

            {/* Tier 3: Bounded Domain Modules */}
            <g
              onClick={() => setSelectedId('domain')}
              className="cursor-pointer"
              role="button"
              tabIndex={0}
              aria-label="Inspect Bounded Domain Modules"
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') setSelectedId('domain');
              }}
            >
              <rect
                x="40"
                y="198"
                width="680"
                height="94"
                rx="4"
                fill={isSelected('domain') ? '#EFF6FF' : '#FFFFFF'}
                stroke={isSelected('domain') ? '#1E3A8A' : '#A8A29E'}
                strokeWidth={isSelected('domain') ? 2 : 1.2}
              />
              <text x="58" y="218" fontSize="11" fontWeight="600" fill="#1E3A8A" fontFamily="IBM Plex Mono, monospace">
                MODULAR MONOLITH DOMAIN CORE (NO DIRECT SQL / HTTP COUPLING)
              </text>

              <rect x="58" y="230" width="150" height="46" rx="3" fill="#FAF8F4" stroke="#D6CEBE" />
              <text x="133" y="250" textAnchor="middle" fontSize="12" fontWeight="600" fill="#1C1917">
                Booking Module
              </text>
              <text x="133" y="266" textAnchor="middle" fontSize="10" fill="#57534E">
                AppointmentState
              </text>

              <rect x="222" y="230" width="150" height="46" rx="3" fill="#FAF8F4" stroke="#D6CEBE" />
              <text x="297" y="250" textAnchor="middle" fontSize="12" fontWeight="600" fill="#1C1917">
                Triage Module
              </text>
              <text x="297" y="266" textAnchor="middle" fontSize="10" fill="#57534E">
                Urgency Priority 1–5
              </text>

              <rect x="386" y="230" width="150" height="46" rx="3" fill="#FAF8F4" stroke="#D6CEBE" />
              <text x="461" y="250" textAnchor="middle" fontSize="12" fontWeight="600" fill="#1C1917">
                Prescription Module
              </text>
              <text x="461" y="266" textAnchor="middle" fontSize="10" fill="#57534E">
                Allergy Guard + Audit
              </text>

              <rect x="550" y="230" width="152" height="46" rx="3" fill="#FAF8F4" stroke="#D6CEBE" />
              <text x="626" y="250" textAnchor="middle" fontSize="12" fontWeight="600" fill="#1C1917">
                Billing &amp; Alerts
              </text>
              <text x="626" y="266" textAnchor="middle" fontSize="10" fill="#57534E">
                FeeStrategy + Factory
              </text>
            </g>

            {/* Arrows Domain -> Repositories / Adapters */}
            <line
              x1="230"
              y1="292"
              x2="230"
              y2="324"
              stroke="#57534E"
              strokeWidth="1.5"
              markerEnd="url(#arch-arrow)"
            />
            <line
              x1="540"
              y1="292"
              x2="540"
              y2="324"
              stroke="#57534E"
              strokeWidth="1.5"
              markerEnd="url(#arch-arrow)"
            />

            {/* Tier 4: Repository & Adapters */}
            <g
              onClick={() => setSelectedId('repo')}
              className="cursor-pointer"
              role="button"
              tabIndex={0}
              aria-label="Inspect Repository and External Adapters"
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') setSelectedId('repo');
              }}
            >
              <rect
                x="40"
                y="328"
                width="360"
                height="48"
                rx="4"
                fill={isSelected('repo') ? '#EFF6FF' : '#FAF8F4'}
                stroke={isSelected('repo') ? '#1E3A8A' : '#A8A29E'}
                strokeWidth={isSelected('repo') ? 2 : 1.2}
              />
              <text x="220" y="349" textAnchor="middle" fontSize="12" fontWeight="600" fill="#1C1917">
                Prisma Repositories &amp; DTO Mappers
              </text>
              <text x="220" y="366" textAnchor="middle" fontSize="10" fill="#57534E" fontFamily="IBM Plex Mono, monospace">
                IAppointmentRepo · IPatientRepo · RedisLockRepo
              </text>

              <rect
                x="420"
                y="328"
                width="300"
                height="48"
                rx="4"
                fill={isSelected('repo') ? '#EFF6FF' : '#FAF8F4'}
                stroke={isSelected('repo') ? '#1E3A8A' : '#A8A29E'}
                strokeWidth={isSelected('repo') ? 2 : 1.2}
              />
              <text x="570" y="349" textAnchor="middle" fontSize="12" fontWeight="600" fill="#1C1917">
                External Service Adapters
              </text>
              <text x="570" y="366" textAnchor="middle" fontSize="10" fill="#57534E" fontFamily="IBM Plex Mono, monospace">
                JazzCash · Stripe · Twilio SMS · SMTP
              </text>
            </g>

            {/* Arrow Repo -> Data */}
            <line
              x1="220"
              y1="376"
              x2="220"
              y2="394"
              stroke="#57534E"
              strokeWidth="1.5"
              markerEnd="url(#arch-arrow)"
            />

            {/* Tier 5: PostgreSQL & Redis */}
            <g
              onClick={() => setSelectedId('data')}
              className="cursor-pointer"
              role="button"
              tabIndex={0}
              aria-label="Inspect PostgreSQL and Redis Persistence Layer"
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') setSelectedId('data');
              }}
            >
              <rect
                x="40"
                y="396"
                width="410"
                height="36"
                rx="4"
                fill={isSelected('data') ? '#EFF6FF' : '#1C1917'}
                stroke={isSelected('data') ? '#1E3A8A' : '#1C1917'}
                strokeWidth={isSelected('data') ? 2 : 1.2}
              />
              <text
                x="245"
                y="418"
                textAnchor="middle"
                fontSize="11"
                fontWeight="600"
                fill={isSelected('data') ? '#1E3A8A' : '#FAF8F4'}
                fontFamily="IBM Plex Mono, monospace"
              >
                PostgreSQL 16 (ACID + Unique Index) · Redis 7 (Slot Locks)
              </text>
            </g>
          </svg>
        </div>

        {/* Interactive Node Inspector */}
        <div className="lg:col-span-4 border border-[#E5E0D8] bg-[#FAF8F4] p-5">
          <div className="flex flex-wrap gap-1.5 mb-4 no-print">
            {ARCHITECTURE_NODES.map((node) => (
              <button
                key={node.id}
                type="button"
                onClick={() => setSelectedId(node.id)}
                className={`px-2.5 py-1 text-xs font-medium whitespace-nowrap transition-colors ${
                  selectedId === node.id
                    ? 'bg-[#1E3A8A] text-white'
                    : 'bg-white border border-[#D6CEBE] text-[#44403C] hover:border-[#1E3A8A]'
                }`}
              >
                {node.id.toUpperCase()}
              </button>
            ))}
          </div>

          <p className="font-mono text-xs uppercase tracking-wider text-[#1E3A8A]">
            {activeNode.layer}
          </p>
          <h4 className="text-lg font-semibold text-[#1C1917] mt-1">{activeNode.title}</h4>
          <p className="font-mono text-xs text-[#57534E] mt-1">
            Protocol: {activeNode.protocol}
          </p>
          <p className="text-sm text-[#44403C] leading-relaxed mt-3">
            {activeNode.responsibility}
          </p>
          <div className="mt-4 pt-3 border-t border-[#E5E0D8]">
            <p className="font-mono text-[11px] uppercase tracking-wider text-[#78716C]">
              Key Stack Elements
            </p>
            <p className="text-xs font-mono text-[#1C1917] mt-1">
              {activeNode.technologies.join(' · ')}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
