import { PROJECTS } from "@/data";
import { ProjectsView } from "@/components/projects/ProjectsView";

export default function ProjectsPage() {
  return <ProjectsView projects={PROJECTS} />;
}
