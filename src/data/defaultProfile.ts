import { ProjectProfile } from '../types/report';

export const DEFAULT_PROJECT_PROFILE: ProjectProfile = {
  projectName: 'PulseCare OPD',
  subtitle: 'Outpatient Clinic Appointment, Nurse Triage & Digital Prescription Portal',
  courseName: 'CS-312 · Software Engineering',
  instructor: 'Department of Computer Science · UET Peshawar',
  semester: 'Fall 2026',
  teamName: 'Team Talha Mahmood (6 Members · UET Peshawar)',
  techStack: 'React 19 · TypeScript · Node.js/Express · PostgreSQL · Prisma · Redis',
  members: [
    { name: 'Talha Mahmood', rollNo: 'Leader', role: 'Team Leader & Lead Architect' },
    { name: 'Manzar Khan', rollNo: 'Member', role: 'Backend & Repository Engineering' },
    { name: 'Maryam Iqbal', rollNo: 'Member', role: 'Frontend & Accessibility' },
    { name: 'Hooria Bibi', rollNo: 'Member', role: 'QA Lead & Security Testing' },
    { name: 'Shifa', rollNo: 'Member', role: 'Database, Redis & DevOps' },
    { name: 'Anum', rollNo: 'Member', role: 'Requirements, RTM & UAT Lead' },
  ],
};
