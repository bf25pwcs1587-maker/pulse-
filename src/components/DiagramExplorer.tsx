import { ArchitectureDiagram } from './diagrams/ArchitectureDiagram';
import { UmlPatternGallery } from './diagrams/UmlClassDiagrams';
import { VModelDiagram } from './diagrams/VModelDiagram';
import { AppointmentStateDiagram } from './diagrams/AppointmentStateDiagram';

export function DiagramExplorer() {
  return (
    <div className="space-y-8">
      <div className="bg-white border border-[#CBD5E1] border-t-4 border-t-[#0D9488] p-6">
        <p className="font-mono text-xs uppercase tracking-widest text-[#0F766E] font-semibold">
          Visual Blueprints · Assignments 2 &amp; 3
        </p>
        <h1 className="text-3xl font-semibold text-[#0F172A] mt-2">
          PulseCare OPD Architecture, UML, V-Model &amp; State Diagrams
        </h1>
        <p className="text-sm text-[#475569] mt-2 max-w-3xl leading-relaxed">
          Interactive reference deck of every visual figure included in the two reports—designed so
          any team member can walk through component contracts, pattern participants, and lifecycle
          verification paths during the presentation.
        </p>
      </div>

      <ArchitectureDiagram />
      <UmlPatternGallery />
      <VModelDiagram />
      <AppointmentStateDiagram />
    </div>
  );
}
