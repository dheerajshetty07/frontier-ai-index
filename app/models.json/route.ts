import { models, status } from "@/lib/data";

export const dynamic = "force-static";

export const GET = () =>
  Response.json({ checkedAt: status.checkedAt, credits: "Scores: Epoch AI and LMArena (CC BY 4.0). Details: models.dev (MIT).", models });
