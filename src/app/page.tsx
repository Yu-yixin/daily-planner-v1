import { PlannerShell } from "@/components/planner-shell";
import { readAppState } from "@/lib/state/store";

export default async function HomePage(): Promise<React.ReactElement> {
  const initialState = await readAppState();
  return <PlannerShell initialState={initialState} />;
}
