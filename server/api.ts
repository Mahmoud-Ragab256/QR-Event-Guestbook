import {
  BadRequestException,
  Body,
  ConflictException,
  Controller,
  Delete,
  ForbiddenException,
  Get,
  NotFoundException,
  Param,
  Patch,
  Post,
  Query,
  Req,
  UnauthorizedException,
} from "@nestjs/common";
import { Request } from "express";
import { randomUUID } from "node:crypto";
import bcrypt from "bcrypt";
import { isObjectIdOrHexString } from "mongoose";
import { z } from "zod";
import {
  eventSchema,
  usernameSchema,
  memorySchema,
  registerSchema,
  loginSchema,
  noteSchema,
} from "../shared/contracts";
import { User, Event, Message, Personal, Delivery } from "./models";
declare module "express-session" {
  interface SessionData {
    uid: string;
  }
}
function parse<T>(schema: z.ZodType<T>, data: unknown) {
  const result = schema.safeParse(data);
  if (!result.success)
    throw new BadRequestException(
      result.error.issues
        .map((i) => i.path.join(".") + " — " + i.message)
        .join("; "),
    );
  return result.data;
}
function uid(req: Request) {
  if (!req.session.uid) throw new UnauthorizedException("Please sign in.");
  return req.session.uid;
}
function valid(id: string) {
  if (!isObjectIdOrHexString(id)) throw new NotFoundException();
}
async function owned(req: Request, id: string) {
  const ownerId = uid(req);
  valid(id);
  const event = await Event.findOne({ _id: id, ownerId });
  if (!event) throw new NotFoundException("Guestbook not found.");
  return event;
}
async function bySlug(slug: string) {
  const event = await Event.findOne({ slug }).select(
    "-ownerId -__v -createdAt -updatedAt",
  );
  if (!event) throw new NotFoundException("Guestbook not found.");
  return event;
}
async function page(eventId: unknown, status: string, cursor?: string) {
  if (cursor) valid(cursor);
  const items = await Message.find({
    eventId,
    status,
    ...(cursor ? { _id: { $lt: cursor } } : {}),
  })
    .select("guestName body emoji")
    .sort({ _id: -1 })
    .limit(25)
    .lean();
  const more = items.length > 24;
  if (more) items.pop();
  return { items, next: more ? items.at(-1)!._id.toString() : null };
}
function duplicate(error: unknown) {
  return (error as { code?: number }).code === 11000;
}
async function start(req: Request, id: string) {
  await new Promise<void>((ok, no) =>
    req.session.regenerate((err) => (err ? no(err) : ok())),
  );
  req.session.uid = id;
}
@Controller("api")
export class Api {
  @Post("auth/register") async register(
    @Req() req: Request,
    @Body() body: unknown,
  ) {
    const { name, username, email, password } = parse(registerSchema, body);
    const passwordHash = await bcrypt.hash(password, 12);
    try {
      const user = await User.create({ name, username, email, passwordHash });
      await start(req, user.id);
      return { id: user.id, name, username, email };
    } catch (e) {
      if (duplicate(e))
        throw new ConflictException(
          "That email or username is already registered.",
        );
      throw e;
    }
  }
  @Post("auth/login") async login(@Req() req: Request, @Body() body: unknown) {
    const { email, password } = parse(loginSchema, body);
    const user = await User.findOne({ email });
    if (!user || !(await bcrypt.compare(password, user.passwordHash)))
      throw new UnauthorizedException("Email or password is incorrect.");
    await start(req, user.id);
    return { id: user.id, name: user.name, username: user.username, email };
  }
  @Get("auth/me") async me(@Req() req: Request) {
    const user = await User.findById(uid(req));
    if (!user) throw new UnauthorizedException();
    return {
      id: user.id,
      name: user.name,
      username: user.username,
      email: user.email,
    };
  }
  @Patch("auth/username") async claim(
    @Req() req: Request,
    @Body() body: unknown,
  ) {
    const id = uid(req);
    const { username } = parse(z.object({ username: usernameSchema }), body);
    try {
      const user = await User.findOneAndUpdate(
        { _id: id, username: { $exists: false } },
        { username },
        { new: true },
      );
      if (!user) throw new ConflictException("Username already set.");
      return { id: user.id, name: user.name, email: user.email, username };
    } catch (err) {
      if (duplicate(err))
        throw new ConflictException("Username already taken.");
      throw err;
    }
  }
  @Post("memories") async saveMemory(
    @Req() req: Request,
    @Body() body: unknown,
  ) {
    const owner = uid(req);
    const data = parse(memorySchema, body);
    const user = await User.findById(owner);
    if (!user?.username)
      throw new BadRequestException("Choose your username first.");
    const key = { owner, submissionId: data.submissionId };
    try {
      const note = await Personal.findOneAndUpdate(
        key,
        { $setOnInsert: { ...data, owner, sender: user.username } },
        { upsert: true, new: true },
      );
      return { _id: note._id };
    } catch (err) {
      if (!duplicate(err)) throw err;
      return Personal.findOne(key).select("_id");
    }
  }
  @Post("memories/:id/share") async shareMemory(
    @Req() req: Request,
    @Param("id") id: string,
    @Body() body: unknown,
  ) {
    const owner = uid(req);
    valid(id);
    const { username } = parse(z.object({ username: usernameSchema }), body);
    const note = await Personal.findOne({ _id: id, owner });
    if (!note) throw new NotFoundException("Memory not found.");
    const target = await User.findOne({ username });
    if (!target) throw new NotFoundException("No account has that username.");
    if (target.id === owner)
      throw new BadRequestException("This memory is already in your notebook.");
    const key = { memory: note._id, receiver: target._id };
    try {
      await Delivery.updateOne(
        key,
        {
          $setOnInsert: {
            ...key,
            owner,
            sender: note.sender,
            recipient: username,
            body: note.body,
            emoji: note.emoji,
          },
        },
        { upsert: true },
      );
    } catch (err) {
      if (!duplicate(err)) throw err;
    }
    return { ok: true };
  }
  @Get("memories") async memories(
    @Req() req: Request,
    @Query("folder") folder: string,
    @Query("cursor") cursor?: string,
  ) {
    const owner = uid(req);
    parse(z.enum(["mine", "sent", "received"]), folder);
    if (cursor) valid(cursor);
    const after = cursor ? { _id: { $lt: cursor } } : {};
    const options = { sort: { _id: -1 as const }, limit: 25 };
    const fields = "sender recipient body emoji";
    const items =
      folder === "mine"
        ? await Personal.find({ owner, ...after }, fields, options).lean()
        : await Delivery.find(
            { [folder === "sent" ? "owner" : "receiver"]: owner, ...after },
            fields,
            options,
          ).lean();
    const more = items.length > 24;
    if (more) items.pop();
    return { items, next: more ? items.at(-1)!._id.toString() : null };
  }
  @Post("auth/logout") async logout(@Req() req: Request) {
    await new Promise<void>((ok, no) =>
      req.session.destroy((err) => (err ? no(err) : ok())),
    );
    return { ok: true };
  }
  @Get("events") async events(@Req() req: Request) {
    const events = await Event.find({ ownerId: uid(req) })
      .sort({ _id: -1 })
      .lean();
    const counts = await Message.aggregate([
      { $match: { eventId: { $in: events.map((e) => e._id) } } },
      {
        $group: {
          _id: { event: "$eventId", status: "$status" },
          n: { $sum: 1 },
        },
      },
    ]);
    const map = new Map(
      counts.map((c) => [String(c._id.event) + c._id.status, c.n]),
    );
    return events.map((e) => ({
      ...e,
      pending: map.get(e._id + "pending") || 0,
      approved: map.get(e._id + "approved") || 0,
    }));
  }
  @Post("events") async create(@Req() req: Request, @Body() body: unknown) {
    const ownerId = uid(req);
    const data = parse(eventSchema, body);
    return Event.create({
      ...data,
      ownerId,
      slug:
        (data.title
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, "-")
          .replace(/^-|-$/g, "") || "event") +
        "-" +
        randomUUID(),
    });
  }
  @Get("events/:id") get(@Req() req: Request, @Param("id") id: string) {
    return owned(req, id);
  }
  @Patch("events/:id") async edit(
    @Req() req: Request,
    @Param("id") id: string,
    @Body() body: unknown,
  ) {
    const event = await owned(req, id);
    event.set(
      parse(
        eventSchema.extend({ submissionsOpen: z.boolean() }).partial().strict(),
        body,
      ),
    );
    return event.save();
  }
  @Get("events/:id/messages") async messages(
    @Req() req: Request,
    @Param("id") id: string,
    @Query("status") status: string,
    @Query("cursor") cursor?: string,
  ) {
    await owned(req, id);
    return page(id, parse(z.enum(["pending", "approved"]), status), cursor);
  }
  @Patch("events/:id/messages/:mid") async moderate(
    @Req() req: Request,
    @Param("id") id: string,
    @Param("mid") mid: string,
    @Body() body: unknown,
  ) {
    await owned(req, id);
    valid(mid);
    const { status } = parse(
      z.object({ status: z.enum(["pending", "approved"]) }),
      body,
    );
    if (
      !(await Message.updateOne({ _id: mid, eventId: id }, { status }))
        .matchedCount
    )
      throw new NotFoundException();
    return { ok: true };
  }
  @Delete("events/:id/messages/:mid") async remove(
    @Req() req: Request,
    @Param("id") id: string,
    @Param("mid") mid: string,
  ) {
    await owned(req, id);
    valid(mid);
    if (!(await Message.deleteOne({ _id: mid, eventId: id })).deletedCount)
      throw new NotFoundException();
    return { ok: true };
  }
  @Get("public/:slug") publicEvent(@Param("slug") slug: string) {
    return bySlug(slug);
  }
  @Get("public/:slug/messages") async wall(
    @Param("slug") slug: string,
    @Query("cursor") cursor?: string,
  ) {
    return page((await bySlug(slug))._id, "approved", cursor);
  }
  @Post("public/:slug/messages") async submit(
    @Param("slug") slug: string,
    @Body() body: unknown,
  ) {
    const { website, ...data } = parse(
      noteSchema.extend({ submissionId: z.uuid() }),
      body,
    );
    const event = await bySlug(slug);
    const key = { eventId: event._id, submissionId: data.submissionId };
    if (await Message.exists(key)) return { ok: true };
    if (!event.submissionsOpen)
      throw new ForbiddenException("Submissions are closed.");
    try {
      await Message.create({ ...data, ...key });
    } catch (e) {
      if (!duplicate(e)) throw e;
    }
    return { ok: true };
  }
}
