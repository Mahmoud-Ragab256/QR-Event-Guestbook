import mongoose, { Schema } from "mongoose";
const timestamps = { timestamps: true };
export const User = mongoose.model(
  "Host",
  new Schema(
    {
      name: String,
      username: { type: String, unique: true, sparse: true },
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
const personalSchema = new Schema(
  {
    owner: { type: Schema.Types.ObjectId, required: true },
    sender: { type: String, required: true },
    body: { type: String, required: true },
    emoji: { type: String, required: true },
    submissionId: { type: String, required: true },
  },
  timestamps,
);
personalSchema.index({ owner: 1, submissionId: 1 }, { unique: true });
personalSchema.index({ owner: 1, _id: -1 });
export const Personal = mongoose.model("PersonalMemory", personalSchema);
const deliverySchema = new Schema(
  {
    memory: { type: Schema.Types.ObjectId, required: true },
    owner: { type: Schema.Types.ObjectId, required: true },
    receiver: { type: Schema.Types.ObjectId, required: true },
    sender: String,
    recipient: String,
    body: String,
    emoji: String,
  },
  timestamps,
);
deliverySchema.index({ memory: 1, receiver: 1 }, { unique: true });
deliverySchema.index({ owner: 1, _id: -1 });
deliverySchema.index({ receiver: 1, _id: -1 });
export const Delivery = mongoose.model("MemoryDelivery", deliverySchema);
export async function connect() {
  await mongoose.connect(
    process.env.MONGODB_URI || "mongodb://127.0.0.1:27017/gathernote",
    { serverSelectionTimeoutMS: 5000 },
  );
  await Promise.all([
    User.init(),
    Event.init(),
    Message.init(),
    Personal.init(),
    Delivery.init(),
  ]);
}
