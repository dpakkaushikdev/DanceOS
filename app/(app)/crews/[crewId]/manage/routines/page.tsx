import { RoutineForm } from "@/features/routines/components/RoutineForm";
import { RoutinesDesk } from "@/features/routines/components/RoutinesDesk";
import { requireLedCrew } from "@/features/crews/server/requireLedCrew";
import { findCrewRoutines } from "@/repositories/routines";

/** THE CREW'S ROUTINES DESK (money + routines re-cut R2, 6 Dec 2026, the user:
 *  "routines for crews and visible on their profiles") — behind the Routines tile
 *  on the crew's own home. `requireLedCrew` is the guard, as for Practice and
 *  Team: the crew's routines are its LEADER's to add, edit and remove, and the
 *  database says so again on every write (`save_routine`, `delete_routine`). The
 *  live ones are on the crew's profile for everybody.
 *
 *  ⚠ `?new=1` OPENS THE FORM AS A SHEET OVER THIS DESK, and the gate above has
 *  already run — the parameter asks and never authorises. */
export default async function CrewRoutinesPage({ params, searchParams }: { params: Promise<{ crewId: string }>; searchParams: Promise<{ new?: string }> }) {
  const { crewId } = await params;
  const { new: isNew } = await searchParams;
  const { supabase, userId, crew } = await requireLedCrew(crewId);
  const routines = await findCrewRoutines(supabase, crewId, true);
  return (
    <>
      <RoutinesDesk routines={routines.map((r) => ({ ...r, classes: 0, sessions: 0, students: 0 }))} crew={{ id: crew.id, name: crew.name }} />
      {isNew ? <RoutineForm userId={userId} sheet crew={{ id: crew.id, name: crew.name }} /> : null}
    </>
  );
}
