import { Square, Volume2 } from "lucide-react";
import type { ReactNode } from "react";
import type { Sound } from "../lib/useSound.ts";
import { Button } from "./ui.tsx";

export function HearButton({ sound, id, onPress, label, kind = "secondary", children }: { sound: Sound; id: string; onPress: () => void; /** What is heard, for screen readers. */ label?: string; kind?: "primary" | "secondary"; children: ReactNode }) {
  const on = sound.playing === id;
  return (
    <Button kind={kind} className="shrink-0 !px-4" onClick={onPress} aria-label={label && `${on ? "Stop" : children}: ${label}`}>
      {on ? <><Square className="size-4 fill-current" aria-hidden />Stop</> : <><Volume2 className="size-5" aria-hidden />{children}</>}
    </Button>
  );
}
export const SoundNote = ({ sound, id }: { sound: Sound; id: string }) => {
  const note = sound.noteFor(id);
  return note && <p role="status" className="mt-2 text-sm text-soft">{note}</p>;
};
