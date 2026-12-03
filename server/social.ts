import {
  Controller,
  Get,
  Param,
  Query,
  Req,
  Res,
  NotFoundException,
} from "@nestjs/common";
import type { Request, Response } from "express";
import { randomBytes } from "node:crypto";
import { User } from "./models";
type Provider = "google" | "facebook";
declare module "express-session" {
  interface SessionData {
    oauth?: {
      mode: "login" | "register";
      state: string;
      provider: Provider;
      expires: number;
      next: string;
    };
  }
}
function config(provider: string) {
  if (provider !== "google" && provider !== "facebook")
    throw new NotFoundException();
  const id = process.env[provider.toUpperCase() + "_CLIENT_ID"],
    secret = process.env[provider.toUpperCase() + "_CLIENT_SECRET"];
  const version = process.env.FACEBOOK_GRAPH_VERSION || "v27.0";
  const graph = "https://graph.facebook.com/" + version;
  return {
    id,
    secret,
    redirect: new URL(
      "/api/auth/social/" + provider + "/callback",
      process.env.PUBLIC_URL || "http://localhost:3000",
    ).href,
    auth:
      provider === "google"
        ? "https://accounts.google.com/o/oauth2/v2/auth"
        : "https://www.facebook.com/" + version + "/dialog/oauth",
    token:
      provider === "google"
        ? "https://oauth2.googleapis.com/token"
        : graph + "/oauth/access_token",
    profile:
      provider === "google"
        ? "https://openidconnect.googleapis.com/v1/userinfo"
        : graph + "/me?fields=id,name,email",
  };
}
function safeNext(value: unknown) {
  return typeof value === "string" &&
    /^(?:\/invite\/[\da-f-]{36}|\/dashboard\/memories(?:\?mode=note)?)$/.test(
      value,
    )
    ? value
    : "/dashboard/memories";
}
@Controller("api/auth/social")
export class Social {
  @Get() providers() {
    return Object.fromEntries(
      ["google", "facebook"].map((p) => {
        const c = config(p);
        return [p, Boolean(c.id && c.secret)];
      }),
    );
  }
  @Get(":provider") begin(
    @Param("provider") p: Provider,
    @Query("next") next: string,
    @Req() req: Request,
    @Res() res: Response,
  ) {
    const mode = req.query?.mode === "register" ? "register" : "login";
    const c = config(p);
    if (!c.id || !c.secret)
      return res.redirect("/" + mode + "?social=unavailable");
    const state = randomBytes(32).toString("hex");
    req.session.oauth = {
      mode,
      state,
      provider: p,
      next: safeNext(next),
      expires: Date.now() + 600000,
    };
    const url = new URL(c.auth);
    url.search = new URLSearchParams({
      client_id: c.id,
      redirect_uri: c.redirect,
      response_type: "code",
      scope: p === "google" ? "openid email profile" : "email,public_profile",
      state,
    }).toString();
    return res.redirect(url.href);
  }
  @Get(":provider/callback") async finish(
    @Param("provider") p: Provider,
    @Query("state") state: string,
    @Query("code") code: string,
    @Req() req: Request,
    @Res() res: Response,
  ) {
    const c = config(p),
      flow = req.session.oauth;
    delete req.session.oauth;
    if (
      !code ||
      !c.id ||
      !c.secret ||
      !flow ||
      flow.state !== state ||
      flow.provider !== p ||
      flow.expires < Date.now()
    )
      return res.redirect("/login?social=retry");
    const failure = (reason: string) =>
      res.redirect(
        "/" +
          flow.mode +
          "?" +
          new URLSearchParams({ social: reason, next: flow.next }),
      );
    try {
      const token = await fetch(c.token, {
        method: "POST",
        body: new URLSearchParams({
          code,
          client_id: c.id,
          client_secret: c.secret,
          redirect_uri: c.redirect,
          grant_type: "authorization_code",
        }),
        signal: AbortSignal.timeout(10000),
      });
      if (!token.ok) throw Error();
      const { access_token } = await token.json();
      if (typeof access_token !== "string") throw Error();
      const response = await fetch(c.profile, {
        headers: { Authorization: "Bearer " + access_token },
        signal: AbortSignal.timeout(10000),
      });
      if (!response.ok) throw Error();
      const profile = await response.json();
      const subject = p === "google" ? profile.sub : profile.id;
      if (typeof subject !== "string" || !subject) throw Error();
      const socialId = p + ":" + subject;
      let user = await User.findOne({ socialId });
      if (user && flow.mode === "register") return failure("linked");
      if (!user) {
        if (flow.mode === "login") return failure("missing");
        const email =
          typeof profile.email === "string"
            ? profile.email.trim().toLowerCase()
            : "";
        if (!email || (p === "google" && profile.email_verified !== true))
          return failure("email");
        try {
          user = await User.create({
            socialId,
            email,
            name: String(profile.name || "GatherNote member").slice(0, 50),
          });
        } catch (error) {
          if ((error as { code?: number }).code !== 11000) throw error;
          user = await User.findOne({ socialId });
          if (!user) return failure("existing");
        }
      }
      await new Promise<void>((ok, no) =>
        req.session.regenerate((err) => (err ? no(err) : ok())),
      );
      req.session.uid = user.id;
      return res.redirect(flow.next);
    } catch {
      return failure("retry");
    }
  }
}
