import { useEffect, useState } from 'react';
import { Activity, FileCode2, FlaskConical, Printer } from 'lucide-react';
import { ProjectProfile } from './types/report';
import { DEFAULT_PROJECT_PROFILE } from './data/defaultProfile';
import { Assignment2Report } from './components/Assignment2Report';
import { Assignment3Report } from './components/Assignment3Report';
import { ProjectProfileModal } from './components/ProjectProfileModal';
import { ClinicSyncApp } from './components/clinic/ClinicSyncApp';
import {
  WorkspaceId,
  getWorkspaceDocumentTitle,
  resolveWorkspaceFromUrl,
} from './utils/workspaceRouting';

const STORAGE_KEY = 'pulsecare_project_profile_v3';

export default function App() {
  const [workspace, setWorkspace] = useState<WorkspaceId>(() =>
    resolveWorkspaceFromUrl(window.location.pathname, window.location.search)
  );
  const [profileModalOpen, setProfileModalOpen] = useState<boolean>(false);
  const [profile, setProfile] = useState<ProjectProfile>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) {
        return JSON.parse(saved) as ProjectProfile;
      }
    } catch {
      // Fallback to default if storage is unavailable
    }
    return DEFAULT_PROJECT_PROFILE;
  });

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(profile));
    } catch {
      // Ignore storage write failures
    }
  }, [profile]);

  useEffect(() => {
    document.title = getWorkspaceDocumentTitle(workspace, profile.projectName);
  }, [workspace, profile.projectName]);

  useEffect(() => {
    const handlePopState = () => {
      setWorkspace(resolveWorkspaceFromUrl(window.location.pathname, window.location.search));
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  const handlePrint = () => {
    window.print();
  };

  return (
    <div className="min-h-screen bg-[#F4F7FB] text-[#0F172A]">
      {/* Completely Separated Standalone Application Headers */}
      <header className="no-print sticky top-0 z-30 bg-white/95 backdrop-blur-sm border-b border-[#CBD5E1]">
        <div
          className={`h-1.5 ${
            workspace === 'assignment2'
              ? 'bg-gradient-to-r from-[#1E3A8A] via-[#2563EB] to-[#0284C7]'
              : workspace === 'assignment3'
              ? 'bg-gradient-to-r from-[#4C1D95] via-[#7C3AED] to-[#0D9488]'
              : 'bg-gradient-to-r from-[#0D9488] via-[#2563EB] to-[#7C3AED]'
          }`}
        />

        {workspace === 'pulsecare' && (
          <div className="max-w-[1200px] mx-auto px-6 py-3 flex items-center justify-between gap-8">
            <a
              href="/"
              className="inline-flex items-center gap-2.5 text-lg font-display font-semibold tracking-tight text-[#0F172A] whitespace-nowrap shrink-0"
            >
              <span
                aria-hidden="true"
                className="w-7 h-7 inline-flex items-center justify-center bg-gradient-to-br from-[#0D9488] to-[#2563EB] text-white"
              >
                <Activity className="w-4 h-4" />
              </span>
              <span>{profile.projectName}</span>
            </a>

            <nav
              aria-label="Clinical portal sections"
              className="hidden md:flex items-center gap-6 text-sm font-medium text-[#475569]"
            >
              <a
                href="#opd-desk"
                className="hover:text-[#1D4ED8] transition-colors whitespace-nowrap shrink-0"
              >
                Role Desk
              </a>
              <a
                href="#opd-queue"
                className="hover:text-[#1D4ED8] transition-colors whitespace-nowrap shrink-0"
              >
                OPD Queue
              </a>
              <a
                href="#opd-records"
                className="hover:text-[#1D4ED8] transition-colors whitespace-nowrap shrink-0"
              >
                Prescriptions &amp; Audit
              </a>
            </nav>

            <div className="flex items-center shrink-0">
              <button
                type="button"
                onClick={() => setProfileModalOpen(true)}
                className="px-4 py-2 text-xs font-medium bg-[#0D9488] text-white hover:bg-[#0F766E] transition-colors whitespace-nowrap shrink-0"
              >
                Clinic Settings
              </button>
            </div>
          </div>
        )}

        {workspace === 'assignment2' && (
          <div className="max-w-[1200px] mx-auto px-6 py-3 flex items-center justify-between gap-8">
            <span className="inline-flex items-center gap-2 text-lg font-display font-semibold tracking-tight text-[#0F172A] whitespace-nowrap shrink-0">
              <FileCode2 className="w-4 h-4 text-[#2563EB] shrink-0" aria-hidden="true" />
              Assignment #2 · {profile.projectName}
            </span>

            <nav
              aria-label="Assignment 2 sections"
              className="hidden md:flex items-center gap-6 text-sm font-medium text-[#475569]"
            >
              <a
                href="#a2-part-a"
                className="hover:text-[#1D4ED8] transition-colors whitespace-nowrap shrink-0"
              >
                Architecture
              </a>
              <a
                href="#a2-part-b"
                className="hover:text-[#1D4ED8] transition-colors whitespace-nowrap shrink-0"
              >
                Design Patterns
              </a>
              <a
                href="#a2-part-c"
                className="hover:text-[#1D4ED8] transition-colors whitespace-nowrap shrink-0"
              >
                Playbook
              </a>
              <a
                href="#a2-part-d"
                className="hover:text-[#1D4ED8] transition-colors whitespace-nowrap shrink-0"
              >
                Trends
              </a>
            </nav>

            <div className="flex items-center shrink-0">
              <button
                type="button"
                onClick={handlePrint}
                className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium bg-[#2563EB] text-white hover:bg-[#1D4ED8] transition-colors whitespace-nowrap shrink-0"
              >
                <Printer className="w-3.5 h-3.5" aria-hidden="true" />
                Export Assignment #2 PDF
              </button>
            </div>
          </div>
        )}

        {workspace === 'assignment3' && (
          <div className="max-w-[1200px] mx-auto px-6 py-3 flex items-center justify-between gap-8">
            <span className="inline-flex items-center gap-2 text-lg font-display font-semibold tracking-tight text-[#0F172A] whitespace-nowrap shrink-0">
              <FlaskConical className="w-4 h-4 text-[#7C3AED] shrink-0" aria-hidden="true" />
              Assignment #3 · {profile.projectName}
            </span>

            <nav
              aria-label="Assignment 3 sections"
              className="hidden md:flex items-center gap-6 text-sm font-medium text-[#475569]"
            >
              <a
                href="#a3-part-a"
                className="hover:text-[#6D28D9] transition-colors whitespace-nowrap shrink-0"
              >
                Strategy &amp; Risks
              </a>
              <a
                href="#a3-part-b"
                className="hover:text-[#6D28D9] transition-colors whitespace-nowrap shrink-0"
              >
                V-Model
              </a>
              <a
                href="#a3-part-c"
                className="hover:text-[#6D28D9] transition-colors whitespace-nowrap shrink-0"
              >
                Test Cases &amp; RTM
              </a>
              <a
                href="#a3-part-d"
                className="hover:text-[#6D28D9] transition-colors whitespace-nowrap shrink-0"
              >
                Metrics
              </a>
            </nav>

            <div className="flex items-center shrink-0">
              <button
                type="button"
                onClick={handlePrint}
                className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium bg-[#7C3AED] text-white hover:bg-[#6D28D9] transition-colors whitespace-nowrap shrink-0"
              >
                <Printer className="w-3.5 h-3.5" aria-hidden="true" />
                Export Assignment #3 PDF
              </button>
            </div>
          </div>
        )}
      </header>

      <main className="max-w-[1160px] mx-auto px-4 sm:px-6 py-8 sm:py-10">
        {workspace === 'pulsecare' && (
          <ClinicSyncApp
            projectName={profile.projectName}
            onOpenProfileModal={() => setProfileModalOpen(true)}
          />
        )}
        {workspace === 'assignment2' && (
          <Assignment2Report
            profile={profile}
            onOpenProfileModal={() => setProfileModalOpen(true)}
          />
        )}
        {workspace === 'assignment3' && (
          <Assignment3Report
            profile={profile}
            onOpenProfileModal={() => setProfileModalOpen(true)}
          />
        )}
      </main>

      {workspace !== 'pulsecare' && (
        <footer className="no-print max-w-[1160px] mx-auto px-6 pb-10 pt-2 flex flex-wrap items-center justify-between gap-4 text-xs text-[#64748B]">
          <span>
            {profile.teamName} · {profile.courseName} ({profile.semester})
          </span>
          <button
            type="button"
            onClick={() => setProfileModalOpen(true)}
            className="text-[#1D4ED8] font-medium hover:underline"
          >
            Customize team &amp; project details
          </button>
        </footer>
      )}

      {profileModalOpen && (
        <ProjectProfileModal
          profile={profile}
          onSave={setProfile}
          onClose={() => setProfileModalOpen(false)}
        />
      )}
    </div>
  );
}
