import "reflect-metadata";
import "dotenv/config";
import { Module } from "@nestjs/common";
import { NestFactory } from "@nestjs/core";
import express from "express";
import session from "express-session";
import MongoStore from "connect-mongo";
import rateLimit from "express-rate-limit";
import { Social } from "./social";
import { Api } from "./api";
import { connect } from "./models";
@Module({ controllers: [Api, Social] })
class App {}
async function main() {
  const secret = process.env.SESSION_SECRET;
  if (!secret || secret.length < 32)
    throw Error("Set SESSION_SECRET in .env (32 characters minimum).");
  await connect();
  const app = await NestFactory.create(App, { bodyParser: false });
  const server = app.getHttpAdapter().getInstance();
  if (process.env.TRUST_PROXY === "1") server.set("trust proxy", 1);
  app.use("/api/memories", express.json({ limit: "6mb" }));
  app.use(express.json({ limit: "12kb" }));
  app.use(
    (
      req: express.Request,
      res: express.Response,
      next: express.NextFunction,
    ) => {
      res.set("Cache-Control", "no-store");
      if (
        !["GET", "HEAD", "OPTIONS"].includes(req.method) &&
        (req.headers["x-gathernote"] !== "1" ||
          (req.headers.origin &&
            req.headers.origin !==
              new URL(process.env.PUBLIC_URL || "http://localhost:3000")
                .origin))
      )
        return res.status(403).json({ message: "Invalid request origin." });
      next();
    },
  );
  const limit = (max: number) =>
    rateLimit({
      windowMs: 600000,
      limit: max,
      standardHeaders: "draft-7",
      legacyHeaders: false,
      message: { message: "Too many attempts. Please try again later." },
    });
  app.use(
    ["/api/auth/login", "/api/auth/register", "/api/auth/social"],
    limit(35),
  );
  const guestLimit = limit(60);
  app.use(
    "/api/public",
    (
      req: express.Request,
      res: express.Response,
      next: express.NextFunction,
    ) => (req.method === "POST" ? guestLimit(req, res, next) : next()),
  );
  app.use(
    session({
      name: "gn.sid",
      secret,
      resave: false,
      saveUninitialized: false,
      store: MongoStore.create({
        mongoUrl:
          process.env.MONGODB_URI || "mongodb://127.0.0.1:27017/gathernote",
      }),
      cookie: {
        httpOnly: true,
        sameSite: "lax",
        secure: process.env.NODE_ENV === "production",
        maxAge: 7 * 86400000,
      },
    }),
  );
  await app.listen(Number(process.env.API_PORT || 4100), "127.0.0.1");
}
main().catch(() => {
  console.error(
    "API startup failed. Check MongoDB availability, SESSION_SECRET and API_PORT.",
  );
  process.exit(1);
});
