import { PlannerShell } from "@/components/planner-shell";
import { readPlannerFrontendSnapshot } from "@/lib/planner-frontend-integration/service";

export default async function HomePage(): Promise<React.ReactElement> {
  const initialSnapshot = await readPlannerFrontendSnapshot();
  return <PlannerShell initialSnapshot={initialSnapshot} />;
}
