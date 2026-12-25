import type { VercelRequest, VercelResponse } from '@vercel/node'
import admin from './_routes/_admin.js'
import assets from './_routes/_assets.js'
import auth from './_routes/_auth.js'
import blog from './_routes/_blog.js'
import canvas from './_routes/_canvas.js'
import canvasResponses from './_routes/_canvas-responses.js'
import chat from './_routes/_chat.js'
import checklist from './_routes/_checklist.js'
import documents from './_routes/_documents.js'
import dossier from './_routes/_export-dossier.js'
import family from './_routes/_family.js'
import notifications from './_routes/_notifications.js'
import simulator from './_routes/_simulator-compute.js'

type ApiHandler = (req: VercelRequest, res: VercelResponse) => unknown

const handlers: Record<string, ApiHandler> = {
  admin,
  assets,
  auth,
  blog,
  canvas,
  'canvas/responses': canvasResponses,
  chat,
  checklist,
  documents,
  'export/dossier': dossier,
  family,
  notifications,
  'simulator/compute': simulator,
}

export default function handler(req: VercelRequest, res: VercelResponse) {
  const requestedRoute = req.query.__route
  const route = Array.isArray(requestedRoute) ? requestedRoute[0] : requestedRoute
  const endpoint = typeof route === 'string' ? handlers[route.replace(/^\/+|\/+$/g, '')] : undefined

  if (!endpoint) return res.status(404).json({ error: 'API introuvable.' })
  return endpoint(req, res)
}
