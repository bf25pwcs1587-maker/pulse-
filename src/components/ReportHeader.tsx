import { ProjectProfile } from '../types/report';

interface ReportHeaderProps {
  assignmentCode: string;
  assignmentTitle: string;
  deliverableNote: string;
  profile: ProjectProfile;
  onOpenProfileModal: () => void;
}

export function ReportHeader({
  assignmentCode,
  assignmentTitle,
  deliverableNote,
  profile,
  onOpenProfileModal,
}: ReportHeaderProps) {
  const isA2 = assignmentCode.includes('2');
  return (
    <section className="border-b border-[#CBD5E1] pb-8 mb-10">
      <div
        className={`p-6 text-white mb-6 ${
          isA2
            ? 'bg-gradient-to-r from-[#1E3A8A] via-[#2563EB] to-[#0D9488]'
            : 'bg-gradient-to-r from-[#0F766E] via-[#0D9488] to-[#7C3AED]'
        }`}
      >
        <div className="flex flex-wrap items-center justify-between gap-4 text-xs font-mono uppercase tracking-widest text-[#DBEAFE]">
          <span>
            {profile.courseName} · {profile.semester} · {assignmentCode}
          </span>
          <button
            type="button"
            onClick={onOpenProfileModal}
            className="no-print bg-white/15 hover:bg-white/25 text-white border border-white/25 px-3 py-1 font-sans normal-case tracking-normal font-medium text-xs transition-colors"
          >
            Customize team &amp; project details
          </button>
        </div>

        <h1 className="text-3xl sm:text-4xl lg:text-[40px] font-semibold text-white leading-tight mt-4">
          {profile.projectName}: {assignmentTitle}
        </h1>
        <p className="text-base sm:text-lg text-[#E2E8F0] mt-3 max-w-3xl leading-relaxed">
          {profile.subtitle} — {deliverableNote}
        </p>
      </div>

      <dl className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 text-sm">
        <div className="bg-[#EFF6FF] border border-[#BFDBFE] p-4">
          <dt className="font-mono text-[11px] uppercase tracking-wider text-[#1D4ED8] font-semibold">
            Team Identity
          </dt>
          <dd className="font-medium text-[#0F172A] mt-1">{profile.teamName}</dd>
        </div>
        <div className="bg-[#F0FDFA] border border-[#99F6E4] p-4">
          <dt className="font-mono text-[11px] uppercase tracking-wider text-[#0F766E] font-semibold">
            Target Stack
          </dt>
          <dd className="font-medium text-[#0F172A] mt-1">{profile.techStack}</dd>
        </div>
        <div className="sm:col-span-2 bg-[#F5F3FF] border border-[#DDD6FE] p-4">
          <dt className="font-mono text-[11px] uppercase tracking-wider text-[#6D28D9] font-semibold">
            Team Members &amp; Presentation Ownership
          </dt>
          <dd className="text-[#334155] mt-1 leading-relaxed">
            {profile.members.map((m, idx) => (
              <span key={`${m.name}-${idx}`}>
                <strong className="font-semibold text-[#0F172A]">{m.name}</strong> (
                {m.rollNo ? `${m.rollNo} · ${m.role}` : m.role})
                {idx < profile.members.length - 1 ? ' · ' : ''}
              </span>
            ))}
          </dd>
        </div>
      </dl>
    </section>
  );
}
