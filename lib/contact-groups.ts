/** v6.7 contact groups (browser and server safe). */
export type JoiningDefault = "in_person" | "online" | "either" | "drop_in";

export type ContactGroup = {
  id: string;
  name: string;
  defaultJoining: JoiningDefault | null;
  isHousehold: boolean;
  memberIds: string[];
};

export const JOINING_DEFAULT_LABEL: Record<JoiningDefault, string> = {
  in_person: "In person",
  online: "Online only",
  either: "In person, online as backup",
  drop_in: "Drop in, no pressure",
};

export const GROUP_NAME_MAX = 40;

export function cleanGroupName(raw: unknown): string {
  if (typeof raw !== "string") return "";
  return raw.replace(/[\u0000-\u001f\u007f<>"\\]/g, "").replace(/\s+/g, " ").trim().slice(0, GROUP_NAME_MAX);
}

/** Suggested names on the New group sheet. */
export const GROUP_SUGGESTIONS = ["Family", "Work", "Friends", "Neighbors", "Reunion crew"] as const;
