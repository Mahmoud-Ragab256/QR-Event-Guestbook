import "dotenv/config";
import mongoose from "mongoose";
import bcrypt from "bcrypt";
import { connect, User, Event, Message } from "./models";
async function seed() {
  if (process.env.NODE_ENV === "production")
    throw Error("Seed is development-only.");
  await connect();
  const email = "demo@gathernote.local";
  const owner = await User.findOneAndUpdate(
    { email },
    {
      $setOnInsert: {
        name: "Demo Host",
        email,
        passwordHash: await bcrypt.hash("GatherDemo123!", 12),
      },
    },
    { upsert: true, new: true },
  );
  const event = await Event.findOneAndUpdate(
    { slug: "garden-party", ownerId: owner._id },
    {
      $setOnInsert: {
        title: "Garden party",
        type: "Friends gathering",
        eventDate: "2026-06-20",
        welcomeMessage: "Leave a little memory from our garden party.",
        theme: "Mint",
        submissionsOpen: true,
      },
    },
    { upsert: true, new: true },
  );
  for (const [guestName, body, emoji] of [
    ["Maya", "Still smiling about the dance floor!", "✨"],
    ["Jules", "My favorite people in one place.", "💜"],
  ])
    await Message.updateOne(
      { eventId: event._id, submissionId: "seed-" + guestName },
      { $setOnInsert: { guestName, body, emoji, status: "approved" } },
      { upsert: true },
    );
  console.log("Seed guestbook ready at /e/garden-party.");
}
seed()
  .catch(() => {
    process.exitCode = 1;
    console.error("Seed failed. Check MongoDB and development configuration.");
  })
  .finally(() => mongoose.disconnect());
