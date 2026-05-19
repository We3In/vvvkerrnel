import { NextResponse } from 'next/server'

const LOCALHOST = new Set(['127.0.0.1', '::1', '::ffff:127.0.0.1', 'localhost'])

/**
 * Guard for sensitive API routes (skills/run, secrets).
 * Accepts requests that are either:
 *   1. From a loopback address (localhost dashboard), OR
 *   2. Carry a valid Bearer token matching DASHBOARD_TOKEN env var (if set).
 *
 * Returns a 403 NextResponse if the request should be blocked, otherwise null.
 */
export function requireLocal(request: Request): NextResponse | null {
  const token = process.env.DASHBOARD_TOKEN
  if (token) {
    const auth = request.headers.get('authorization') ?? ''
    if (auth === `Bearer ${token}`) return null
  }

  const forwarded = request.headers.get('x-forwarded-for')
  const ip = forwarded ? forwarded.split(',')[0].trim() : null
  const realIp = request.headers.get('x-real-ip')

  // If there's a forwarded IP that isn't localhost, block it
  if (ip && !LOCALHOST.has(ip)) {
    return NextResponse.json(
      { error: 'Dashboard API is only accessible from localhost. Set DASHBOARD_TOKEN to enable remote access.' },
      { status: 403 }
    )
  }
  if (realIp && !LOCALHOST.has(realIp)) {
    return NextResponse.json(
      { error: 'Dashboard API is only accessible from localhost. Set DASHBOARD_TOKEN to enable remote access.' },
      { status: 403 }
    )
  }

  return null
}
