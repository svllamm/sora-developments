import { Suspense } from "react";
import { notFound } from "next/navigation";
import { PROJECTS, getProjectBySlug } from "@/data";
import { ProjectDetailView } from "@/components/project/ProjectDetailView";

export function generateStaticParams() {
  return PROJECTS.map((project) => ({ slug: project.slug }));
}

async function ProjectDetailLoader({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const project = getProjectBySlug(slug);

  if (!project) {
    notFound();
  }

  return <ProjectDetailView project={project} />;
}

export default function ProjectDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  return (
    <Suspense fallback={null}>
      <ProjectDetailLoader params={params} />
    </Suspense>
  );
}
