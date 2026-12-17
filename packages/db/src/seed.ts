import { APP_NAME, CONSENT_VERSION, addDays, presentTotals, sumLines, weekdayMon0, type FoodValues, } from "@coach/shared";
import { loadFoods, type FoodInsert } from "./foods.js";
import { poseSvg, type Pose } from "./poses.js";
import { seedAdaptive } from "./nudges.js";
import { seedPhase2 } from "./phase2.js";
import { seedSprint } from "./sprint.js";
import { all, get, run, seedPasswordHash, type DB } from "./sql.js";
export const COACH_EMAIL = "rhys@demo.coachapp.test";
type Item = [
    string,
    number
];
type MealDef = {
    name: string;
    items: Item[];
};
type DayDef = {
    name: string;
    meals: MealDef[];
};
type Person = {
    id: string;
    name: string;
    email: string;
    status: "active" | "inactive";
    goal: string;
    sex: string;
    dob: string;
    startedDaysAgo: number;
    checkinWeekday: number;
    tags: string;
    price: number | null;
    schedule: string;
    steps: number;
    sleep: number;
    water: number;
    weightNow: number;
    weightStart: number;
    adherence: number;
    stopDays: number;
    silentDays: number;
    plan: "cut" | "growth" | "posing";
    programme: "physique" | "bikini";
    strength: number;
    posing: number;
    miss: number;
    current: "reviewed" | "submitted" | "due" | "overdue" | "none";
    dueOffset: number;
    lateDays: number;
    feedback: string;
    weightDisagree: boolean;
    phase: string;
    phaseWeek: number;
    phaseWeeks: number;
    nextPhase: string;
    notes: string;
};
type SetDef = {
    repsMin: number;
    repsMax: number;
    rest: number;
};
type ExDef = {
    id: string;
    sets: SetDef[];
};
type WorkoutDef = {
    name: string;
    weekday: number;
    exercises: ExDef[];
};
const QUESTIONS: {
    section: string;
    key: string;
    label: string;
    help: string;
    type: string;
    required: number;
    config: string;
}[] = [
    { section: "Body", key: "weight_kg", label: "Bodyweight this morning (kg)", help: "After the toilet, before food. One number.", type: "number", required: 1, config: JSON.stringify({ unit: "kg", min: 35, max: 250, step: 0.1 }) },
    { section: "Measurements", key: "waist", label: "Waist (cm)", help: "Every second week is enough.", type: "number", required: 0, config: JSON.stringify({ unit: "cm", measurement: true }) },
    { section: "Measurements", key: "hips", label: "Hips (cm)", help: "", type: "number", required: 0, config: JSON.stringify({ unit: "cm", measurement: true }) },
    { section: "Measurements", key: "chest", label: "Chest (cm)", help: "", type: "number", required: 0, config: JSON.stringify({ unit: "cm", measurement: true }) },
    { section: "Measurements", key: "glutes", label: "Glutes (cm)", help: "", type: "number", required: 0, config: JSON.stringify({ unit: "cm", measurement: true }) },
    { section: "Measurements", key: "thigh_left", label: "Left thigh (cm)", help: "", type: "number", required: 0, config: JSON.stringify({ unit: "cm", measurement: true }) },
    { section: "Measurements", key: "thigh_right", label: "Right thigh (cm)", help: "", type: "number", required: 0, config: JSON.stringify({ unit: "cm", measurement: true }) },
    { section: "Measurements", key: "arm_left", label: "Left arm (cm)", help: "", type: "number", required: 0, config: JSON.stringify({ unit: "cm", measurement: true }) },
    { section: "Measurements", key: "shoulders", label: "Shoulders (cm)", help: "", type: "number", required: 0, config: JSON.stringify({ unit: "cm", measurement: true }) },
    { section: "Nutrition", key: "days_on_calories", label: "Days you hit your calories (0–7)", help: "", type: "number", required: 1, config: JSON.stringify({ min: 0, max: 7 }) },
    { section: "Nutrition", key: "days_on_protein", label: "Days you hit your protein (0–7)", help: "", type: "number", required: 1, config: JSON.stringify({ min: 0, max: 7 }) },
    { section: "Nutrition", key: "hunger", label: "Hunger", help: "1 is barely hungry, 5 is starving.", type: "scale", required: 1, config: JSON.stringify({ min: 1, max: 5 }) },
    { section: "Nutrition", key: "off_plan", label: "Anything off plan?", help: "", type: "text", required: 0, config: "{}" },
    { section: "Training", key: "sessions", label: "Training sessions completed", help: "", type: "number", required: 1, config: JSON.stringify({ min: 0, max: 14 }) },
    { section: "Training", key: "training_feel", label: "How did training feel?", help: "1 is flat, 5 is strong.", type: "scale", required: 1, config: JSON.stringify({ min: 1, max: 5 }) },
    { section: "Training", key: "avg_steps", label: "Average daily steps", help: "A number, not a sentence.", type: "number", required: 1, config: JSON.stringify({ min: 0, max: 40000 }) },
    { section: "Training", key: "cardio_sessions", label: "Cardio sessions", help: "", type: "number", required: 1, config: JSON.stringify({ min: 0, max: 14 }) },
    { section: "Recovery", key: "sleep_hours", label: "Average sleep (hours)", help: "", type: "number", required: 1, config: JSON.stringify({ min: 0, max: 14, step: 0.1 }) },
    { section: "Recovery", key: "sleep_quality", label: "Sleep quality", help: "", type: "scale", required: 1, config: JSON.stringify({ min: 1, max: 5 }) },
    { section: "Recovery", key: "energy", label: "Energy", help: "", type: "scale", required: 1, config: JSON.stringify({ min: 1, max: 5 }) },
    { section: "Recovery", key: "stress", label: "Stress", help: "", type: "choice", required: 1, config: JSON.stringify({ options: ["Low", "OK", "High"] }) },
    { section: "Recovery", key: "soreness", label: "Muscle soreness", help: "1 is fresh, 5 is very sore.", type: "scale", required: 1, config: JSON.stringify({ min: 1, max: 5 }) },
    { section: "Recovery", key: "digestion", label: "Digestion", help: "", type: "scale", required: 1, config: JSON.stringify({ min: 1, max: 5 }) },
    { section: "Wrap-up", key: "win", label: "Biggest win this week", help: "", type: "text", required: 0, config: "{}" },
    { section: "Wrap-up", key: "struggle", label: "Biggest struggle, and anything you want to ask", help: "", type: "long_text", required: 0, config: JSON.stringify({ max: 1000 }) },
];
const EXERCISES: [
    string,
    string,
    string,
    string,
    string
][] = [
    ["ex_squat", "Back squat", "Quads", "Barbell", "Resistance"],
    ["ex_rdl", "Romanian deadlift", "Hamstrings", "Barbell", "Resistance"],
    ["ex_hip_thrust", "Hip thrust", "Glutes", "Barbell", "Resistance"],
    ["ex_split_squat", "Bulgarian split squat", "Quads", "Dumbbells", "Resistance"],
    ["ex_leg_press", "Leg press", "Quads", "Machine", "Resistance"],
    ["ex_leg_curl", "Lying leg curl", "Hamstrings", "Machine", "Resistance"],
    ["ex_leg_ext", "Leg extension", "Quads", "Machine", "Resistance"],
    ["ex_calf", "Standing calf raise", "Calves", "Machine", "Resistance"],
    ["ex_hip_abd", "Hip abduction", "Glutes", "Machine", "Resistance"],
    ["ex_back_ext", "Back extension", "Lower back", "Bench", "Resistance"],
    ["ex_bench", "Bench press", "Chest", "Barbell", "Resistance"],
    ["ex_incline_db", "Incline dumbbell press", "Chest", "Dumbbells", "Resistance"],
    ["ex_shoulder_press", "Seated shoulder press", "Shoulders", "Dumbbells", "Resistance"],
    ["ex_lateral", "Dumbbell lateral raise", "Shoulders", "Dumbbells", "Resistance"],
    ["ex_rear_delt", "Rear delt fly", "Shoulders", "Dumbbells", "Resistance"],
    ["ex_face_pull", "Face pull", "Shoulders", "Cable", "Resistance"],
    ["ex_pulldown", "Lat pulldown", "Back", "Cable", "Resistance"],
    ["ex_row", "Seated cable row", "Back", "Cable", "Resistance"],
    ["ex_chest_row", "Chest supported row", "Back", "Dumbbells", "Resistance"],
    ["ex_pullup", "Pull-up", "Back", "Bodyweight", "Resistance"],
    ["ex_curl", "Barbell curl", "Biceps", "Barbell", "Resistance"],
    ["ex_pushdown", "Triceps pushdown", "Triceps", "Cable", "Resistance"],
    ["ex_lunge", "Walking lunge", "Quads", "Dumbbells", "Resistance"],
    ["ex_glute_drive", "Glute drive", "Glutes", "Machine", "Resistance"],
    ["ex_kickback", "Cable glute kickback", "Glutes", "Cable", "Resistance"],
    ["ex_leg_raise", "Hanging leg raise", "Abs", "Bodyweight", "Resistance"],
    ["ex_front_relaxed", "Front relaxed", "Posing", "Posing", "Posing"],
    ["ex_quarter", "Quarter turn", "Posing", "Posing", "Posing"],
    ["ex_side_chest", "Side chest", "Posing", "Posing", "Posing"],
    ["ex_rear_relaxed", "Rear relaxed", "Posing", "Posing", "Posing"],
    ["ex_abs_thigh", "Abdominal and thigh", "Posing", "Posing", "Posing"],
];
const LIBRARY: [string, string, string, string, string][] = [
    ["ex_front_squat", "Front squat", "Quads", "Barbell", "Resistance"],
    ["ex_goblet", "Goblet squat", "Quads", "Dumbbell", "Resistance"],
    ["ex_hack", "Hack squat", "Quads", "Machine", "Resistance"],
    ["ex_sissy", "Sissy squat", "Quads", "Bodyweight", "Resistance"],
    ["ex_step_up", "Step up", "Quads", "Dumbbell", "Resistance"],
    ["ex_reverse_lunge", "Reverse lunge", "Quads", "Dumbbell", "Resistance"],
    ["ex_leg_press_single", "Single leg press", "Quads", "Machine", "Resistance"],
    ["ex_wall_sit", "Wall sit", "Quads", "Bodyweight", "Resistance"],
    ["ex_stiff_leg", "Stiff leg deadlift", "Hamstrings", "Barbell", "Resistance"],
    ["ex_seated_curl", "Seated leg curl", "Hamstrings", "Machine", "Resistance"],
    ["ex_nordic", "Nordic curl", "Hamstrings", "Bodyweight", "Resistance"],
    ["ex_good_morning", "Good morning", "Hamstrings", "Barbell", "Resistance"],
    ["ex_slider_curl", "Slider leg curl", "Hamstrings", "Bodyweight", "Resistance"],
    ["ex_sumo_dl", "Sumo deadlift", "Glutes", "Barbell", "Resistance"],
    ["ex_conventional", "Conventional deadlift", "Back", "Barbell", "Resistance"],
    ["ex_trap_bar", "Trap bar deadlift", "Quads", "Trap bar", "Resistance"],
    ["ex_hip_thrust_db", "Dumbbell hip thrust", "Glutes", "Dumbbell", "Resistance"],
    ["ex_frog_pump", "Frog pump", "Glutes", "Bodyweight", "Resistance"],
    ["ex_glute_bridge", "Glute bridge", "Glutes", "Bodyweight", "Resistance"],
    ["ex_cable_pull", "Cable pull through", "Glutes", "Cable", "Resistance"],
    ["ex_abduction_band", "Banded hip abduction", "Glutes", "Band", "Resistance"],
    ["ex_clamshell", "Clamshell", "Glutes", "Band", "Resistance"],
    ["ex_donkey_kick", "Donkey kick", "Glutes", "Bodyweight", "Resistance"],
    ["ex_seated_calf", "Seated calf raise", "Calves", "Machine", "Resistance"],
    ["ex_donkey_calf", "Donkey calf raise", "Calves", "Machine", "Resistance"],
    ["ex_tib_raise", "Tibialis raise", "Calves", "Bodyweight", "Resistance"],
    ["ex_bench_db", "Dumbbell bench press", "Chest", "Dumbbell", "Resistance"],
    ["ex_incline_bar", "Incline barbell press", "Chest", "Barbell", "Resistance"],
    ["ex_decline", "Decline press", "Chest", "Barbell", "Resistance"],
    ["ex_chest_fly", "Chest fly", "Chest", "Dumbbell", "Resistance"],
    ["ex_cable_fly", "Cable fly", "Chest", "Cable", "Resistance"],
    ["ex_push_up", "Push up", "Chest", "Bodyweight", "Resistance"],
    ["ex_dip", "Chest dip", "Chest", "Bodyweight", "Resistance"],
    ["ex_machine_press", "Machine chest press", "Chest", "Machine", "Resistance"],
    ["ex_ohp_bar", "Standing overhead press", "Shoulders", "Barbell", "Resistance"],
    ["ex_arnold", "Arnold press", "Shoulders", "Dumbbell", "Resistance"],
    ["ex_cable_lateral", "Cable lateral raise", "Shoulders", "Cable", "Resistance"],
    ["ex_upright_row", "Upright row", "Shoulders", "Barbell", "Resistance"],
    ["ex_shrug", "Barbell shrug", "Shoulders", "Barbell", "Resistance"],
    ["ex_reverse_fly", "Reverse cable fly", "Shoulders", "Cable", "Resistance"],
    ["ex_pullup_assisted", "Assisted pull up", "Back", "Machine", "Resistance"],
    ["ex_chinup", "Chin up", "Back", "Bodyweight", "Resistance"],
    ["ex_lat_prayer", "Straight arm pulldown", "Back", "Cable", "Resistance"],
    ["ex_single_row", "Single arm cable row", "Back", "Cable", "Resistance"],
    ["ex_meadows", "Meadows row", "Back", "Barbell", "Resistance"],
    ["ex_pendlay", "Pendlay row", "Back", "Barbell", "Resistance"],
    ["ex_seal_row", "Seal row", "Back", "Barbell", "Resistance"],
    ["ex_face_pull_band", "Band face pull", "Shoulders", "Band", "Resistance"],
    ["ex_hammer", "Hammer curl", "Biceps", "Dumbbell", "Resistance"],
    ["ex_incline_curl", "Incline dumbbell curl", "Biceps", "Dumbbell", "Resistance"],
    ["ex_preacher", "Preacher curl", "Biceps", "Barbell", "Resistance"],
    ["ex_cable_curl", "Cable curl", "Biceps", "Cable", "Resistance"],
    ["ex_skull", "Skull crusher", "Triceps", "Barbell", "Resistance"],
    ["ex_overhead_ext", "Overhead triceps extension", "Triceps", "Dumbbell", "Resistance"],
    ["ex_close_grip", "Close grip bench press", "Triceps", "Barbell", "Resistance"],
    ["ex_kickback_tri", "Triceps kickback", "Triceps", "Dumbbell", "Resistance"],
    ["ex_plank", "Plank", "Abs", "Bodyweight", "Resistance"],
    ["ex_dead_bug", "Dead bug", "Abs", "Bodyweight", "Resistance"],
    ["ex_cable_crunch", "Cable crunch", "Abs", "Cable", "Resistance"],
    ["ex_hanging_knee", "Hanging knee raise", "Abs", "Bodyweight", "Resistance"],
    ["ex_ab_wheel", "Ab wheel rollout", "Abs", "Wheel", "Resistance"],
    ["ex_side_plank", "Side plank", "Abs", "Bodyweight", "Resistance"],
    ["ex_woodchop", "Cable woodchop", "Abs", "Cable", "Resistance"],
    ["ex_farmer", "Farmer carry", "Core", "Dumbbell", "Resistance"],
    ["ex_pallof", "Pallof press", "Core", "Cable", "Resistance"],
    ["ex_bike", "Stationary bike", "Cardio", "Machine", "Cardio"],
    ["ex_row_erg", "Rowing machine", "Cardio", "Machine", "Cardio"],
    ["ex_incline_walk", "Incline walk", "Cardio", "Treadmill", "Cardio"],
    ["ex_skip", "Skipping", "Cardio", "Rope", "Cardio"],
    ["ex_front_double", "Front double biceps", "Posing", "Posing", "Posing"],
    ["ex_side_triceps", "Side triceps", "Posing", "Posing", "Posing"],
    ["ex_rear_double", "Rear double biceps", "Posing", "Posing", "Posing"],
    ["ex_most_muscular", "Most muscular", "Posing", "Posing", "Posing"],
];
const LOAD: Record<string, number> = {
    ex_squat: 100, ex_rdl: 90, ex_hip_thrust: 120, ex_split_squat: 22, ex_leg_press: 180,
    ex_leg_curl: 40, ex_leg_ext: 50, ex_calf: 60, ex_hip_abd: 45, ex_bench: 80,
    ex_incline_db: 28, ex_shoulder_press: 22, ex_lateral: 10, ex_rear_delt: 8,
    ex_face_pull: 20, ex_pulldown: 55, ex_row: 50, ex_chest_row: 24, ex_curl: 30,
    ex_pushdown: 25, ex_lunge: 18, ex_glute_drive: 70, ex_kickback: 12,
};
function sets(count: number, repsMin: number, repsMax: number, rest = 90): SetDef[] {
    return Array.from({ length: count }, () => ({ repsMin, repsMax, rest }));
}
function ex(id: string, count: number, repsMin: number, repsMax: number, rest = 90): ExDef {
    return { id, sets: sets(count, repsMin, repsMax, rest) };
}
const PROGRAMMES: Record<string, {
    name: string;
    focus: string;
    tags: string;
    workouts: WorkoutDef[];
}> = {
    physique: {
        name: "Physique 5-day",
        focus: "Chest, back, shoulders, legs. Posing is separate.",
        tags: "Physique",
        workouts: [
            { name: "Push", weekday: 0, exercises: [ex("ex_bench", 4, 6, 8, 150), ex("ex_incline_db", 3, 8, 12), ex("ex_shoulder_press", 3, 8, 12), ex("ex_lateral", 3, 12, 15, 60), ex("ex_pushdown", 3, 10, 15, 60)] },
            { name: "Pull", weekday: 1, exercises: [ex("ex_pulldown", 4, 8, 12), ex("ex_row", 3, 8, 12), ex("ex_chest_row", 3, 10, 12), ex("ex_face_pull", 3, 12, 15, 60), ex("ex_curl", 3, 8, 12, 60)] },
            { name: "Legs", weekday: 2, exercises: [ex("ex_squat", 4, 6, 8, 150), ex("ex_rdl", 3, 8, 10, 120), ex("ex_leg_press", 3, 10, 12), ex("ex_leg_curl", 3, 10, 12), ex("ex_calf", 4, 10, 15, 60)] },
            { name: "Upper", weekday: 3, exercises: [ex("ex_incline_db", 4, 8, 10), ex("ex_pullup", 3, 6, 10), ex("ex_shoulder_press", 3, 8, 12), ex("ex_row", 3, 10, 12), ex("ex_lateral", 3, 12, 15, 60)] },
            { name: "Lower", weekday: 4, exercises: [ex("ex_hip_thrust", 4, 8, 12, 120), ex("ex_split_squat", 3, 8, 12), ex("ex_leg_ext", 3, 12, 15, 60), ex("ex_hip_abd", 3, 12, 15, 60), ex("ex_leg_raise", 3, 8, 12, 60)] },
        ],
    },
    bikini: {
        name: "Bikini 4-day",
        focus: "Glutes, shoulders, and a posing practice.",
        tags: "Posing",
        workouts: [
            { name: "Lower — glute focus", weekday: 0, exercises: [ex("ex_hip_thrust", 4, 8, 12, 120), ex("ex_split_squat", 3, 8, 12), ex("ex_kickback", 3, 12, 15, 45), ex("ex_hip_abd", 3, 15, 20, 45), ex("ex_calf", 3, 12, 15, 45)] },
            { name: "Upper", weekday: 1, exercises: [ex("ex_incline_db", 3, 8, 12), ex("ex_pulldown", 3, 8, 12), ex("ex_shoulder_press", 3, 10, 12), ex("ex_lateral", 4, 12, 15, 45), ex("ex_face_pull", 3, 15, 20, 45)] },
            { name: "Lower", weekday: 3, exercises: [ex("ex_glute_drive", 4, 10, 12), ex("ex_lunge", 3, 10, 12), ex("ex_leg_curl", 3, 10, 12), ex("ex_back_ext", 3, 12, 15, 45), ex("ex_calf", 3, 12, 15, 45)] },
            { name: "Shoulders and posing", weekday: 5, exercises: [ex("ex_shoulder_press", 3, 8, 12), ex("ex_lateral", 4, 12, 15, 45), ex("ex_rear_delt", 3, 12, 15, 45), ex("ex_front_relaxed", 3, 1, 1, 30), ex("ex_quarter", 3, 1, 1, 30), ex("ex_side_chest", 3, 1, 1, 30)] },
        ],
    },
};
const POSING_TEMPLATE: WorkoutDef[] = [
    { name: "Mandatory run-through", weekday: 0, exercises: [ex("ex_front_relaxed", 3, 1, 1, 30), ex("ex_quarter", 3, 1, 1, 30), ex("ex_side_chest", 3, 1, 1, 30), ex("ex_rear_relaxed", 3, 1, 1, 30), ex("ex_abs_thigh", 3, 1, 1, 30)] },
    { name: "Quarter turns", weekday: 2, exercises: [ex("ex_quarter", 4, 1, 1, 20), ex("ex_front_relaxed", 3, 1, 1, 20), ex("ex_rear_relaxed", 3, 1, 1, 20)] },
    { name: "Full practice", weekday: 4, exercises: [ex("ex_front_relaxed", 2, 1, 1, 20), ex("ex_quarter", 2, 1, 1, 20), ex("ex_side_chest", 2, 1, 1, 20), ex("ex_rear_relaxed", 2, 1, 1, 20), ex("ex_abs_thigh", 2, 1, 1, 20)] },
];
const SUPPLEMENTS: [
    string,
    string,
    string,
    string,
    string
][] = [
    ["sup_creatine", "Creatine monohydrate", "Generic", "Performance", "g"],
    ["sup_d3", "Vitamin D3", "Generic", "Health", "µg"],
    ["sup_omega", "Omega-3", "Generic", "Health", "capsule"],
    ["sup_mag", "Magnesium glycinate", "Generic", "Recovery", "mg"],
    ["sup_caffeine", "Caffeine", "Generic", "Performance", "mg"],
    ["sup_electrolyte", "Electrolyte mix", "Generic", "Recovery", "g"],
    ["sup_zinc", "Zinc", "Generic", "Health", "mg"],
    ["sup_vitc", "Vitamin C", "Generic", "Health", "mg"],
    ["sup_ashwa", "Ashwagandha", "Generic", "Recovery", "mg"],
    ["sup_bergamot", "Citrus bergamot", "Generic", "Health", "mg"],
];
const BASIC_ITEMS: [
    string,
    string,
    string
][] = [
    ["sup_creatine", "5 g", "Every day"],
    ["sup_d3", "25 µg", "With breakfast"],
    ["sup_omega", "2 capsules", "With a meal"],
    ["sup_mag", "200 mg", "Evening"],
    ["sup_electrolyte", "1 scoop", "Training days"],
];
const STAGE_ITEMS: [
    string,
    string,
    string
][] = [
    ...BASIC_ITEMS,
    ["sup_caffeine", "100 mg", "Before posing practice"],
];
function cutDays(): DayDef[] {
    return [
        {
            name: "Training day",
            meals: [
                { name: "Breakfast", items: [["Oats", 80], ["Whey Isolate", 30], ["Blueberries", 80], ["Honey", 10]] },
                { name: "Lunch", items: [["Chicken Breast (Raw)", 180], ["Jasmine Rice (dry)", 90], ["Broccoli", 150], ["Olive Oil", 8]] },
                { name: "Snack", items: [["Greek Yoghurt (0%)", 200], ["Strawberries (fresh or frozen)", 100], ["Almonds", 15]] },
                { name: "Dinner", items: [["Salmon (Raw)", 160], ["White Potato (raw)", 220], ["Mixed vegetables", 150], ["Olive Oil", 8]] },
                { name: "Supper", items: [["Eggs Whole", 3], ["Spinach, raw", 80]] },
            ],
        },
        {
            name: "Rest day",
            meals: [
                { name: "Breakfast", items: [["Oats", 60], ["Whey Isolate", 25], ["Strawberries (fresh or frozen)", 100]] },
                { name: "Lunch", items: [["Chicken Breast (Raw)", 160], ["Jasmine Rice (dry)", 55], ["Mixed vegetables", 200], ["Olive Oil", 8]] },
                { name: "Snack", items: [["Greek Yoghurt (0%)", 200], ["Blueberries", 80]] },
                { name: "Dinner", items: [["Lean Beef Mince (Raw)", 150], ["Sweet Potato (raw)", 180], ["Spinach, raw", 100], ["Olive Oil", 8]] },
                { name: "Supper", items: [["Whey Isolate", 25], ["Apple", 150]] },
            ],
        },
    ];
}
function growthDays(): DayDef[] {
    return [
        {
            name: "Training day",
            meals: [
                { name: "Breakfast", items: [["Oats", 100], ["Whey Isolate", 40], ["Banana", 120], ["Honey", 15]] },
                { name: "Lunch", items: [["Chicken Breast (Raw)", 210], ["Jasmine Rice (dry)", 120], ["Broccoli", 150], ["Olive Oil", 10]] },
                { name: "Snack", items: [["Greek Yoghurt (0%)", 250], ["Blueberries", 100], ["Almonds", 20]] },
                { name: "Dinner", items: [["Salmon (Raw)", 180], ["White Potato (raw)", 280], ["Mixed vegetables", 150], ["Olive Oil", 10]] },
                { name: "Supper", items: [["Eggs Whole", 4], ["Jason's Sourdough", 70]] },
            ],
        },
        {
            name: "Rest day",
            meals: [
                { name: "Breakfast", items: [["Oats", 80], ["Whey Isolate", 30], ["Blueberries", 80]] },
                { name: "Lunch", items: [["Chicken Breast (Raw)", 190], ["Jasmine Rice (dry)", 80], ["Mixed vegetables", 200], ["Olive Oil", 10]] },
                { name: "Snack", items: [["Greek Yoghurt (0%)", 200], ["Apple", 150]] },
                { name: "Dinner", items: [["Lean Beef Mince (Raw)", 180], ["Sweet Potato (raw)", 220], ["Spinach, raw", 100], ["Olive Oil", 8]] },
                { name: "Supper", items: [["Whey Isolate", 30], ["Almonds", 15]] },
            ],
        },
    ];
}
function posingDays(): DayDef[] {
    return [
        {
            name: "Training day",
            meals: [
                { name: "Breakfast", items: [["Oats", 50], ["Whey Isolate", 30], ["Blueberries", 60]] },
                { name: "Lunch", items: [["Chicken Breast (Raw)", 160], ["Jasmine Rice (dry)", 45], ["Tender Stem Broccoli", 200], ["Olive Oil", 6]] },
                { name: "Snack", items: [["Greek Yoghurt (0%)", 200], ["Strawberries (fresh or frozen)", 80]] },
                { name: "Dinner", items: [["Cod (Raw)", 180], ["White Potato (raw)", 150], ["Mixed vegetables", 200], ["Olive Oil", 6]] },
                { name: "Supper", items: [["Egg Whites", 200], ["Spinach, raw", 80]] },
            ],
        },
        {
            name: "Rest day",
            meals: [
                { name: "Breakfast", items: [["Oats", 40], ["Whey Isolate", 25], ["Strawberries (fresh or frozen)", 80]] },
                { name: "Lunch", items: [["Chicken Breast (Raw)", 150], ["Jasmine Rice (dry)", 30], ["Mixed vegetables", 220], ["Olive Oil", 6]] },
                { name: "Snack", items: [["Greek Yoghurt (0%)", 180], ["Blueberries", 60]] },
                { name: "Dinner", items: [["Cod (Raw)", 170], ["Sweet Potato (raw)", 120], ["Spinach, raw", 100], ["Olive Oil", 6]] },
                { name: "Supper", items: [["Whey Isolate", 25], ["Apple", 120]] },
            ],
        },
    ];
}
function staleDays(): DayDef[] {
    return [
        {
            name: "Training day",
            meals: [
                { name: "Lunch", items: [["Chicken Breast (Cooked)", 160], ["Rice, cooked (white, boiled)", 250], ["Broccoli", 120]] },
            ],
        },
        {
            name: "Rest day",
            meals: [
                { name: "Dinner", items: [["Chicken Breast (Cooked)", 140], ["Rice, cooked (white, boiled)", 200], ["Mixed vegetables", 150]] },
            ],
        },
    ];
}
function people(): Person[] {
    const base = {
        sex: "Not specified",
        schedule: "monthly",
        sleep: 7.5,
        water: 3000,
        lateDays: 0,
        weightDisagree: false,
        feedback: "",
        notes: "",
        posing: 0,
    };
    return [
        { ...base, id: "cli_alex", name: "Alex Mercer", email: "alex.mercer@demo.coachapp.test", status: "active", goal: "Lean down for physique photos", sex: "Male", dob: "1996-04-12", startedDaysAgo: 140, checkinWeekday: 6, tags: "8 week", price: 120, steps: 10000, weightNow: 83.4, weightStart: 86.6, adherence: 0.95, stopDays: 0, silentDays: 0, plan: "cut", programme: "physique", strength: 1, miss: 0, current: "reviewed", dueOffset: -3, feedback: "Waist is coming down and the photos line up. Keep lunch as it is written.", phase: "Cut", phaseWeek: 6, phaseWeeks: 12, nextPhase: "Posing", notes: "Morning weigh-in is consistent." },
        { ...base, id: "cli_jordan", name: "Jordan Hale", email: "jordan.hale@demo.coachapp.test", status: "active", goal: "Stay lean through the winter", sex: "Female", dob: "1998-11-02", startedDaysAgo: 80, checkinWeekday: 2, tags: "", price: 100, steps: 9000, weightNow: 64.8, weightStart: 66.1, adherence: 0.84, stopDays: 0, silentDays: 0, plan: "cut", programme: "bikini", strength: 0.55, miss: 0, current: "due", dueOffset: 0, phase: "Cut", phaseWeek: 4, phaseWeeks: 10, nextPhase: "Maintenance", notes: "Check-in day is Wednesday." },
        { ...base, id: "cli_sam", name: "Sam Okonkwo", email: "sam.okonkwo@demo.coachapp.test", status: "active", goal: "Drop body fat, keep the squat", sex: "Male", dob: "1993-06-19", startedDaysAgo: 100, checkinWeekday: 0, tags: "8 week", price: 80, steps: 8000, weightNow: 94.2, weightStart: 97.4, adherence: 0.55, stopDays: 1, silentDays: 2, plan: "cut", programme: "physique", strength: 1.1, miss: 2, current: "overdue", dueOffset: -2, phase: "Cut", phaseWeek: 8, phaseWeeks: 12, nextPhase: "Maintenance", notes: "Two check-ins missed." },
        { ...base, id: "cli_riley", name: "Riley Chen", email: "riley.chen@demo.coachapp.test", status: "active", goal: "Posing camp, stage in six weeks", sex: "Female", dob: "1999-01-28", startedDaysAgo: 90, checkinWeekday: 6, tags: "Posing", price: 140, steps: 11000, weightNow: 57.6, weightStart: 59.4, adherence: 0.92, stopDays: 0, silentDays: 0, plan: "posing", programme: "bikini", strength: 0.5, posing: 1, miss: 0, current: "submitted", dueOffset: -3, phase: "Posing camp", phaseWeek: 2, phaseWeeks: 6, nextPhase: "Show week", notes: "Photos every week from the same mark on the floor." },
        { ...base, id: "cli_casey", name: "Casey Brooks", email: "casey.brooks@demo.coachapp.test", status: "active", goal: "Get back into the posing block", sex: "Female", dob: "1995-09-09", startedDaysAgo: 110, checkinWeekday: 6, tags: "Posing", price: 150, steps: 8000, weightNow: 63.4, weightStart: 65.2, adherence: 0.4, stopDays: 16, silentDays: 16, plan: "posing", programme: "bikini", strength: 0.48, posing: 1, miss: 2, current: "overdue", dueOffset: -3, phase: "Posing camp", phaseWeek: 1, phaseWeeks: 6, nextPhase: "Rebuild", notes: "Has not opened the app in over two weeks." },
        { ...base, id: "cli_morgan", name: "Morgan Ellis", email: "morgan.ellis@demo.coachapp.test", status: "active", goal: "New client, learn the check-in", sex: "Non-binary", dob: "2000-03-14", startedDaysAgo: 12, checkinWeekday: 2, tags: "Posing", price: 120, steps: 8000, weightNow: 72.4, weightStart: 72.8, adherence: 0.8, stopDays: 0, silentDays: 0, plan: "posing", programme: "bikini", strength: 0.6, posing: 1, miss: 0, current: "due", dueOffset: 0, phase: "Intro", phaseWeek: 2, phaseWeeks: 4, nextPhase: "Cut", notes: "First month. Consent is on file." },
        { ...base, id: "cli_quinn", name: "Quinn Adeyemi", email: "quinn.adeyemi@demo.coachapp.test", status: "active", goal: "Grow into the next physique class", sex: "Male", dob: "1994-12-01", startedDaysAgo: 160, checkinWeekday: 6, tags: "8 week", price: 160, steps: 9000, weightNow: 88.8, weightStart: 86.2, adherence: 0.9, stopDays: 0, silentDays: 0, plan: "growth", programme: "physique", strength: 1.15, miss: 0, current: "reviewed", dueOffset: -3, feedback: "Appetite is up, which is what this block is for. Training-day rice stays as written.", phase: "Growth", phaseWeek: 4, phaseWeeks: 16, nextPhase: "Maintenance", notes: "A private protocol is on file. The client cannot see it." },
        { ...base, id: "cli_taylor", name: "Taylor Nguyen", email: "taylor.nguyen@demo.coachapp.test", status: "active", goal: "Fat loss without losing the gym habit", sex: "Female", dob: "1997-07-22", startedDaysAgo: 70, checkinWeekday: 6, tags: "", price: 90, steps: 8500, weightNow: 71.2, weightStart: 73.8, adherence: 0.7, stopDays: 8, silentDays: 0, plan: "cut", programme: "physique", strength: 0.7, miss: 0, current: "reviewed", dueOffset: -3, weightDisagree: true, feedback: "The check-in weight and the logged weight do not match. Use the morning number in both places.", phase: "Cut", phaseWeek: 5, phaseWeeks: 12, nextPhase: "Maintenance", notes: "Logging stopped after the last check-in." },
        { ...base, id: "cli_drew", name: "Drew Singh", email: "drew.singh@demo.coachapp.test", status: "active", goal: "Recomp, three meals he will actually eat", sex: "Male", dob: "1991-02-08", startedDaysAgo: 60, checkinWeekday: 6, tags: "", price: 110, steps: 7500, weightNow: 81.5, weightStart: 82.8, adherence: 0.74, stopDays: 0, silentDays: 1, plan: "cut", programme: "physique", strength: 0.95, miss: 0, current: "reviewed", dueOffset: -3, lateDays: 2, feedback: "This one landed late. Sunday is the day, so the week stays comparable.", phase: "Cut", phaseWeek: 3, phaseWeeks: 8, nextPhase: "Growth", notes: "Sends the check-in a couple of days late." },
        { ...base, id: "cli_jamie", name: "Jamie Patel", email: "jamie.patel@demo.coachapp.test", status: "inactive", goal: "Left coaching in the autumn", sex: "Male", dob: "1992-05-30", startedDaysAgo: 220, checkinWeekday: 6, tags: "", price: null, schedule: "none", steps: 8000, weightNow: 78.4, weightStart: 81.0, adherence: 0.5, stopDays: 45, silentDays: 45, plan: "cut", programme: "physique", strength: 0.9, miss: 0, current: "none", dueOffset: -3, phase: "Ended", phaseWeek: 8, phaseWeeks: 8, nextPhase: "", notes: "Inactive. Kept so the archive and the export have someone to leave out of the active list." },
    ];
}
function rng(seed: number) {
    let state = seed >>> 0 || 1;
    return () => {
        state = (Math.imul(1664525, state) + 1013904223) >>> 0;
        return state / 4294967296;
    };
}
function round1(value: number): number {
    return Math.round(value * 10) / 10;
}
type BuiltPlan = Record<string, {
    meal: string;
    foodId: string;
    amount: number;
}[]>;
type BuiltWorkout = {
    id: string;
    name: string;
    weekday: number;
    exercises: {
        id: string;
        sets: SetDef[];
    }[];
};
async function insertFoods(db: DB): Promise<Map<string, FoodInsert>> {
    const foods = loadFoods();
    for (const food of foods) {
        await run(db, `INSERT INTO foods (
      id, name, category, protein_g, carbs_g, fat_g, fibre_g, basis_qty, basis_unit, basis_label, state, label_kcal, check_status, notes
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`, food.id, food.name, food.category, food.protein_g, food.carbs_g, food.fat_g, food.fibre_g, food.basis_qty, food.basis_unit, food.basis_label, food.state, food.label_kcal, food.check_status, food.notes);
    }
    const barcodes: [
        string,
        string
    ][] = [
        ["Whey Isolate", "5000111000016"],
        ["Chicken Breast (Raw)", "5000111000023"],
        ["Oats", "5000111000030"],
        ["Greek Yoghurt (0%)", "5000111000047"],
        ["Jasmine Rice (dry)", "5000111000054"],
    ];
    for (const [name, code] of barcodes)
        await run(db, "UPDATE foods SET barcode = ? WHERE name = ?", code, name);
    return new Map(foods.map((food) => [food.name, food]));
}
async function insertPlan(db: DB, foods: Map<string, FoodInsert>, spec: {
    id: string;
    name: string;
    clientId: string | null;
    template: boolean;
    status: string;
    notes: string;
    tags: string;
    days: DayDef[];
    stale: boolean;
}): Promise<BuiltPlan> {
    await run(db, `INSERT INTO nutrition_plans (id, name, client_id, is_template, status, notes, tags) VALUES (?, ?, ?, ?, ?, ?, ?)`, spec.id, spec.name, spec.clientId, spec.template ? 1 : 0, spec.status, spec.notes, spec.tags);
    const built: BuiltPlan = {};
    for (const [dayIndex, day] of spec.days.entries()) {
        const lines = day.meals.flatMap((meal) => meal.items.map(([name, amount]) => {
            const food = foods.get(name);
            if (!food)
                throw new Error(`Food not in the library: ${name}`);
            return { food: food as FoodValues, amount };
        }));
        const computed = presentTotals(sumLines(lines));
        const claimedKcal = spec.stale ? computed.kcal + 240 : computed.kcal;
        const dayId = `${spec.id}_day_${dayIndex}`;
        await run(db, `INSERT INTO plan_days (id, plan_id, name, sort, claimed_kcal, claimed_protein, claimed_carbs, claimed_fat, claimed_fibre)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`, dayId, spec.id, day.name, dayIndex, claimedKcal, computed.protein, computed.carbs, computed.fat, computed.fibre);
        built[day.name] = [];
        for (const [mealIndex, meal] of day.meals.entries()) {
            const mealId = `${dayId}_meal_${mealIndex}`;
            await run(db, `INSERT INTO meals (id, day_id, name, sort) VALUES (?, ?, ?, ?)`, mealId, dayId, meal.name, mealIndex);
            for (const [foodIndex, [name, amount]] of meal.items.entries()) {
                const food = foods.get(name);
                if (!food)
                    throw new Error(`Food not in the library: ${name}`);
                await run(db, `INSERT INTO meal_foods (id, meal_id, food_id, amount, sort) VALUES (?, ?, ?, ?, ?)`, `${mealId}_food_${foodIndex}`, mealId, food.id, amount, foodIndex);
                built[day.name].push({ meal: meal.name, foodId: food.id, amount });
            }
        }
    }
    return built;
}
async function insertProgramme(db: DB, spec: {
    id: string;
    name: string;
    clientId: string | null;
    template: boolean;
    focus: string;
    notes: string;
    tags: string;
    workouts: WorkoutDef[];
}): Promise<BuiltWorkout[]> {
    await run(db, `INSERT INTO programmes (id, name, client_id, is_template, focus, notes, tags) VALUES (?, ?, ?, ?, ?, ?, ?)`, spec.id, spec.name, spec.clientId, spec.template ? 1 : 0, spec.focus, spec.notes, spec.tags);
    const built: BuiltWorkout[] = [];
    for (const [workoutIndex, workout] of spec.workouts.entries()) {
        const workoutId = `${spec.id}_w${workoutIndex}`;
        await run(db, `INSERT INTO workouts (id, programme_id, name, weekday, sort) VALUES (?, ?, ?, ?, ?)`, workoutId, spec.id, workout.name, workout.weekday, workoutIndex);
        const exercises = [];
        for (const [exerciseIndex, exercise] of workout.exercises.entries()) {
            const linkId = `${workoutId}_${exercise.id}`;
            const note = exercise.id.startsWith("ex_front") || exercise.id.startsWith("ex_quarter") || exercise.id.startsWith("ex_side") || exercise.id.startsWith("ex_rear_relaxed") || exercise.id === "ex_abs_thigh"
                ? "Hold the pose for a slow breath."
                : null;
            await run(db, `INSERT INTO workout_exercises (id, workout_id, exercise_id, sort, note) VALUES (?, ?, ?, ?, ?)`, linkId, workoutId, exercise.id, exerciseIndex, note);
            for (const [setIndex, set] of exercise.sets.entries()) {
                await run(db, `INSERT INTO exercise_sets (id, workout_exercise_id, set_number, reps_min, reps_max, rest_seconds, tempo, set_type)
          VALUES (?, ?, ?, ?, ?, ?, ?, ?)`, `${linkId}_s${setIndex}`, linkId, setIndex + 1, set.repsMin, set.repsMax, set.rest, note ? null : "2-0-1-0", "Working");
            }
            exercises.push({ id: exercise.id, sets: exercise.sets });
        }
        built.push({ id: workoutId, name: workout.name, weekday: workout.weekday, exercises });
    }
    return built;
}
async function insertSupplementPlan(db: DB, id: string, name: string, clientId: string | null, template: boolean, items: [
    string,
    string,
    string
][]) {
    await run(db, `INSERT INTO supplement_plans (id, name, client_id, is_template, notes) VALUES (?, ?, ?, ?, ?)`, id, name, clientId, template ? 1 : 0, template ? "Coach-written. The app does not invent a stack." : null);
    for (const [index, [supplementId, amount, timing]] of items.entries()) {
        await run(db, `INSERT INTO supplement_items (id, plan_id, supplement_id, amount, timing, sort) VALUES (?, ?, ?, ?, ?, ?)`, `${id}_${index}`, id, supplementId, amount, timing, index);
    }
}
export async function seed(db: DB, today = "2026-12-16") {
    const existing = await get<{
        n: number;
    }>(db, "SELECT COUNT(*) AS n FROM users");
    if ((existing?.n ?? 0) > 0)
        return;
    const password = seedPasswordHash();
    await db.exec("BEGIN");
    try {
        const foods = await insertFoods(db);
        await run(db, `INSERT INTO users (id, role, email, password_hash, name, created_at) VALUES (?, 'coach', ?, ?, ?, ?)`, "usr_coach", COACH_EMAIL, password, "Rhys Bonner", `${today}T08:00:00`);
        await run(db, `INSERT INTO settings (
      id, business_name, coach_name, currency, weight_unit, measurement_unit, fluid_unit, week_starts, timezone,
      checkin_time, reminder, missed_after, silent_after, anchor_date, privacy_policy_url
    ) VALUES ('account', ?, 'Rhys Bonner', 'GBP', 'kg', 'cm', 'ml', 'monday', 'Europe/London', '06:00', 'day_before', 2, 14, ?, '')`, APP_NAME, today);
        for (const exercise of [...EXERCISES, ...LIBRARY]) {
            await run(db, `INSERT INTO exercises (id, name, muscle, equipment, category) VALUES (?, ?, ?, ?, ?)`, ...exercise);
        }
        for (const supplement of SUPPLEMENTS) {
            await run(db, `INSERT INTO supplements (id, name, brand, category, unit) VALUES (?, ?, ?, ?, ?)`, ...supplement);
        }
        await run(db, `INSERT INTO checkin_templates (id, name, status, instructions) VALUES (?, ?, ?, ?)`, "tpl_checkin", "Weekly check-in", "in_use", "Send the check-in on your check-in day. Weigh in the morning, after the toilet, before food. Photos are front, side and back, from the same mark on the floor.");
        await run(db, `INSERT INTO checkin_templates (id, name, status, instructions) VALUES (?, ?, ?, ?)`, "tpl_checkin_draft", "Shorter check-in (draft)", "draft", "A shorter draft. Not assigned.");
        for (const [index, question] of QUESTIONS.entries()) {
            await run(db, `INSERT INTO checkin_questions (id, template_id, section, sort, question_key, label, help, type, required, config)
        VALUES (?, 'tpl_checkin', ?, ?, ?, ?, ?, ?, ?, ?)`, `q_${question.key}`, question.section, index, question.key, question.label, question.help, question.type, question.required, question.config);
        }
        for (const [index, [key, label, type]] of [
            ["weight_kg", "Bodyweight (kg)", "number"],
            ["win", "One win", "text"],
            ["struggle", "One thing to change", "long_text"],
        ].entries()) {
            await run(db, `INSERT INTO checkin_questions (id, template_id, section, sort, question_key, label, help, type, required, config)
        VALUES (?, 'tpl_checkin_draft', 'Check-in', ?, ?, ?, '', ?, 1, '{}')`, `draft_${key}`, index, key, label, type);
        }
        const planNotes = "Meat is weighed raw. Rice, pasta and oats are weighed dry. Calories are 4 × protein + 4 × carbs + 9 × fat from the shared food, not a copied number.";
        const templates: Record<Person["plan"], DayDef[]> = { cut: cutDays(), growth: growthDays(), posing: posingDays() };
        const templateIds: Record<Person["plan"], string> = { cut: "plan_cut", growth: "plan_growth", posing: "plan_posing" };
        await insertPlan(db, foods, { id: "plan_cut", name: "Physique cut", clientId: null, template: true, status: "active", notes: planNotes, tags: "Cut", days: cutDays(), stale: false });
        await insertPlan(db, foods, { id: "plan_growth", name: "Growth", clientId: null, template: true, status: "active", notes: planNotes, tags: "Growth", days: growthDays(), stale: false });
        await insertPlan(db, foods, { id: "plan_posing", name: "Posing week", clientId: null, template: true, status: "active", notes: planNotes, tags: "Posing", days: posingDays(), stale: false });
        await insertPlan(db, foods, {
            id: "plan_stale",
            name: "10 week challenge copy",
            clientId: null,
            template: true,
            status: "draft",
            notes: "A copied plan. The foods were changed and the old calorie total was left in place. Cooked chicken and cooked rice are on it, which breaks the weighing rules.",
            tags: "Draft",
            days: staleDays(),
            stale: true,
        });
        await insertProgramme(db, { id: "prog_physique", name: PROGRAMMES.physique.name, clientId: null, template: true, focus: PROGRAMMES.physique.focus, notes: "Template.", tags: PROGRAMMES.physique.tags, workouts: PROGRAMMES.physique.workouts });
        await insertProgramme(db, { id: "prog_bikini", name: PROGRAMMES.bikini.name, clientId: null, template: true, focus: PROGRAMMES.bikini.focus, notes: "Template.", tags: PROGRAMMES.bikini.tags, workouts: PROGRAMMES.bikini.workouts });
        await insertProgramme(db, { id: "prog_posing", name: "Posing practice", clientId: null, template: true, focus: "Front relaxed, quarter turns, side chest, rear relaxed.", notes: "Template.", tags: "Posing", workouts: POSING_TEMPLATE });
        await insertSupplementPlan(db, "sup_plan_basics", "Daily basics", null, true, BASIC_ITEMS);
        await insertSupplementPlan(db, "sup_plan_stage", "Stage day", null, true, STAGE_ITEMS);
        const roster = people();
        for (const [index, person] of roster.entries()) {
            const started = addDays(today, -person.startedDaysAgo);
            await run(db, `INSERT INTO users (id, role, email, password_hash, name, consent_at, consent_version, created_at)
        VALUES (?, 'client', ?, ?, ?, ?, ?, ?)`, person.id, person.email, password, person.name, `${started}T09:00:00`, CONSENT_VERSION, `${started}T09:00:00`);
            await run(db, `INSERT INTO clients (
        id, coach_id, status, goal, sex, date_of_birth, started_on, checkin_weekday, tags, payment_label, price_gbp, price_schedule,
        subscription_active, notes, target_steps, target_sleep, water_target_ml, posing
      ) VALUES (?, 'usr_coach', ?, ?, ?, ?, ?, ?, ?, 'Offline', ?, ?, ?, ?, ?, ?, ?, ?)`, person.id, person.status, person.goal, person.sex, person.dob, started, person.checkinWeekday, person.tags, person.price, person.schedule, person.status === "active" ? 1 : 0, person.notes, person.steps, person.sleep, person.water, person.posing);
            const plan = await insertPlan(db, foods, {
                id: `plan_${person.id}`,
                name: templateIds[person.plan] === "plan_cut" ? "Physique cut" : templateIds[person.plan] === "plan_growth" ? "Growth" : "Posing week",
                clientId: person.id,
                template: false,
                status: "active",
                notes: planNotes,
                tags: person.tags,
                days: templates[person.plan],
                stale: false,
            });
            const programme = PROGRAMMES[person.programme];
            const workouts = await insertProgramme(db, {
                id: `prog_${person.id}`,
                name: programme.name,
                clientId: person.id,
                template: false,
                focus: programme.focus,
                notes: "",
                tags: programme.tags,
                workouts: programme.workouts,
            });
            const supplementId = person.posing && person.plan === "posing" ? `sup_${person.id}` : `sup_${person.id}`;
            const items = person.id === "cli_riley" ? STAGE_ITEMS : BASIC_ITEMS;
            const supplementName = person.id === "cli_riley" ? "Stage day" : "Daily basics";
            await insertSupplementPlan(db, supplementId, supplementName, person.id, false, items);
            await run(db, `UPDATE clients SET nutrition_plan_id = ?, programme_id = ?, supplement_plan_id = ? WHERE id = ?`, `plan_${person.id}`, `prog_${person.id}`, supplementId, person.id);
            await run(db, `INSERT INTO phases (id, client_id, name, sort, start_date, end_date, active, weeks, notes) VALUES (?, ?, ?, 0, ?, ?, 0, ?, ?)`, `phase_${person.id}_0`, person.id, person.phase === "Intro" ? "Enquiry" : "Previous block", addDays(today, -person.phaseWeek * 7 - 56), addDays(today, -person.phaseWeek * 7), 8, "Closed.");
            await run(db, `INSERT INTO phases (id, client_id, name, sort, start_date, end_date, active, weeks, notes) VALUES (?, ?, ?, 1, ?, ?, 1, ?, ?)`, `phase_${person.id}_1`, person.id, person.phase, addDays(today, -person.phaseWeek * 7), addDays(today, (person.phaseWeeks - person.phaseWeek) * 7), person.phaseWeeks, "Current block.");
            if (person.nextPhase) {
                await run(db, `INSERT INTO phases (id, client_id, name, sort, start_date, end_date, active, weeks, notes) VALUES (?, ?, ?, 2, ?, ?, 0, ?, '')`, `phase_${person.id}_2`, person.id, person.nextPhase, addDays(today, (person.phaseWeeks - person.phaseWeek) * 7 + 1), addDays(today, (person.phaseWeeks - person.phaseWeek) * 7 + 56), 8);
            }
            const random = rng(1000 + index * 17);
            const trainingWeekdays = new Set(workouts.map((workout) => workout.weekday));
            for (let ago = 55; ago >= 1; ago -= 1) {
                if (ago > person.startedDaysAgo)
                    continue;
                const date = addDays(today, -ago);
                const forcedWeightDay = person.weightDisagree && ago === -person.dueOffset;
                const logging = ago >= person.stopDays || forcedWeightDay;
                if (logging) {
                    const progress = (55 - ago) / 55;
                    const trend = person.weightStart + (person.weightNow - person.weightStart) * progress;
                    const weight = round1(trend + (random() - 0.5) * 0.16);
                    const steps = Math.round(person.steps * (0.72 + random() * 0.5));
                    const sleep = round1(6.1 + random() * 2.2);
                    const water = Math.round((1800 + random() * 1600) / 50) * 50;
                    const energy = 2 + Math.floor(random() * 3);
                    const soreness = 1 + Math.floor(random() * 4);
                    const cardio = weekdayMon0(date) === 5 && random() > 0.35 ? 20 + Math.round(random() * 20) : 0;
                    const adherence = Math.round(Math.max(0, Math.min(100, person.adherence * 100 + (random() - 0.5) * 12)));
                    await run(db, `INSERT INTO daily_logs (id, client_id, log_date, steps, sleep_hours, water_ml, weight_kg, adherence, cardio_min, soreness, energy)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`, `day_${person.id}_${date}`, person.id, date, forcedWeightDay && ago < person.stopDays ? null : steps, forcedWeightDay && ago < person.stopDays ? null : sleep, forcedWeightDay && ago < person.stopDays ? null : water, weight, adherence, cardio, soreness, energy);
                    if (ago <= 28 && ago >= person.stopDays) {
                        const dayName = trainingWeekdays.has(weekdayMon0(date)) ? "Training day" : "Rest day";
                        for (const [lineIndex, line] of (plan[dayName] ?? []).entries()) {
                            await run(db, `INSERT INTO food_logs (id, client_id, log_date, meal_name, food_id, amount) VALUES (?, ?, ?, ?, ?, ?)`, `flog_${person.id}_${date}_${lineIndex}`, person.id, date, line.meal, line.foodId, line.amount);
                        }
                    }
                }
                if (ago >= person.silentDays && random() > 0.12) {
                    await run(db, `INSERT INTO app_opens (id, client_id, opened_on) VALUES (?, ?, ?)`, `open_${person.id}_${date}`, person.id, date);
                }
                if (ago >= person.stopDays && trainingWeekdays.has(weekdayMon0(date)) && random() < Math.max(person.adherence, 0.62)) {
                    const workout = workouts.find((item) => item.weekday === weekdayMon0(date));
                    if (workout) {
                        const logId = `wlog_${person.id}_${date}`;
                        await run(db, `INSERT INTO workout_logs (id, client_id, log_date, workout_id, workout_name) VALUES (?, ?, ?, ?, ?)`, logId, person.id, date, workout.id, workout.name);
                        for (const exercise of workout.exercises) {
                            for (const [setIndex, set] of exercise.sets.entries()) {
                                const base = LOAD[exercise.id];
                                const progressed = base == null ? null : Math.round(base * person.strength * (1 + ((55 - ago) / 55) * 0.05) * 2) / 2;
                                const reps = Math.max(set.repsMin, set.repsMax - (ago % 2));
                                await run(db, `INSERT INTO set_logs (id, workout_log_id, exercise_id, set_number, reps, weight_kg) VALUES (?, ?, ?, ?, ?, ?)`, `${logId}_${exercise.id}_${setIndex}`, logId, exercise.id, setIndex + 1, reps, progressed);
                            }
                        }
                    }
                }
                if (ago % 14 === 0 && ago >= person.stopDays && person.status === "active") {
                    const progress = (55 - ago) / 55;
                    const waist = round1((person.weightStart / 80) * 78 + (person.weightNow - person.weightStart) * 0.7 * progress);
                    await run(db, `INSERT INTO measurements (id, client_id, taken_on, neck, shoulders, chest, arm_left, waist, hips, glutes, thigh_left, thigh_right, calf_left)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`, `meas_${person.id}_${date}`, person.id, date, round1(waist * 0.46), round1(waist * 1.35), round1(waist * 1.18), round1(waist * 0.4), waist, round1(waist * 1.12), round1(waist * 1.16), round1(waist * 0.68), round1(waist * 0.69), round1(waist * 0.44));
                }
            }
            await seedCheckins(db, person, today);
            await seedThread(db, person, today);
        }
        await run(db, `INSERT INTO protocols (id, client_id, compound, dose, frequency, start_date, end_date, notes) VALUES (?, 'cli_quinn', ?, ?, ?, ?, NULL, ?)`, "prot_quinn_1", "Testosterone enanthate", "150 mg", "Twice a week", addDays(today, -76), "Recorded at the client's request.");
        await run(db, `INSERT INTO protocols (id, client_id, compound, dose, frequency, start_date, end_date, notes) VALUES (?, 'cli_quinn', ?, ?, ?, ?, NULL, ?)`, "prot_quinn_2", "HCG", "500 IU", "Twice a week", addDays(today, -76), "Same private record. Bloodwork is booked for January.");
        await seedSprint(db, today);
        await seedPhase2(db, today);
        await seedAdaptive(db, today);
        const notices: [
            string,
            string,
            string,
            string,
            string | null
        ][] = [
            ["usr_coach", "Riley Chen submitted a check-in", "Photos are in. Feedback has not been sent.", "/clients/cli_riley/check-ins", null],
            ["usr_coach", "Sam Okonkwo missed 2 check-ins", "The streak is at the risk line.", "/clients/cli_sam", null],
            ["usr_coach", "Casey Brooks has gone quiet", "No activity for 16 days.", "/clients/cli_casey", null],
            ["usr_coach", "Taylor Nguyen has stopped logging food", "The last check-in weight also disagrees with the scale log.", "/clients/cli_taylor", null],
            ["usr_coach", "Taylor Nguyen sent a message", "Logging has slipped.", "/messages?client=cli_taylor", null],
            ["usr_coach", "Check-ins due today", "Jordan Hale and Morgan Ellis.", "/check-ins", `${today}T06:05:00`],
            ["cli_alex", "Feedback is in", "Rhys replied to your Sunday check-in.", "/check-in", `${today}T11:00:00`],
            ["cli_jordan", "Check-in due today", "It goes out at 06:00. A reminder is set for the day before.", "/check-in", null],
            ["cli_morgan", "Welcome", "Your check-in is due today. The consent you gave at signup is on file.", "/check-in", null],
        ];
        for (const [index, [userId, title, body, href, read]] of notices.entries()) {
            await run(db, `INSERT INTO notifications (id, user_id, title, body, href, created_at, read_at) VALUES (?, ?, ?, ?, ?, ?, ?)`, `note_${index}`, userId, title, body, href, `${today}T0${7 + (index % 3)}:${String(10 + index).padStart(2, "0")}:00`, read);
        }
        await run(db, `INSERT INTO prospects (id, name, email, stage, deal_gbp, notes) VALUES ('pro_billie', 'Billie Shaw', 'billie.shaw@demo.coachapp.test', 'Enquiry', 120, 'Asked about posing. Not a client.')`);
        await run(db, `INSERT INTO prospects (id, name, email, stage, deal_gbp, notes) VALUES ('pro_noah', 'Noah Grant', 'noah.grant@demo.coachapp.test', 'Call booked', 100, 'Call on Friday. Still fictional.')`);
        await run(db, `INSERT INTO resources (id, title, kind, body) VALUES ('res_welcome', 'Welcome note', 'note', 'Weigh every morning, check in on your day, and send front, side and back from the same spot. Food weights: meat raw, rice and oats dry.')`);
        await run(db, `INSERT INTO resources (id, title, kind, body) VALUES ('res_posing', 'Posing checklist', 'note', 'Front relaxed, quarter turn, side chest, rear relaxed. Same lighting. Feet on the tape marks. This is a note, not a video file.')`);
        await run(db, `UPDATE users SET demo_account = 1`);
        await db.exec("COMMIT");
    }
    catch (error) {
        await db.exec("ROLLBACK");
        throw error;
    }
}
async function seedCheckins(db: DB, person: Person, today: string) {
    const weeks = person.current === "none" ? [5, 6, 7] : [0, 1, 2, 3, 4, 5, 6, 7];
    for (const week of weeks) {
        const due = addDays(addDays(today, person.dueOffset), -7 * week);
        if (due < addDays(today, -person.startedDaysAgo))
            continue;
        if (due > today)
            continue;
        const missed = week < person.miss;
        let status = "reviewed";
        if (missed)
            status = "overdue";
        else if (week === 0)
            status = person.current;
        const id = `chk_${person.id}_${due}`;
        const submittedDate = addDays(due, week === 0 ? person.lateDays : 0);
        const submittedAt = status === "submitted" || status === "reviewed" ? `${submittedDate}T0${week === 0 && person.lateDays ? 9 : 8}:${week === 0 && person.lateDays ? "10" : "40"}:00` : null;
        const reviewedAt = status === "reviewed" ? `${addDays(submittedDate, 1)}T11:00:00` : null;
        const feedback = status === "reviewed" ? (week === 0 && person.feedback ? person.feedback : "Logged and reviewed.") : null;
        const log = await get<{
            weight_kg: number | null;
            steps: number | null;
            sleep_hours: number | null;
            energy: number | null;
            soreness: number | null;
        }>(db, `SELECT weight_kg, steps, sleep_hours, energy, soreness FROM daily_logs WHERE client_id = ? AND log_date = ?`, person.id, due);
        const weekLogs = await all<{
            steps: number | null;
            sleep_hours: number | null;
            energy: number | null;
            soreness: number | null;
        }>(db, `SELECT steps, sleep_hours, energy, soreness FROM daily_logs WHERE client_id = ? AND log_date BETWEEN ? AND ?`, person.id, addDays(due, -6), due);
        const avg = (values: number[]) => values.length ? values.reduce((sum, value) => sum + value, 0) / values.length : null;
        const stepsAvg = avg(weekLogs.map((row) => row.steps).filter((value): value is number => value != null));
        const sleepAvg = avg(weekLogs.map((row) => row.sleep_hours).filter((value): value is number => value != null));
        const energyAvg = avg(weekLogs.map((row) => row.energy).filter((value): value is number => value != null));
        const sorenessAvg = avg(weekLogs.map((row) => row.soreness).filter((value): value is number => value != null));
        let weight = log?.weight_kg ?? round1(person.weightNow + week * 0.15);
        if (person.weightDisagree && week === 0)
            weight = round1(weight - 1.1);
        const steps = Math.round(stepsAvg ?? person.steps);
        const sleep = round1(sleepAvg ?? person.sleep);
        const energy = Math.round(energyAvg ?? 3);
        const soreness = Math.round(sorenessAvg ?? 2);
        await run(db, `INSERT INTO checkins (id, client_id, template_id, due_on, status, submitted_at, reviewed_at, feedback, weight_kg, steps, sleep_hours, energy, soreness)
      VALUES (?, ?, 'tpl_checkin', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`, id, person.id, due, status, submittedAt, reviewedAt, feedback, status === "submitted" || status === "reviewed" ? weight : null, status === "submitted" || status === "reviewed" ? steps : null, status === "submitted" || status === "reviewed" ? sleep : null, status === "submitted" || status === "reviewed" ? energy : null, status === "submitted" || status === "reviewed" ? soreness : null);
        if (status !== "submitted" && status !== "reviewed")
            continue;
        const wins = ["Hit the sessions", "Kept lunches the same", "Waist measurement moved", "Slept before midnight", "Posed twice in the same spot"];
        const struggles = person.stopDays > 0 && week === 0
            ? "Work got on top of the logging. I still trained earlier in the week."
            : "Nothing major. A bit flat on the last session.";
        const numeric: [
            string,
            number
        ][] = [
            ["weight_kg", weight],
            ["days_on_calories", Math.max(0, Math.min(7, Math.round(person.adherence * 7) - (person.stopDays > 0 && week === 0 ? 3 : 0)))],
            ["days_on_protein", Math.max(0, Math.min(7, Math.round(person.adherence * 7)))],
            ["hunger", 2 + (week % 3)],
            ["sessions", person.programme === "physique" ? (person.adherence < 0.6 ? 3 : 5) : 4],
            ["training_feel", person.adherence > 0.8 ? 4 : 3],
            ["avg_steps", steps],
            ["cardio_sessions", steps > 9000 ? 2 : 1],
            ["sleep_hours", sleep],
            ["sleep_quality", sleep >= 7 ? 4 : 3],
            ["energy", energy],
            ["soreness", soreness],
            ["digestion", 4],
        ];
        for (const [key, value] of numeric) {
            await run(db, `INSERT INTO checkin_answers (id, checkin_id, question_key, number_value, text_value) VALUES (?, ?, ?, ?, NULL)`, `ans_${id}_${key}`, id, key, value);
        }
        const text: [
            string,
            string
        ][] = [
            ["off_plan", person.adherence > 0.85 ? "Nothing this week." : "Ate out once."],
            ["stress", person.stopDays > 3 && week === 0 ? "High" : "OK"],
            ["win", wins[(week + person.name.length) % wins.length]],
            ["struggle", struggles],
        ];
        for (const [key, value] of text) {
            await run(db, `INSERT INTO checkin_answers (id, checkin_id, question_key, number_value, text_value) VALUES (?, ?, ?, NULL, ?)`, `ans_${id}_${key}`, id, key, value);
        }
        if (week % 2 === 0) {
            const waist = round1(70 + person.weightNow * 0.15 - week * 0.2);
            await run(db, `INSERT INTO checkin_answers (id, checkin_id, question_key, number_value, text_value) VALUES (?, ?, 'waist', ?, NULL)`, `ans_${id}_waist`, id, waist);
        }
        const direction = person.weightNow >= person.weightStart ? -1 : 1;
        const scale = 1 + direction * week * 0.012;
        for (const pose of (["front", "side", "back"] as Pose[])) {
            await run(db, `INSERT INTO checkin_photos (id, checkin_id, pose, svg, image_data) VALUES (?, ?, ?, ?, NULL)`, `pic_${id}_${pose}`, id, pose, poseSvg(pose, scale));
        }
        if (status === "submitted" && week === 0) {
            await run(db, `UPDATE checkins SET draft_praise = ?, draft_points = ?, draft_close = ?, draft_loom = ? WHERE id = ?`, "The photos are in the same spot as last week, and the waist number moved the right way.", "Keep the rest-day steps up on the two quiet days\nSend the check-in on the morning it is due", "You are doing the hard part. One tidy week is enough.", "https://www.loom.com/share/demo-check-in", id);
        }
    }
}
async function seedThread(db: DB, person: Person, today: string) {
    if (person.status === "inactive")
        return;
    const threadId = `thread_${person.id}`;
    await run(db, `INSERT INTO threads (id, client_id, coach_id) VALUES (?, ?, 'usr_coach')`, threadId, person.id);
    const lines: [
        string,
        string,
        string,
        boolean
    ][] = [];
    if (person.id === "cli_alex") {
        lines.push(["coach", addDays(today, -5), "Weight is moving the right way. Keep the training-day lunch as written, rice weighed dry.", true], ["client", addDays(today, -5), "Rice was 90 g dry. Felt fine through the session.", true], ["coach", addDays(today, -2), "Good. This week's photos are lined up with last week's.", true], ["client", addDays(today, -1), "Thanks. Waist is down a bit on the tape.", true]);
    }
    else if (person.id === "cli_taylor") {
        lines.push(["coach", addDays(today, -9), "Log the morning weight in the daily log as well as the check-in, so the graph has one number.", true], ["client", addDays(today, -1), "I've fallen off logging. Work has been mad and I didn't want to send a half-empty week.", false]);
    }
    else if (person.id === "cli_sam") {
        lines.push(["coach", addDays(today, -2), "Two check-ins have been missed. Send the photos when you can and we will pick the week back up.", true]);
    }
    else if (person.id === "cli_riley") {
        lines.push(["client", addDays(today, -1), "Stage walk-through felt better. I held the front relaxed for longer.", false], ["coach", addDays(today, -1), "Good. Next time stay there for one full breath before the quarter turn.", true]);
    }
    else if (person.id === "cli_quinn") {
        lines.push(["client", addDays(today, -3), "Appetite is up. Training day lunch is easy to finish now.", true], ["coach", addDays(today, -3), "That is what this block is for. Leave the rice where it is.", true]);
    }
    else if (person.id === "cli_jordan") {
        lines.push(["coach", addDays(today, -1), "Check-in is due today. Same three photos as last week.", true]);
    }
    else if (person.id === "cli_morgan") {
        lines.push(["coach", addDays(today, -2), "Welcome. Your check-in is the Wednesday one. Ask if a question does not make sense.", true]);
    }
    else if (person.id === "cli_drew") {
        lines.push(["client", addDays(today, -1), "Sorry this one was late. Sunday next week.", true]);
    }
    else if (person.id === "cli_casey") {
        lines.push(["coach", addDays(today, -16), "Checking in. The last two forms did not come through.", true]);
    }
    for (const [index, [role, date, body, read]] of lines.entries()) {
        await run(db, `INSERT INTO messages (id, thread_id, sender_role, body, sent_at, read_at) VALUES (?, ?, ?, ?, ?, ?)`, `msg_${person.id}_${index}`, threadId, role, body, `${date}T${role === "coach" ? "11" : "18"}:${String(10 + index).padStart(2, "0")}:00`, read ? `${date}T20:00:00` : null);
    }
}
/** Adds the larger exercise list and refreshes placeholder photos on a database that was seeded before this round. */
export async function ensureDemoAssets(db: DB) {
    await run(db, `UPDATE users SET demo_account = 1 WHERE email LIKE '%@demo.coachapp.test' AND password_hash NOT LIKE 'scrypt$%'`);
    for (const exercise of LIBRARY) {
        const found = await get<{ id: string }>(db, "SELECT id FROM exercises WHERE id = ?", exercise[0]);
        if (!found) {
            await run(db, `INSERT INTO exercises (id, name, muscle, equipment, category) VALUES (?, ?, ?, ?, ?)`, ...exercise);
        }
    }
    const photos = await all<{ id: string; pose: string; svg: string | null; image_data: string | null }>(db, `SELECT id, pose, svg, image_data FROM checkin_photos`);
    for (const photo of photos) {
        if (photo.image_data) continue;
        if (photo.svg?.includes("not a real person")) continue;
        if (photo.pose !== "front" && photo.pose !== "side" && photo.pose !== "back") continue;
        await run(db, `UPDATE checkin_photos SET svg = ? WHERE id = ?`, poseSvg(photo.pose, 1), photo.id);
    }
    const marker = await get<{ id: string }>(db, `SELECT id FROM health_markers WHERE id = ?`, "mark_quinn_bp");
    if (!marker) {
        await run(
            db,
            `INSERT INTO health_markers (id, client_id, kind, taken_on, label, value, note) VALUES (?, ?, ?, ?, ?, ?, ?)`,
            "mark_quinn_bp",
            "cli_quinn",
            "blood_pressure",
            "2026-12-10",
            "Blood pressure",
            "118/74",
            "Invented demo reading. Not a real person.",
        );
        await run(
            db,
            `INSERT INTO health_markers (id, client_id, kind, taken_on, label, value, note) VALUES (?, ?, ?, ?, ?, ?, ?)`,
            "mark_quinn_lab",
            "cli_quinn",
            "bloodwork",
            "2026-11-20",
            "Haematocrit",
            "0.46",
            "Invented demo lab line. Bloodwork is not medical advice.",
        );
    }
    const today = await seededToday(db);
    await seedSprint(db, today);
    await seedPhase2(db, today);
    await seedAdaptive(db, today);
    const recent = addDays(today, -2);
    const active = await all<{ id: string }>(db, `SELECT id FROM clients WHERE status = 'active'`);
    for (const client of active) {
        const hasToday = await get<{ id: string }>(db, `SELECT id FROM daily_logs WHERE client_id = ? AND log_date = ?`, client.id, today);
        if (hasToday) continue;
        const last = await get<{
            log_date: string;
            steps: number | null;
            sleep_hours: number | null;
            water_ml: number | null;
            weight_kg: number | null;
            adherence: number | null;
            cardio_min: number | null;
            soreness: number | null;
            energy: number | null;
            resting_hr: number | null;
        }>(db, `SELECT log_date, steps, sleep_hours, water_ml, weight_kg, adherence, cardio_min, soreness, energy, resting_hr FROM daily_logs WHERE client_id = ? ORDER BY log_date DESC LIMIT 1`, client.id);
        if (!last || last.log_date < recent) continue;
        await run(
            db,
            `INSERT INTO daily_logs (id, client_id, log_date, steps, sleep_hours, water_ml, weight_kg, adherence, cardio_min, soreness, energy, resting_hr) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
            `day_${client.id}_${today}`,
            client.id,
            today,
            last.steps,
            last.sleep_hours,
            last.water_ml,
            last.weight_kg,
            last.adherence,
            last.cardio_min,
            last.soreness,
            last.energy,
            last.resting_hr,
        );
    }
}
export async function seededToday(db: DB): Promise<string> {
    const row = await get<{
        anchor_date: string;
    }>(db, "SELECT anchor_date FROM settings WHERE id = 'account'");
    return row?.anchor_date ?? "2026-12-16";
}
