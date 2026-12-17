import { getProgramme, listExercises } from "@coach/db";
import { ProgrammeBuilder } from "@/components/builders";
import { database, requireCoach } from "@/lib/auth";
export default async function TrainingTemplatePage({ params }: {
    params: Promise<{
        id: string;
    }>;
}) {
    const { id } = await params;
    const session = await requireCoach();
    const db = await database();
    return <ProgrammeBuilder programme={await getProgramme(db, session, id)} exercises={await listExercises(db)}/>;
}
