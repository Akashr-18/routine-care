import type { Data } from "@/lib/store";
import type { Kind, Reminder } from "@/lib/schedule";
export type Props = {
  data: Data; today: string;
  update: (change: (d: Data) => Data) => void;
  mark: (r: Reminder, kind: Kind) => void;
  undo: (historyId: string) => void;
  edit: (r: Reminder | "new") => void;
};
