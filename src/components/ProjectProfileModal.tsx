import { FormEvent, useState } from 'react';
import { X } from 'lucide-react';
import { ProjectProfile, TeamMember } from '../types/report';
import { DEFAULT_PROJECT_PROFILE } from '../data/defaultProfile';

interface ProjectProfileModalProps {
  profile: ProjectProfile;
  onSave: (next: ProjectProfile) => void;
  onClose: () => void;
}

export function ProjectProfileModal({ profile, onSave, onClose }: ProjectProfileModalProps) {
  const [draft, setDraft] = useState<ProjectProfile>(profile);
  const [error, setError] = useState<string>('');

  const handleMemberChange = (index: number, field: keyof TeamMember, value: string) => {
    setDraft((prev) => ({
      ...prev,
      members: prev.members.map((m, idx) => (idx === index ? { ...m, [field]: value } : m)),
    }));
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!draft.projectName.trim() || !draft.teamName.trim()) {
      setError('Project name and team name are required.');
      return;
    }
    if (draft.members.some((m) => !m.name.trim())) {
      setError('Every team member must have a name.');
      return;
    }
    setError('');
    onSave(draft);
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4 no-print"
      role="dialog"
      aria-modal="true"
      aria-labelledby="profile-modal-title"
    >
      <div className="bg-white border border-[#D6CEBE] w-full max-w-2xl max-h-[90vh] overflow-y-auto p-6">
        <div className="flex items-center justify-between border-b border-[#E5E0D8] pb-4 mb-5">
          <div>
            <p className="font-mono text-xs uppercase tracking-wider text-[#78716C]">
              Submission Cover Metadata
            </p>
            <h2 id="profile-modal-title" className="text-xl font-semibold text-[#1C1917] mt-0.5">
              Customize Team &amp; Project Details
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close team customization dialog"
            className="p-2 text-[#57534E] hover:text-[#1C1917]"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="projectName" className="block text-xs font-medium text-[#44403C] mb-1">
                Project Title
              </label>
              <input
                id="projectName"
                type="text"
                value={draft.projectName}
                onChange={(e) => setDraft({ ...draft, projectName: e.target.value })}
                className="w-full border border-[#D6CEBE] px-3 py-2 text-sm text-[#1C1917] focus:outline-none focus:border-[#1E3A8A]"
              />
            </div>
            <div>
              <label htmlFor="teamName" className="block text-xs font-medium text-[#44403C] mb-1">
                Team Name / Group
              </label>
              <input
                id="teamName"
                type="text"
                value={draft.teamName}
                onChange={(e) => setDraft({ ...draft, teamName: e.target.value })}
                className="w-full border border-[#D6CEBE] px-3 py-2 text-sm text-[#1C1917] focus:outline-none focus:border-[#1E3A8A]"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="courseName" className="block text-xs font-medium text-[#44403C] mb-1">
                Course Code &amp; Title
              </label>
              <input
                id="courseName"
                type="text"
                value={draft.courseName}
                onChange={(e) => setDraft({ ...draft, courseName: e.target.value })}
                className="w-full border border-[#D6CEBE] px-3 py-2 text-sm text-[#1C1917] focus:outline-none focus:border-[#1E3A8A]"
              />
            </div>
            <div>
              <label htmlFor="semester" className="block text-xs font-medium text-[#44403C] mb-1">
                Term / Semester
              </label>
              <input
                id="semester"
                type="text"
                value={draft.semester}
                onChange={(e) => setDraft({ ...draft, semester: e.target.value })}
                className="w-full border border-[#D6CEBE] px-3 py-2 text-sm text-[#1C1917] focus:outline-none focus:border-[#1E3A8A]"
              />
            </div>
          </div>

          <div>
            <label htmlFor="subtitle" className="block text-xs font-medium text-[#44403C] mb-1">
              Project Domain Subtitle
            </label>
            <input
              id="subtitle"
              type="text"
              value={draft.subtitle}
              onChange={(e) => setDraft({ ...draft, subtitle: e.target.value })}
              className="w-full border border-[#D6CEBE] px-3 py-2 text-sm text-[#1C1917] focus:outline-none focus:border-[#1E3A8A]"
            />
          </div>

          <div className="pt-2">
            <p className="text-xs font-medium text-[#44403C] mb-2">
              Team Roster ({draft.members.length} Members)
            </p>
            <div className="space-y-2.5">
              {draft.members.map((member, index) => (
                <div key={index} className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  <input
                    type="text"
                    aria-label={`Member ${index + 1} name`}
                    placeholder="Full Name"
                    value={member.name}
                    onChange={(e) => handleMemberChange(index, 'name', e.target.value)}
                    className="border border-[#D6CEBE] px-3 py-1.5 text-sm text-[#1C1917]"
                  />
                  <input
                    type="text"
                    aria-label={`Member ${index + 1} roll number`}
                    placeholder="Roll Number"
                    value={member.rollNo}
                    onChange={(e) => handleMemberChange(index, 'rollNo', e.target.value)}
                    className="border border-[#D6CEBE] px-3 py-1.5 text-sm font-mono text-[#1C1917]"
                  />
                  <input
                    type="text"
                    aria-label={`Member ${index + 1} role`}
                    placeholder="Role"
                    value={member.role}
                    onChange={(e) => handleMemberChange(index, 'role', e.target.value)}
                    className="border border-[#D6CEBE] px-3 py-1.5 text-sm text-[#1C1917]"
                  />
                </div>
              ))}
            </div>
          </div>

          {error && (
            <p className="text-xs font-medium text-[#991B1B]" role="alert">
              {error}
            </p>
          )}

          <div className="flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-[#E5E0D8]">
            <button
              type="button"
              onClick={() => setDraft(DEFAULT_PROJECT_PROFILE)}
              className="px-3 py-2 text-xs font-medium text-[#57534E] border border-[#D6CEBE] hover:text-[#1C1917]"
            >
              Reset Defaults
            </button>
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 text-xs font-medium text-[#44403C] border border-[#D6CEBE]"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-2 text-xs font-medium bg-[#1E3A8A] text-white hover:bg-[#1E40AF]"
              >
                Save Changes
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
