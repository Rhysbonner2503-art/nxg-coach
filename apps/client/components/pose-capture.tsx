import { createElement, useEffect, useRef, useState } from "react";
import { Platform, Pressable, Text, View } from "react-native";
import { colors } from "@/lib/theme";

type Shot = { imageData?: string | null; svg?: string | null };

export function PoseCapture({
  pose,
  previousSvg,
  previousImage,
  previousUrl,
  disabled,
  onChange,
}: {
  pose: string;
  previousSvg?: string | null;
  previousImage?: string | null;
  previousUrl?: string | null;
  disabled?: boolean;
  onChange: (shot: Shot | null) => void;
}) {
  const box = useRef<View>(null);
  const video = useRef<HTMLVideoElement | null>(null);
  const [mode, setMode] = useState<"idle" | "live" | "saved" | "blocked">("idle");
  const [note, setNote] = useState("Last week's demo photo sits faintly on the camera, so the front, side or back lines up.");

  useEffect(() => {
    return () => {
      const stream = video.current?.srcObject as MediaStream | null;
      stream?.getTracks().forEach((track) => track.stop());
    };
  }, []);

  const ghost = previousUrl || previousImage || (previousSvg ? `data:image/svg+xml;charset=utf-8,${encodeURIComponent(previousSvg)}` : null);

  async function start() {
    if (Platform.OS !== "web" || !navigator.mediaDevices) {
      setMode("blocked");
      setNote("This preview has no camera. Use last week's pose, or pick a photo.");
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "user" } });
      const node = box.current as unknown as HTMLElement | null;
      if (!node) return;
      const element = document.createElement("video");
      element.autoplay = true;
      element.playsInline = true;
      element.muted = true;
      element.srcObject = stream;
      element.style.width = "100%";
      element.style.height = "100%";
      element.style.objectFit = "cover";
      node.querySelectorAll("video").forEach((item) => item.remove());
      node.prepend(element);
      video.current = element;
      setMode("live");
      setNote("Line yourself up with the faint pose, then save the frame.");
    } catch {
      setMode("blocked");
      setNote("The camera was blocked. Last week's pose is still here, and you can pick a photo.");
    }
  }

  function saveFrame() {
    const element = video.current;
    if (!element) return;
    const sourceWidth = element.videoWidth || 480;
    const sourceHeight = element.videoHeight || 640;
    const scale = Math.min(1, 1600 / Math.max(sourceWidth, sourceHeight));
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(sourceWidth * scale));
    canvas.height = Math.max(1, Math.round(sourceHeight * scale));
    canvas.getContext("2d")?.drawImage(element, 0, 0, canvas.width, canvas.height);
    onChange({ imageData: canvas.toDataURL("image/jpeg", 0.8) });
    setMode("saved");
    setNote("Frame saved for this pose.");
  }

  function useGhost() {
    if (!previousSvg && !previousImage) {
      setNote("There is no earlier pose yet. You can still send the check-in without this photo.");
      return;
    }
    onChange({ svg: previousSvg ?? null, imageData: previousImage ?? null });
    setMode("saved");
    setNote("Using last week's pose so the check-in can be sent from this preview.");
  }

  function pickFile() {
    if (Platform.OS !== "web") return;
    const input = document.createElement("input");
    input.type = "file";
    input.accept = "image/*";
    input.onchange = () => {
      const file = input.files?.[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => {
        onChange({ imageData: String(reader.result) });
        setMode("saved");
        setNote("Photo attached.");
      };
      reader.readAsDataURL(file);
    };
    input.click();
  }

  return (
    <View style={{ gap: 8 }}>
      <Text style={{ color: colors.ink, fontSize: 16, textTransform: "capitalize" }}>{pose}</Text>
      <View ref={box as never} style={{ height: 280, borderRadius: 16, overflow: "hidden", backgroundColor: "#0e0d0b" }}>
        {ghost
          ? createElement("img", {
              alt: "",
              src: ghost,
              style: { position: "absolute", inset: 0, width: "100%", height: "100%", objectFit: "contain", opacity: mode === "live" ? 0.28 : 0.55, pointerEvents: "none" },
            })
          : <Text style={{ color: colors.muted, padding: 16 }}>No photo from last week yet.</Text>}
      </View>
      <Text style={{ color: colors.muted, fontSize: 13 }}>{note}</Text>
      {disabled ? null : (
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
          <Pressable onPress={start} style={chip}><Text style={chipText}>Open camera</Text></Pressable>
          {mode === "live" ? <Pressable onPress={saveFrame} style={chip}><Text style={chipText}>Save frame</Text></Pressable> : null}
          <Pressable onPress={useGhost} style={chip}><Text style={chipText}>Use last week</Text></Pressable>
          <Pressable onPress={pickFile} style={chip}><Text style={chipText}>Choose a photo</Text></Pressable>
        </View>
      )}
    </View>
  );
}

const chip = { borderWidth: 1, borderColor: "#332c23", borderRadius: 999, paddingVertical: 8, paddingHorizontal: 12 } as const;
const chipText = { color: "#f6f1e8" } as const;
