import express, { type RequestHandler } from "express"

export const jsonBody: RequestHandler = express.json({
  limit: "64kb",
  type: ["application/json", "application/*+json"],
  strict: true,
})
