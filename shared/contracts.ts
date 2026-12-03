import { z } from "zod";
export const types = [
  "Birthday",
  "Graduation",
  "Wedding",
  "Friends gathering",
  "Other",
] as const;
export const themes = ["Lavender", "Peach", "Mint"] as const;
export const emojis = [
  "💜",
  "✨",
  "🎉",
  "🥹",
  "🌻",
  "🫶",
  "🌸",
  "📸",
  "🎂",
  "🌙",
  "☕",
  "💌",
  "🤍",
  "🌈",
  "🦋",
  "🎓",
  "😂",
  "🥳",
  "🌊",
  "🍰",
  "🎶",
  "🪩",
  "🏡",
  "🌷",
] as const;
export const loginSchema = z.object({
  email: z.email().trim().toLowerCase(),
  password: z.string().min(1).max(128),
});
export const usernameSchema = z
  .string()
  .trim()
  .normalize()
  .toLowerCase()
  .min(3)
  .max(24)
  .regex(/^[\p{L}\p{N}_]+$/u, "Use 3–24 letters, numbers or underscores.");
export const memorySchema = z.object({
  photos: z
    .array(
      z
        .string()
        .max(520000)
        .regex(/^[A-Za-z0-9+/]+=*$/),
    )
    .max(10)
    .optional(),
  body: z.string().trim().min(1).max(500),
  emoji: z.enum(emojis),
  submissionId: z.uuid(),
});
export interface PersonalNote {
  createdAt: string;
  memoryDate?: string;
  memory?: string;
  photoCount?: number;
  kind?: string;
  status?: "accepted" | "declined" | "pending";
  _id: string;
  body: string;
  emoji: string;
  sender: string;
  recipient?: string;
}
export const registerSchema = loginSchema.extend({
  name: z.string().trim().min(1).max(50),
  username: usernameSchema,
  password: z
    .string()
    .min(8)
    .max(72)
    .refine(
      (v) => new TextEncoder().encode(v).length <= 72,
      "Use at most 72 bytes",
    ),
});
export const eventSchema = z.object({
  title: z.string().trim().min(3).max(80),
  type: z.enum(types),
  eventDate: z.iso.date(),
  welcomeMessage: z.string().trim().max(300),
  theme: z.enum(themes),
});
export const noteSchema = z.object({
  guestName: z.string().trim().min(1).max(50),
  body: z.string().trim().min(1).max(500),
  emoji: z.enum(emojis),
  website: z.string().max(0).optional(),
});
export type EventInput = z.infer<typeof eventSchema>;
export interface Guestbook extends EventInput {
  _id: string;
  slug: string;
  submissionsOpen: boolean;
  pending?: number;
  approved?: number;
}
export interface Note {
  _id: string;
  guestName: string;
  body: string;
  emoji: string;
}
export interface Page {
  items: Note[];
  next: string | null;
}
export interface Host {
  username?: string;
  id: string;
  name: string;
  email: string;
}
