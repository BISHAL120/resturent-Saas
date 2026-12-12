import request from "supertest"
import type { Express } from "express"

import { ROOT_DOMAIN } from "@/lib/tenant/domain"

export function tenantHost(slug: string): string {
  return `${slug}.${ROOT_DOMAIN}`
}

export function tenantOrigin(slug: string): string {
  return `http://${tenantHost(slug)}`
}

export function api(app: Express) {
  return request(app)
}

export function tenantRequest(
  app: Express,
  slug: string,
  cookie?: string,
) {
  const host = tenantHost(slug)
  const req = request(app)
    .get("/")
  return {
    get: (path: string) =>
      request(app)
        .get(path)
        .set("Host", host)
        .set("Origin", tenantOrigin(slug))
        .set("Cookie", cookie ?? ""),
    post: (path: string, body?: unknown) =>
      request(app)
        .post(path)
        .set("Host", host)
        .set("Origin", tenantOrigin(slug))
        .set("Cookie", cookie ?? "")
        .send(body as object | undefined),
    patch: (path: string, body?: unknown) =>
      request(app)
        .patch(path)
        .set("Host", host)
        .set("Origin", tenantOrigin(slug))
        .set("Cookie", cookie ?? "")
        .send(body as object | undefined),
    put: (path: string, body?: unknown) =>
      request(app)
        .put(path)
        .set("Host", host)
        .set("Origin", tenantOrigin(slug))
        .set("Cookie", cookie ?? "")
        .send(body as object | undefined),
    delete: (path: string) =>
      request(app)
        .delete(path)
        .set("Host", host)
        .set("Origin", tenantOrigin(slug))
        .set("Cookie", cookie ?? ""),
    raw: req,
  }
}
