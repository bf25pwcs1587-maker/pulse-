export function AppointmentStateDiagram() {
  return (
    <div className="border border-[#E5E0D8] bg-white p-6 print-break-inside-avoid">
      <div className="flex flex-wrap items-baseline justify-between gap-4 border-b border-[#E5E0D8] pb-4 mb-5">
        <div>
          <p className="font-mono text-xs uppercase tracking-widest text-[#78716C]">
            Figure 3.2 · State Transition Specification (TC-13 to TC-15)
          </p>
          <h3 className="text-xl font-semibold text-[#1C1917] mt-1">
            AppointmentLifecycleState Machine &amp; Invalid Transition Guard
          </h3>
        </div>
        <span className="font-mono text-xs text-[#57534E]">
          Pre-code source for State Transition Test Cases
        </span>
      </div>

      <div className="overflow-x-auto">
        <svg
          viewBox="0 0 760 220"
          className="w-full min-w-[620px] h-auto"
          role="img"
          aria-label="Appointment State Transition Diagram"
        >
          <defs>
            <marker
              id="st-arrow"
              viewBox="0 0 10 10"
              refX="8"
              refY="5"
              markerWidth="6"
              markerHeight="6"
              orient="auto-start-reverse"
            >
              <path d="M 0 1 L 10 5 L 0 9 z" fill="#1E3A8A" />
            </marker>
            <marker
              id="st-err"
              viewBox="0 0 10 10"
              refX="8"
              refY="5"
              markerWidth="6"
              markerHeight="6"
              orient="auto-start-reverse"
            >
              <path d="M 0 1 L 10 5 L 0 9 z" fill="#991B1B" />
            </marker>
          </defs>

          {/* Initial node */}
          <circle cx="24" cy="64" r="7" fill="#1C1917" />
          <line x1="31" y1="64" x2="62" y2="64" stroke="#1E3A8A" strokeWidth="1.4" markerEnd="url(#st-arrow)" />

          {/* States */}
          <rect x="65" y="42" width="112" height="44" rx="18" fill="#FAF8F4" stroke="#1E3A8A" strokeWidth="1.4" />
          <text x="121" y="68" textAnchor="middle" fontSize="12" fontWeight="600" fill="#1C1917">
            Requested
          </text>

          <line x1="177" y1="64" x2="232" y2="64" stroke="#1E3A8A" strokeWidth="1.4" markerEnd="url(#st-arrow)" />
          <text x="204" y="56" textAnchor="middle" fontSize="9.5" fill="#57534E" fontFamily="IBM Plex Mono, monospace">
            confirm()
          </text>

          <rect x="235" y="42" width="112" height="44" rx="18" fill="#EFF6FF" stroke="#1E3A8A" strokeWidth="1.6" />
          <text x="291" y="68" textAnchor="middle" fontSize="12" fontWeight="600" fill="#1C1917">
            Confirmed
          </text>

          <line x1="347" y1="64" x2="407" y2="64" stroke="#1E3A8A" strokeWidth="1.4" markerEnd="url(#st-arrow)" />
          <text x="377" y="56" textAnchor="middle" fontSize="9.5" fill="#57534E" fontFamily="IBM Plex Mono, monospace">
            checkIn()
          </text>

          <rect x="410" y="42" width="112" height="44" rx="18" fill="#FAF8F4" stroke="#1E3A8A" strokeWidth="1.4" />
          <text x="466" y="68" textAnchor="middle" fontSize="12" fontWeight="600" fill="#1C1917">
            CheckedIn
          </text>

          <line x1="522" y1="64" x2="587" y2="64" stroke="#1E3A8A" strokeWidth="1.4" markerEnd="url(#st-arrow)" />
          <text x="554" y="56" textAnchor="middle" fontSize="9.5" fill="#57534E" fontFamily="IBM Plex Mono, monospace">
            complete()
          </text>

          <rect x="590" y="42" width="122" height="44" rx="18" fill="#ECFDF5" stroke="#14532D" strokeWidth="1.5" />
          <text x="651" y="68" textAnchor="middle" fontSize="12" fontWeight="600" fill="#14532D">
            Completed
          </text>

          {/* Cancelled branch */}
          <path d="M 121 86 L 121 164 L 232 164" fill="none" stroke="#1E3A8A" strokeWidth="1.3" markerEnd="url(#st-arrow)" />
          <line x1="291" y1="86" x2="291" y2="138" stroke="#1E3A8A" strokeWidth="1.3" markerEnd="url(#st-arrow)" />
          <text x="302" y="118" fontSize="9.5" fill="#57534E" fontFamily="IBM Plex Mono, monospace">
            cancel() [release lock]
          </text>

          <rect x="235" y="142" width="116" height="44" rx="18" fill="#FEF2F2" stroke="#991B1B" strokeWidth="1.4" />
          <text x="293" y="168" textAnchor="middle" fontSize="12" fontWeight="600" fill="#991B1B">
            Cancelled
          </text>

          {/* Forbidden transition */}
          <path d="M 351 164 L 466 164 L 466 89" fill="none" stroke="#991B1B" strokeWidth="1.3" strokeDasharray="4 3" markerEnd="url(#st-err)" />
          <text x="415" y="156" textAnchor="middle" fontSize="9.5" fontWeight="600" fill="#991B1B" fontFamily="IBM Plex Mono, monospace">
            TC-15: checkIn() -&gt; 409 Forbidden
          </text>

          {/* NoShow branch */}
          <path d="M 326 86 L 560 120 L 588 142" fill="none" stroke="#57534E" strokeWidth="1.2" markerEnd="url(#st-arrow)" />
          <rect x="590" y="142" width="122" height="44" rx="18" fill="#FAF8F4" stroke="#78716C" strokeWidth="1.3" />
          <text x="651" y="168" textAnchor="middle" fontSize="12" fontWeight="600" fill="#44403C">
            NoShow
          </text>
          <text x="485" y="106" fontSize="9.5" fill="#57534E" fontFamily="IBM Plex Mono, monospace">
            slot + 20m grace
          </text>
        </svg>
      </div>
    </div>
  );
}
