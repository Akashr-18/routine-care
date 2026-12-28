import { addDays, type Done, type Reminder } from "./schedule";
import { EMPTY, putDoc, type Data } from "./store";

export const DEMO_TODAY = "2026-12-23";

const r = (id: string, order: number, title: string, category: string, unit: Reminder["unit"], every: number, due: string): Reminder =>
  ({ id, order, title, category, unit, every, due, notes: "", anchorDay: 23 });

export async function seedDemo(): Promise<Data> {
  const skin = r("skin", 3, "Skincare routine", "Skincare", "day", 1, DEMO_TODAY);
  const past: Done[] = Array.from({ length: 8 }, (_, i) => {
    const on = addDays("2026-12-21", i % 2);
    return { id: `p${i}`, reminderId: "old", title: "Earlier task", on, previousDue: on, kind: "done" };
  });
  const data: Data = {
    ...EMPTY,
    reminders: [
      r("nails", 1, "Cut nails", "Grooming", "week", 1, DEMO_TODAY),
      r("clean", 2, "Clean and check the area", "Hygiene", "day", 14, DEMO_TODAY),
      { ...skin, due: "2026-12-24" },
      r("water", 4, "Hydration, 4 litres", "Health", "day", 1, DEMO_TODAY),
    ],
    history: [{ id: "h", reminderId: "skin", title: skin.title, on: DEMO_TODAY, previousDue: DEMO_TODAY, kind: "done", before: skin }, ...past],
  };
  const doc = (id: string, bucket: string, name: string, need = "", days = 0, renews = false) =>
    putDoc({ id, buckets: [bucket], name, need, renews, category: bucket === "Identity" ? "Identity" : bucket.startsWith("Bills") ? "Bills" : "Insurance",
      expires: days ? addDays(DEMO_TODAY, days) : "", added: `${DEMO_TODAY} ${id}`, fileName: `${name}.txt`, file: new Blob(["Sample file"], { type: "text/plain" }) });
  const [health, car, bills, identity] = data.buckets;
  await Promise.all([
    doc("1", health.name, "Health policy 2026", health.needs[0], 52, true),
    ...health.needs.slice(1, 4).map((n, i) => doc(`h${i}`, health.name, n, n)),
    doc("2", car.name, "Car insurance policy", car.needs[0], 35),
    doc("3", car.name, car.needs[1], car.needs[1]),
    doc("4", bills.name, "Electricity bill"), doc("5", bills.name, "Broadband bill"),
    doc("6", identity.name, "Sample ID 1"), doc("7", identity.name, "Sample ID 2"), doc("8", identity.name, "Sample ID 3"),
  ]);
  return data;
}
