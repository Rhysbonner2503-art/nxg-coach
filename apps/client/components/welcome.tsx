import { useState } from "react";
import { Text, View } from "react-native";
import { Button, Ghost } from "@/components/ui";
import { styles } from "@/lib/theme";

const STEPS = [
  ["Log training", "Open Train, tick the sets you finished, and rest the time the plan asks for."],
  ["Hit and swap meals", "Nutrition shows the day. Swap a food for something close, then log what you actually ate."],
  ["Weekly check-in", "On check-in day, take front, side and back from the same mark on the floor. The pose guide lines you up."],
  ["FAQs and your coach", "Search the answers first. Message your coach when the answer is not there. Replies land on coaching days."],
];

export function Welcome({ onDone }: { onDone: () => void }) {
  const [step, setStep] = useState(0);
  const [title, body] = STEPS[step];
  return (
    <View style={styles.card}>
      <Text style={styles.muted}>Welcome · {step + 1} of {STEPS.length}</Text>
      <Text style={styles.h2}>{title}</Text>
      <Text style={styles.text}>{body}</Text>
      <Button label={step === STEPS.length - 1 ? "Done" : "Next"} onPress={() => (step === STEPS.length - 1 ? onDone() : setStep(step + 1))} />
      <Ghost label="Skip" onPress={onDone} />
    </View>
  );
}
