import mongoose, { Schema } from "mongoose";
const timestamps = { timestamps: true };
export const User = mongoose.model(
  "Host",
  new Schema(
    {
      name: String,
      email: { type: String, unique: true, required: true },
      passwordHash: { type: String, required: true },
    },
    timestamps,
  ),
);
export const Event = mongoose.model(
  "Event",
  new Schema(
    {
      ownerId: { type: Schema.Types.ObjectId, index: true, required: true },
      title: String,
      slug: { type: String, unique: true, required: true },
      type: String,
      eventDate: String,
      welcomeMessage: String,
      theme: String,
      submissionsOpen: { type: Boolean, default: true },
    },
    timestamps,
  ),
);
const notes = new Schema(
  {
    eventId: { type: Schema.Types.ObjectId, required: true },
    guestName: String,
    body: String,
    emoji: String,
    status: { type: String, default: "pending", enum: ["pending", "approved"] },
    submissionId: { type: String, required: true },
  },
  timestamps,
);
notes.index({ eventId: 1, status: 1, _id: -1 });
notes.index({ eventId: 1, submissionId: 1 }, { unique: true });
export const Message = mongoose.model("Message", notes);
export async function connect() {
  await mongoose.connect(
    process.env.MONGODB_URI || "mongodb://127.0.0.1:27017/gathernote",
    { serverSelectionTimeoutMS: 5000 },
  );
  await Promise.all([User.init(), Event.init(), Message.init()]);
}
