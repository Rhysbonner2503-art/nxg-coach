import { useEffect, useState } from "react";
import { ScrollView, Text, TextInput, View } from "react-native";
import { Button } from "@/components/ui";
import { PoseCapture } from "@/components/pose-capture";
import { api } from "@/lib/api";
import { useSession } from "@/lib/session";
import { colors, styles } from "@/lib/theme";

type Question = { question_key: string; label: string; help: string | null; type: string; required: number; config: string | null };
type Photo = { pose: string; svg: string | null; image_data: string | null; url?: string | null };
type Checkin = {
  today: string;
  template: { instructions: string | null; sections: { section: string; questions: Question[] }[] };
  current: { id: string; status: string; due_on: string; feedback: string | null } | null;
  previousPhotos: Photo[];
  detail: { feedback: string | null; weightKg: number | null } | null;
  cycle?: { message: string | null; phase: string } | null;
};

const POSES = ["front", "side", "back"];
const STEPS = ["Photos", "Numbers", "Notes", "Send"];

export default function CheckinScreen() {
  const { token, me } = useSession();
  const [data, setData] = useState<Checkin | null>(null);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [photos, setPhotos] = useState<Record<string, { imageData?: string | null; svg?: string | null }>>({});
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [step, setStep] = useState(0);

  function load() {
    if (!token) return;
    api<Checkin>("client/checkin", { token }).then(setData).catch((reason) => setError(reason.message));
  }
  useEffect(load, [token]);

  if (!data) return <ScrollView style={styles.screen} contentContainerStyle={styles.pad}><Text style={styles.muted}>{error || "Loading the check-in…"}</Text></ScrollView>;
  const open = data.current?.status === "due" || data.current?.status === "overdue";
  const banner = data.cycle?.message ? <View style={styles.card}><Text style={styles.h2}>A normal shift</Text><Text style={styles.text}>{data.cycle.message}</Text></View> : null;
  const questions = data.template.sections.flatMap((section) => section.questions);
  const numbers = questions.filter((question) => question.type !== "text" && question.type !== "long_text");
  const notes = questions.filter((question) => question.type === "text" || question.type === "long_text");
  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.pad}>
      <Text style={styles.h1}>Check-in</Text>
      <Text style={styles.muted}>{data.current ? `${data.current.status}` : "None open"}</Text>
      {banner}
      {data.detail?.feedback || data.current?.feedback ? <View style={styles.card}><Text style={styles.h2}>From your coach</Text><Text style={styles.text}>{data.detail?.feedback || data.current?.feedback}</Text></View> : null}
      {!open ? <Text style={styles.muted}>This week's form is not open. It opens on your check-in day.</Text> : null}
      {open ? (
        <View style={{ flexDirection: "row", gap: 6 }}>
          {STEPS.map((label, index) => (
            <Text key={label} onPress={() => setStep(index)} style={{ flex: 1, textAlign: "center", color: step === index ? colors.bg : colors.muted, backgroundColor: step === index ? colors.ink : colors.card, paddingVertical: 10, borderRadius: 999, overflow: "hidden", fontSize: 12 }}>{label}</Text>
          ))}
        </View>
      ) : null}
      {open && step === 0 ? (
        <View style={{ gap: 16 }}>
          <Text style={styles.muted}>Front, side and back. Last week's pose stays as a faint guide.</Text>
          {POSES.map((pose) => {
            const previous = data.previousPhotos.find((photo) => photo.pose === pose);
            return (
              <PoseCapture
                key={pose}
                pose={pose}
                previousSvg={previous?.svg}
                previousImage={previous?.image_data}
                previousUrl={previous?.url}
                disabled={me?.viewOnly}
                onChange={(shot) => setPhotos((current) => ({ ...current, [pose]: shot ?? {} }))}
              />
            );
          })}
        </View>
      ) : null}
      {open && step === 1 ? numbers.map((question) => <QuestionField key={question.question_key} question={question} value={answers[question.question_key] ?? ""} onChange={(value) => setAnswers((current) => ({ ...current, [question.question_key]: value }))} />) : null}
      {open && step === 2 ? notes.map((question) => <QuestionField key={question.question_key} question={question} value={answers[question.question_key] ?? ""} onChange={(value) => setAnswers((current) => ({ ...current, [question.question_key]: value }))} />) : null}
      {open && step === 3 ? (
        <View style={{ gap: 10 }}>
          <Text style={styles.muted}>{POSES.filter((pose) => photos[pose]?.imageData || photos[pose]?.svg).length} of 3 photos ready.</Text>
          <Text style={styles.muted}>{Object.values(answers).filter((value) => value.trim()).length} answers filled.</Text>
          {!me?.viewOnly ? (
            <Button label="Attach a posing video" onPress={() => {
              if (!token || typeof document === "undefined") return;
              const input = document.createElement("input");
              input.type = "file";
              input.accept = "video/mp4,video/webm,video/quicktime";
              input.onchange = () => {
                const file = input.files?.[0];
                if (!file) return;
                if (file.size > 50 * 1024 * 1024) {
                  setError("Videos stay under 50 MB.");
                  return;
                }
                const reader = new FileReader();
                reader.onload = () => {
                  api("client/media", { token, body: { kind: "video", purpose: "posing", mime: file.type || "video/mp4", data: String(reader.result), checkinId: data.current?.id ?? null } })
                    .then(() => setMessage("Video saved."))
                    .catch((reason) => setError(reason.message));
                };
                reader.readAsDataURL(file);
              };
              input.click();
            }} />
          ) : null}
          {me?.viewOnly ? <Text style={styles.muted}>View only. This cannot be sent.</Text> : (
            <Button label="Send check-in" onPress={() => {
              if (!token) return;
              const payload = {
                answers,
                photos: POSES.filter((pose) => photos[pose]?.imageData || photos[pose]?.svg).map((pose) => ({ pose, ...photos[pose] })),
              };
              api("client/checkin", { token, body: payload })
                .then(() => { setMessage("Sent. Your coach can see it on the desk."); load(); })
                .catch((reason) => setError(reason.message));
            }} />
          )}
        </View>
      ) : null}
      {open ? (
        <View style={{ flexDirection: "row", gap: 8 }}>
          {step > 0 ? <View style={{ flex: 1 }}><Button label="Back" onPress={() => setStep((value) => value - 1)} /></View> : null}
          {step < 3 ? <View style={{ flex: 1 }}><Button label="Next" onPress={() => setStep((value) => value + 1)} /></View> : null}
        </View>
      ) : null}
      {message ? <Text style={styles.muted}>{message}</Text> : null}
      {error ? <Text style={styles.error}>{error}</Text> : null}
    </ScrollView>
  );
}

function QuestionField({ question, value, onChange }: { question: Question; value: string; onChange: (value: string) => void }) {
  const config = question.config ? JSON.parse(question.config) as { options?: string[] } : {};
  const scale = question.type !== "choice" && question.type !== "text" && question.type !== "long_text" && /energy|soreness|stress|hunger|mood|sleep|pump/i.test(question.label);
  return (
    <View>
      <Text style={styles.label}>{question.label}{question.required ? " *" : ""}</Text>
      {question.help ? <Text style={styles.muted}>{question.help}</Text> : null}
      {question.type === "choice" ? (
        <View style={{ flexDirection: "row", gap: 8, flexWrap: "wrap", marginTop: 6 }}>
          {(config.options ?? []).map((option) => (
            <Text key={option} onPress={() => onChange(option)} style={{ color: value === option ? colors.bg : colors.ink, backgroundColor: value === option ? colors.ink : colors.card, padding: 10, borderRadius: 999, overflow: "hidden" }}>{option}</Text>
          ))}
        </View>
      ) : scale ? (
        <View style={{ flexDirection: "row", gap: 6, flexWrap: "wrap", marginTop: 6 }}>
          {Array.from({ length: 10 }, (_, index) => String(index + 1)).map((option) => (
            <Text key={option} onPress={() => onChange(option)} style={{ color: value === option ? colors.bg : colors.ink, backgroundColor: value === option ? colors.ink : colors.card, minWidth: 36, textAlign: "center", padding: 10, borderRadius: 999, overflow: "hidden" }}>{option}</Text>
          ))}
        </View>
      ) : (
        <TextInput
          value={value}
          onChangeText={onChange}
          keyboardType={question.type === "text" || question.type === "long_text" ? "default" : "decimal-pad"}
          multiline={question.type === "long_text"}
          style={styles.input}
        />
      )}
    </View>
  );
}
