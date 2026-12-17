"use server";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { acceptPlanTotals, addExerciseToWorkout, addMealFood, addQuestion, addStackItem, applyBilling, applyStackTemplate, assignNutritionTemplate, assignProgrammeTemplate, clockOrLondon, copyCheckinQuestions, createViewAs, deleteFaq, deleteProtocol, deleteQuestion, importPack, issueAuthToken, login, logout, markThreadRead, moveFaq, removeMealFood, resetPassword, runAdaptiveNudges, runChase, runMealReminders, saveCycle, saveFaq, saveFeedbackClip, saveFeedbackDraft, saveMarker, saveMealSchedule, savePlan, saveProtocol, saveSettings, saveStackTemplate, seededToday, sendMessage, sendStructuredFeedback, setActivePhase, setAdaptivePaused, setGuide, updateClient, } from "@coach/db";
import { deliverAdaptiveNudges, deliverChase, deliverMealReminders, notifyClient, putObject, sendEmail, startCheckout, startPortal } from "@/lib/integrations";
import { database, requireCoach } from "@/lib/auth";
function refresh() {
    revalidatePath("/", "layout");
}
export async function loginAction(formData: FormData) {
    const result = await login(await database(), String(formData.get("email") ?? ""), String(formData.get("password") ?? ""));
    if (!result || result.session.role !== "coach")
        redirect("/login?error=1");
    const jar = await cookies();
    jar.set("coach_session", result.token, {
        httpOnly: true,
        sameSite: "lax",
        secure: process.env.NODE_ENV === "production",
        path: "/",
        maxAge: 60 * 60 * 24 * 30,
    });
    redirect("/clients");
}
export async function logoutAction() {
    const jar = await cookies();
    const token = jar.get("coach_session")?.value;
    if (token)
        await logout(await database(), token);
    jar.delete("coach_session");
    redirect("/login");
}
function feedbackInput(formData: FormData) {
    return {
        praise: String(formData.get("praise") ?? ""),
        points: String(formData.get("points") ?? ""),
        close: String(formData.get("close") ?? ""),
        loom: String(formData.get("loom") ?? ""),
    };
}
export async function feedbackDraftAction(formData: FormData) {
    const session = await requireCoach();
    const checkinId = String(formData.get("checkinId"));
    await saveFeedbackDraft(await database(), session, checkinId, feedbackInput(formData));
    refresh();
    redirect(`/clients/${String(formData.get("clientId"))}/check-ins/${checkinId}?draft=saved`);
}
export async function feedbackAction(formData: FormData) {
    const session = await requireCoach();
    const db = await database();
    const clientId = String(formData.get("clientId"));
    await sendStructuredFeedback(db, session, String(formData.get("checkinId")), feedbackInput(formData));
    await notifyClient(db, clientId, "feedback_ready", "feedback_ready");
    refresh();
}
export async function clipAction(formData: FormData) {
    const session = await requireCoach();
    const checkinId = String(formData.get("checkinId"));
    const clientId = String(formData.get("clientId"));
    const file = formData.get("clip");
    if (!(file instanceof File) || file.size === 0) redirect(`/clients/${clientId}/check-ins/${checkinId}`);
    const db = await database();
    const saved = await saveFeedbackClip(db, session, checkinId, file.type || "video/mp4", file.size);
    await putObject(saved.key, Buffer.from(await file.arrayBuffer()), file.type || "video/mp4");
    refresh();
    redirect(`/clients/${clientId}/check-ins/${checkinId}?clip=1`);
}
export async function markerAction(formData: FormData) {
    const session = await requireCoach();
    await saveMarker(await database(), session, {
        clientId: String(formData.get("clientId")),
        kind: String(formData.get("kind")),
        takenOn: String(formData.get("takenOn")),
        label: String(formData.get("label")),
        value: String(formData.get("value")),
        note: String(formData.get("note") ?? ""),
    });
    refresh();
}
export async function assignNutritionAction(formData: FormData) {
    const session = await requireCoach();
    await assignNutritionTemplate(await database(), session, String(formData.get("clientId")), String(formData.get("templateId")));
    refresh();
}
export async function assignProgrammeAction(formData: FormData) {
    const session = await requireCoach();
    await assignProgrammeTemplate(await database(), session, String(formData.get("clientId")), String(formData.get("templateId")));
    refresh();
}
export async function copyCheckinAction(formData: FormData) {
    const session = await requireCoach();
    await copyCheckinQuestions(await database(), session, String(formData.get("fromId")), String(formData.get("toId")));
    refresh();
}
export async function importAction(formData: FormData) {
    const session = await requireCoach();
    const file = formData.get("file");
    const text = file instanceof File ? await file.text() : String(file ?? "");
    const summary = await importPack(await database(), session, JSON.parse(text));
    redirect(`/import?clients=${summary.clients}&plans=${summary.mealPlans}&weights=${summary.weights}`);
}
export async function addFoodAction(formData: FormData) {
    const session = await requireCoach();
    await addMealFood(await database(), session, String(formData.get("mealId")), String(formData.get("foodId")), Number(formData.get("amount")));
    refresh();
}
export async function removeFoodAction(formData: FormData) {
    const session = await requireCoach();
    await removeMealFood(await database(), session, String(formData.get("lineId")));
    refresh();
}
export async function acceptTotalsAction(formData: FormData) {
    const session = await requireCoach();
    await acceptPlanTotals(await database(), session, String(formData.get("planId")));
    refresh();
}
export async function addExerciseAction(formData: FormData) {
    const session = await requireCoach();
    await addExerciseToWorkout(await database(), session, String(formData.get("workoutId")), String(formData.get("exerciseId")));
    refresh();
}
export async function messageAction(formData: FormData) {
    const session = await requireCoach();
    const db = await database();
    const clientId = String(formData.get("clientId"));
    const body = String(formData.get("body") ?? "");
    await sendMessage(db, session, clientId, body);
    await notifyClient(db, clientId, "coach_message", "coach_message", undefined, body);
    refresh();
}
export async function inviteAction(formData: FormData) {
    await requireCoach();
    const db = await database();
    const email = String(formData.get("email") ?? "");
    const issued = await issueAuthToken(db, email, "magic");
    if (issued) {
        const link = `${String(formData.get("origin") || "")}/login/magic?token=${issued.token}`;
        await sendEmail("invite", issued.email, issued.name, link);
    }
    redirect(`/clients/${String(formData.get("clientId"))}`);
}
export async function magicLinkAction(formData: FormData) {
    const db = await database();
    const email = String(formData.get("email") ?? "");
    const kind = formData.get("kind") === "reset" ? "reset" : "magic";
    const issued = await issueAuthToken(db, email, kind);
    if (issued) {
        const link = `${String(formData.get("origin") || "")}/login/${kind === "magic" ? "magic" : "reset"}?token=${issued.token}`;
        await sendEmail(kind === "magic" ? "magic_link" : "password_reset", issued.email, issued.name, link);
    }
    redirect("/login?sent=1");
}
export async function resetPasswordAction(formData: FormData) {
    await resetPassword(await database(), String(formData.get("token") ?? ""), String(formData.get("password") ?? ""));
    redirect("/login?reset=1");
}
export async function adaptiveNudgeAction(formData: FormData) {
    const session = await requireCoach();
    if (session.viewOnly) redirect("/check-ins/reminders");
    const db = await database();
    const today = await seededToday(db);
    const clock = clockOrLondon(String(formData.get("clock") ?? "12:30"));
    const result = await runAdaptiveNudges(db, today, clock);
    await deliverAdaptiveNudges(db, result.sent);
    redirect(`/check-ins/reminders?adaptive=${result.sent.length}&adaptiveHeld=${result.held}&adaptiveDuplicates=${result.duplicates.length}&clock=${clock}`);
}
export async function adaptivePauseAction(formData: FormData) {
    const session = await requireCoach();
    if (session.viewOnly) redirect("/check-ins/reminders");
    await setAdaptivePaused(await database(), session, String(formData.get("clientId")), formData.get("paused") === "on");
    redirect("/check-ins/reminders");
}
export async function chaseAction() {
    const session = await requireCoach();
    if (session.viewOnly) redirect("/check-ins/reminders");
    const db = await database();
    await deliverChase(db, await runChase(db));
    redirect("/check-ins/reminders?ran=1");
}
export async function planAction(formData: FormData) {
    const session = await requireCoach();
    const pounds = Number(formData.get("pounds"));
    await savePlan(await database(), session, {
        name: String(formData.get("name") ?? ""),
        amountPence: Math.round(pounds * 100),
        interval: formData.get("interval") === "year" ? "year" : "month",
    });
    redirect("/billing");
}
export async function checkoutAction(formData: FormData) {
    const session = await requireCoach();
    void session;
    const origin = String(formData.get("origin") ?? "");
    const result = await startCheckout({
        clientId: String(formData.get("clientId")),
        planName: String(formData.get("planName")),
        amountPence: Number(formData.get("amountPence")),
        interval: formData.get("interval") === "year" ? "year" : "month",
        origin,
    });
    redirect(result.url);
}
export async function portalAction(formData: FormData) {
    await requireCoach();
    const origin = String(formData.get("origin") ?? "");
    const result = await startPortal(String(formData.get("customerId") ?? ""), origin);
    redirect(result.url);
}
export async function mockPayAction(formData: FormData) {
    await requireCoach();
    await applyBilling(await database(), {
        type: "checkout.completed",
        clientId: String(formData.get("clientId")),
        planId: null,
        status: "active",
        customerId: "cus_test",
        subscriptionId: "sub_test",
    });
    redirect("/pay?result=ok");
}
export async function markReadAction(formData: FormData) {
    const session = await requireCoach();
    await markThreadRead(await database(), session, String(formData.get("clientId")));
    refresh();
}
export async function protocolAction(formData: FormData) {
    const session = await requireCoach();
    const id = String(formData.get("id") ?? "");
    await saveProtocol(await database(), session, {
        id: id || undefined,
        clientId: String(formData.get("clientId")),
        compound: String(formData.get("compound") ?? ""),
        dose: String(formData.get("dose") ?? ""),
        frequency: String(formData.get("frequency") ?? ""),
        startDate: String(formData.get("startDate") ?? ""),
        endDate: String(formData.get("endDate") ?? ""),
        notes: String(formData.get("notes") ?? ""),
        compoundId: String(formData.get("compoundId") ?? ""),
        unit: String(formData.get("unit") ?? ""),
    });
    refresh();
}
export async function deleteProtocolAction(formData: FormData) {
    const session = await requireCoach();
    await deleteProtocol(await database(), session, String(formData.get("id")));
    refresh();
}
export async function questionAction(formData: FormData) {
    const session = await requireCoach();
    await addQuestion(await database(), session, String(formData.get("templateId")), {
        section: String(formData.get("section") ?? "Extra"),
        label: String(formData.get("label") ?? ""),
        type: String(formData.get("type") ?? "text"),
    });
    refresh();
}
export async function deleteQuestionAction(formData: FormData) {
    const session = await requireCoach();
    await deleteQuestion(await database(), session, String(formData.get("questionId")));
    refresh();
}
export async function settingsAction(formData: FormData) {
    const session = await requireCoach();
    await saveSettings(await database(), session, {
        businessName: String(formData.get("businessName") ?? ""),
        checkinTime: String(formData.get("checkinTime") ?? "06:00"),
        reminder: String(formData.get("reminder") ?? "day_before"),
        missedAfter: Number(formData.get("missedAfter") ?? 2),
        silentAfter: Number(formData.get("silentAfter") ?? 14),
        privacyPolicyUrl: String(formData.get("privacyPolicyUrl") ?? ""),
        remindOverdueDays: Number(formData.get("remindOverdueDays") ?? 1),
    });
    refresh();
}
export async function clientSettingsAction(formData: FormData) {
    const session = await requireCoach();
    await updateClient(await database(), session, String(formData.get("clientId")), {
        status: String(formData.get("status") ?? "active"),
        tags: String(formData.get("tags") ?? ""),
        notes: String(formData.get("notes") ?? ""),
        targetSteps: Number(formData.get("targetSteps") ?? 8000),
        targetSleep: Number(formData.get("targetSleep") ?? 7.5),
        waterTarget: Math.round(Number(formData.get("waterLitres") ?? formData.get("waterTarget") ?? 4) * (formData.get("waterLitres") ? 1000 : 1)),
        countFluids: formData.get("countFluids") === "on",
        checkinWeekday: Number(formData.get("checkinWeekday") ?? 6),
        price: String(formData.get("price") ?? ""),
        schedule: String(formData.get("schedule") ?? "monthly"),
    });
    refresh();
}
export async function viewAsAction(formData: FormData) {
    const session = await requireCoach();
    const token = await createViewAs(await database(), session, String(formData.get("clientId")));
    redirect(`/phone/?viewAs=${encodeURIComponent(token)}`);
}
export async function cycleAction(formData: FormData) {
    const session = await requireCoach();
    const clientId = String(formData.get("clientId"));
    await saveCycle(await database(), session, clientId, {
        optIn: formData.get("optIn") === "on",
        cycleLength: Number(formData.get("cycleLength") ?? 28),
        periodLength: Number(formData.get("periodLength") ?? 5),
        lastStart: String(formData.get("lastStart") ?? ""),
    });
    redirect(`/clients/${clientId}/cycle`);
}
export async function mealScheduleAction(formData: FormData) {
    const session = await requireCoach();
    await saveMealSchedule(await database(), session, String(formData.get("clientId")), {
        wake: String(formData.get("wake") ?? "08:00"),
        sleep: String(formData.get("sleep") ?? "23:00"),
        count: Number(formData.get("count") ?? 4),
    });
    redirect("/check-ins/reminders");
}
export async function mealReminderAction(formData: FormData) {
    const session = await requireCoach();
    if (session.viewOnly) redirect("/check-ins/reminders");
    const db = await database();
    const today = await seededToday(db);
    const result = await runMealReminders(db, today, clockOrLondon(String(formData.get("clock") ?? "")));
    await deliverMealReminders(db, result.sent);
    redirect(`/check-ins/reminders?sent=${result.sent.length}&suppressed=${result.suppressed.length}&duplicates=${result.duplicates}`);
}
export async function stackAction(formData: FormData) {
    const session = await requireCoach();
    await addStackItem(await database(), session, {
        clientId: String(formData.get("clientId")),
        supplementId: String(formData.get("supplementId")),
        amount: String(formData.get("amount") ?? ""),
        timing: String(formData.get("timing") ?? ""),
        notes: String(formData.get("notes") ?? ""),
    });
    redirect(`/clients/${String(formData.get("clientId"))}/supplements`);
}
export async function stackTemplateAction(formData: FormData) {
    const session = await requireCoach();
    const db = await database();
    if (formData.get("mode") === "save") {
        await saveStackTemplate(db, session, { clientId: String(formData.get("clientId")), name: String(formData.get("name") ?? "") });
    } else {
        await applyStackTemplate(db, session, String(formData.get("clientId")), String(formData.get("templateId")));
    }
    redirect("/library/supplements");
}
export async function faqAction(formData: FormData) {
    const session = await requireCoach();
    await saveFaq(await database(), session, {
        id: String(formData.get("id") ?? "") || undefined,
        category: String(formData.get("category") ?? ""),
        question: String(formData.get("question") ?? ""),
        answer: String(formData.get("answer") ?? ""),
        published: formData.get("published") === "on",
    });
    redirect("/library/faqs");
}
export async function deleteFaqAction(formData: FormData) {
    const session = await requireCoach();
    await deleteFaq(await database(), session, String(formData.get("id")));
    redirect("/library/faqs");
}
export async function moveFaqAction(formData: FormData) {
    const session = await requireCoach();
    await moveFaq(await database(), session, String(formData.get("id")), formData.get("direction") === "down" ? 1 : -1);
    redirect("/library/faqs");
}
export async function guideAction(formData: FormData) {
    const session = await requireCoach();
    await setGuide(await database(), session.id, "coach", formData.get("dismissed") !== "0");
    redirect(String(formData.get("back") || "/clients"));
}
export async function phaseAction(formData: FormData) {
    const session = await requireCoach();
    await setActivePhase(await database(), session, String(formData.get("clientId")), String(formData.get("phaseId")));
    refresh();
}
