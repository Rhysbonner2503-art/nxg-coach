import { NextRequest, NextResponse } from "next/server";
import { APP_NAME, Forbidden, NotFound, mockHealthSample } from "@coach/shared";
import { ValidationError, addFoodLog, applyHealthSample, buildClientHome, clientCheckin, clientMealPlan, clientProgramme, clientSupplements, cycleBundle, deleteAccount, demoLogin, exportClient, foodByBarcode, foodLogs, guideFor, hydrationFor, issueAuthToken, listFaqs, listFoods, listKnowledge, logDrink, logWorkout, login, logout, markNotificationRead, mealSchedule, notificationsFor, recentDaily, recordMedia, recoveryFor, saveBottle, saveCycle, saveDeviceToken, saveMealSchedule, seededToday, sendMessage, sessionFromToken, setGuide, setOuraConnection, signupClient, submitCheckin, threadMessages, undoDrink, upsertDaily, getDatabase, } from "@coach/db";
import { putObject, sendEmail } from "@/lib/integrations";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
function corsHeaders(req: NextRequest): Record<string, string> {
    const origin = req.headers.get("origin");
    const sameHost = origin === req.nextUrl.origin;
    const localPhone = origin === "http://localhost:8081" || origin === "http://127.0.0.1:8081";
    const headers: Record<string, string> = {
        "Access-Control-Allow-Headers": "Authorization, Content-Type",
        "Access-Control-Allow-Methods": "GET, POST, DELETE, OPTIONS",
        Vary: "Origin",
    };
    if (origin && (sameHost || localPhone))
        headers["Access-Control-Allow-Origin"] = origin;
    return headers;
}
function json(req: NextRequest, body: unknown, status = 200) {
    return NextResponse.json(body, { status, headers: corsHeaders(req) });
}
async function readBody(req: NextRequest) {
    if (req.headers.get("content-length") === "0")
        return {};
    try {
        return await req.json();
    }
    catch {
        return {};
    }
}
export function OPTIONS(req: NextRequest) {
    return new NextResponse(null, { status: 204, headers: corsHeaders(req) });
}
async function handle(method: string, req: NextRequest, path: string[]) {
    const route = path.join("/");
    const db = await getDatabase();
    const token = (req.headers.get("authorization") ?? "").replace(/^Bearer\s+/i, "");
    const actor = token ? await sessionFromToken(db, token) : null;
    const url = new URL(req.url);
    if (method === "GET" && route === "health") {
        return json(req, { ok: true, app: APP_NAME, backend: process.env.NEXT_PUBLIC_SUPABASE_URL ? "supabase-configured" : "local" });
    }
    if (method === "POST" && route === "auth/login") {
        const body = await readBody(req);
        const result = await login(db, String(body.email ?? ""), String(body.password ?? ""));
        if (!result)
            return json(req, { error: "Email or password is wrong." }, 401);
        return json(req, { token: result.token, role: result.session.role, name: result.session.name, viewOnly: result.session.viewOnly });
    }
    if (method === "POST" && route === "auth/signup") {
        const body = await readBody(req);
        const result = await signupClient(db, {
            name: String(body.name ?? ""),
            email: String(body.email ?? ""),
            password: String(body.password ?? ""),
            consent: Boolean(body.consent),
        });
        if (!result)
            return json(req, { error: "Could not create the account." }, 400);
        await sendEmail("welcome", String(body.email ?? ""), result.session.name);
        return json(req, { token: result.token, role: result.session.role, name: result.session.name, viewOnly: false });
    }
    if (method === "POST" && (route === "auth/magic" || route === "auth/reset")) {
        const body = await readBody(req);
        const kind = route === "auth/magic" ? "magic" : "reset";
        const issued = await issueAuthToken(db, String(body.email ?? ""), kind);
        if (issued) {
            const link = `${url.origin}/login/${kind === "magic" ? "magic" : "reset"}?token=${issued.token}`;
            await sendEmail(kind === "magic" ? "magic_link" : "password_reset", issued.email, issued.name, link);
        }
        return json(req, { ok: true });
    }
    if (method === "POST" && route === "auth/demo") {
        const body = await readBody(req);
        const result = await demoLogin(db, String(body.email ?? ""));
        if (!result || result.session.role !== "client")
            return json(req, { error: "Demo sign-in is off." }, 403);
        return json(req, { token: result.token, role: result.session.role, name: result.session.name, viewOnly: false });
    }
    if (!actor)
        return json(req, { error: "Sign in required." }, 401);
    if (method === "POST" && route === "auth/logout") {
        if (token)
            await logout(db, token);
        return json(req, { ok: true });
    }
    if (method === "GET" && route === "me") {
        return json(req, { id: actor.id, name: actor.name, role: actor.role, viewOnly: actor.viewOnly, clientId: actor.clientId });
    }
    if (actor.role !== "client" || !actor.clientId)
        return json(req, { error: "This is the client API." }, 403);
    if (method === "GET" && route === "client/home")
        return json(req, await buildClientHome(db, actor));
    if (method === "GET" && route === "client/plan")
        return json(req, await clientMealPlan(db, actor));
    if (method === "GET" && route === "client/programme")
        return json(req, await clientProgramme(db, actor));
    if (method === "GET" && route === "client/supplements")
        return json(req, await clientSupplements(db, actor));
    if (method === "GET" && route === "client/checkin")
        return json(req, await clientCheckin(db, actor));
    if (method === "POST" && route === "client/checkin") {
        const body = await readBody(req);
        const photos = Array.isArray(body.photos) ? body.photos : [];
        for (const photo of photos) {
            if (photo?.imageData && String(photo.imageData).length > 1500000) {
                throw new ValidationError("That photo is too large. Try again a little further from the camera.");
            }
            if (photo?.svg && String(photo.svg).length > 20000) {
                throw new ValidationError("That pose guide is too large.");
            }
        }
        const id = await submitCheckin(db, actor, { answers: body.answers ?? {}, photos });
        for (const photo of photos) {
            const data = String(photo?.imageData ?? "");
            if (!data.startsWith("data:image/")) continue;
            const mime = data.slice(5, data.indexOf(";")) || "image/jpeg";
            const bytes = Buffer.from(data.slice(data.indexOf(",") + 1), "base64");
            if (bytes.length === 0 || bytes.length > 1_500_000) continue;
            const saved = await recordMedia(db, actor, {
                clientId: actor.clientId,
                checkinId: id,
                kind: "photo",
                pose: String(photo.pose ?? ""),
                purpose: "check-in",
                mime,
                bytes: bytes.length,
            });
            await putObject(saved.key, bytes, mime);
        }
        return json(req, { id });
    }
    if (method === "GET" && route === "client/daily")
        return json(req, await recentDaily(db, actor));
    if (method === "POST" && route === "client/daily") {
        const body = await readBody(req);
        await upsertDaily(db, actor, body);
        return json(req, { ok: true });
    }
    if (method === "POST" && route === "client/health") {
        const body = await readBody(req);
        const sample = body.mock === true
            ? mockHealthSample(String(body.date || "2026-12-16"))
            : {
                date: String(body.date ?? ""),
                steps: body.steps == null ? undefined : Number(body.steps),
                weightKg: body.weightKg == null ? undefined : Number(body.weightKg),
                sleepHours: body.sleepHours == null ? undefined : Number(body.sleepHours),
                restingHr: body.restingHr == null ? undefined : Number(body.restingHr),
                source: body.source === "health-connect" ? "health-connect" as const : body.source === "apple-health" ? "apple-health" as const : "mock" as const,
            };
        await applyHealthSample(db, actor, sample);
        return json(req, { ok: true, sample });
    }
    if (method === "POST" && route === "client/device") {
        const body = await readBody(req);
        await saveDeviceToken(db, actor, String(body.token ?? ""), String(body.platform ?? "unknown"));
        return json(req, { ok: true });
    }
    if (method === "POST" && route === "client/media") {
        const body = await readBody(req);
        const mime = String(body.mime ?? "");
        const raw = String(body.data ?? "");
        const bytes = Buffer.from(raw.replace(/^data:[^,]*,/, ""), "base64");
        const saved = await recordMedia(db, actor, {
            clientId: actor.clientId!,
            checkinId: body.checkinId ? String(body.checkinId) : null,
            kind: body.kind === "video" ? "video" : "photo",
            pose: body.pose ? String(body.pose) : null,
            purpose: String(body.purpose ?? "check-in"),
            mime,
            bytes: bytes.length,
        });
        await putObject(saved.key, bytes, mime);
        return json(req, { id: saved.id });
    }
    if (method === "GET" && route === "client/foods")
        return json(req, (await listFoods(db, url.searchParams.get("q") ?? "")).slice(0, 40));
    if (method === "GET" && route === "client/barcode")
        return json(req, await foodByBarcode(db, url.searchParams.get("code") ?? ""));
    if (method === "GET" && route === "client/food-log")
        return json(req, await foodLogs(db, actor, url.searchParams.get("date") ?? ""));
    if (method === "POST" && route === "client/food-log") {
        const body = await readBody(req);
        const totals = await addFoodLog(db, actor, { date: body.date, foodId: String(body.foodId), amount: Number(body.amount), mealName: body.mealName });
        return json(req, totals);
    }
    if (method === "POST" && route === "client/workout") {
        const body = await readBody(req);
        await logWorkout(db, actor, { workoutId: String(body.workoutId), sets: body.sets ?? [] });
        return json(req, { ok: true });
    }
    if (method === "GET" && route === "client/messages")
        return json(req, await threadMessages(db, actor, actor.clientId));
    if (method === "POST" && route === "client/messages") {
        const body = await readBody(req);
        await sendMessage(db, actor, actor.clientId, String(body.body ?? ""));
        return json(req, { ok: true });
    }
    if (method === "GET" && route === "client/notifications")
        return json(req, await notificationsFor(db, actor));
    if (method === "POST" && route === "client/notifications/read") {
        const body = await readBody(req);
        await markNotificationRead(db, actor, String(body.id ?? ""));
        return json(req, { ok: true });
    }
    if (method === "GET" && route === "client/faqs")
        return json(req, await listFaqs(db, actor, url.searchParams.get("q") ?? ""));
    if (method === "GET" && route === "client/cycle")
        return json(req, await cycleBundle(db, actor.clientId, await seededToday(db)));
    if (method === "POST" && route === "client/cycle") {
        const body = await readBody(req);
        await saveCycle(db, actor, actor.clientId, {
            optIn: Boolean(body.optIn),
            cycleLength: Number(body.cycleLength ?? 28),
            periodLength: Number(body.periodLength ?? 5),
            lastStart: String(body.lastStart ?? ""),
        });
        return json(req, { ok: true });
    }
    if (method === "GET" && route === "client/meals")
        return json(req, await mealSchedule(db, actor.clientId));
    if (method === "POST" && route === "client/meals") {
        const body = await readBody(req);
        await saveMealSchedule(db, actor, actor.clientId, {
            wake: String(body.wake ?? "08:00"),
            sleep: String(body.sleep ?? "23:00"),
            count: Number(body.count ?? 4),
        });
        return json(req, await mealSchedule(db, actor.clientId));
    }
    if (method === "POST" && route === "client/guide") {
        const body = await readBody(req);
        await setGuide(db, actor.id, "client", body.dismissed !== false);
        return json(req, await guideFor(db, actor.id));
    }
    if (method === "GET" && route === "client/hydration")
        return json(req, await hydrationFor(db, actor.clientId, await seededToday(db)));
    if (method === "POST" && route === "client/drinks") {
        const body = await readBody(req);
        const result = await logDrink(db, actor, { kind: String(body.kind ?? "water"), ml: Number(body.ml), electrolytes: Boolean(body.electrolytes) }, await seededToday(db));
        if ("error" in result) return json(req, result, 400);
        return json(req, result);
    }
    if (method === "POST" && route === "client/drinks/undo")
        return json(req, await undoDrink(db, actor, await seededToday(db)));
    if (method === "POST" && route === "client/bottle") {
        const body = await readBody(req);
        const result = await saveBottle(db, actor, Number(body.ml), await seededToday(db));
        if ("error" in result) return json(req, result, 400);
        return json(req, result);
    }
    if (method === "GET" && route === "client/recovery")
        return json(req, await recoveryFor(db, actor.clientId, await seededToday(db)));
    if (method === "POST" && route === "client/oura") {
        const body = await readBody(req);
        return json(req, await setOuraConnection(db, actor, body.connected !== false, await seededToday(db)));
    }
    if (method === "GET" && route === "client/knowledge")
        return json(req, await listKnowledge(db, url.searchParams.get("q") ?? "", url.searchParams.get("guide") ?? ""));
    if (method === "GET" && route === "client/export")
        return json(req, await exportClient(db, actor, actor.clientId));
    if (method === "DELETE" && route === "client/account") {
        await deleteAccount(db, actor);
        if (token)
            await logout(db, token);
        return json(req, { ok: true });
    }
    return json(req, { error: "No such API route." }, 404);
}
async function entry(method: string, req: NextRequest, ctx: {
    params: Promise<{
        path: string[];
    }>;
}) {
    try {
        const { path } = await ctx.params;
        return await handle(method, req, path);
    }
    catch (error) {
        if (error instanceof ValidationError)
            return json(req, { error: error.message }, 400);
        if (error instanceof Forbidden)
            return json(req, { error: error.message }, 403);
        if (error instanceof NotFound)
            return json(req, { error: error.message }, 404);
        console.error(error instanceof Error ? error.message : "request failed");
        return json(req, { error: "Something went wrong." }, 500);
    }
}
export async function GET(req: NextRequest, ctx: {
    params: Promise<{
        path: string[];
    }>;
}) {
    return await entry("GET", req, ctx);
}
export async function POST(req: NextRequest, ctx: {
    params: Promise<{
        path: string[];
    }>;
}) {
    return await entry("POST", req, ctx);
}
export async function DELETE(req: NextRequest, ctx: {
    params: Promise<{
        path: string[];
    }>;
}) {
    return await entry("DELETE", req, ctx);
}
